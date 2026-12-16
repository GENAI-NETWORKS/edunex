import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../middleware/auth';
import { enquiriesService } from './enquiries.service';

export const enquiriesController = {
  async list(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const result = await enquiriesService.list(req.query, req.user!.userId, req.user!.role);
      res.json({ success: true, ...result });
    } catch (err) { next(err); }
  },

  async kanban(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const data = await enquiriesService.kanban(req.user!.userId, req.user!.role);
      res.json({ success: true, data });
    } catch (err) { next(err); }
  },

  async create(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const result = await enquiriesService.create(req.body, req.user!.userId);
      res.status(201).json({ success: true, ...result });
    } catch (err) { next(err); }
  },

  async createPublic(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const data = { ...req.body, source: 'WEBSITE' };
      const result = await enquiriesService.create(data, 'system');
      res.status(201).json({ success: true, message: 'Thank you! We will contact you shortly.', data: { id: result.enquiry.id } });
    } catch (err) { next(err); }
  },

  async getById(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: await enquiriesService.getById(req.params.id) }); } catch (err) { next(err); }
  },

  async update(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: await enquiriesService.update(req.params.id, req.body, req.user!.userId) }); } catch (err) { next(err); }
  },

  async updateStatus(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: await enquiriesService.updateStatus(req.params.id, req.body, req.user!.userId) }); } catch (err) { next(err); }
  },

  async remove(req: AuthRequest, res: Response, next: NextFunction) {
    try { await enquiriesService.remove(req.params.id, req.user!.userId); res.json({ success: true, message: 'Enquiry deleted' }); } catch (err) { next(err); }
  },

  async getTimeline(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: await enquiriesService.getTimeline(req.params.id) }); } catch (err) { next(err); }
  },

  async addNote(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const note = await enquiriesService.addNote(req.params.id, req.body.content, req.user!.userId);
      res.status(201).json({ success: true, data: note });
    } catch (err) { next(err); }
  },

  async checkDuplicate(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const dup = await enquiriesService.checkDuplicate(req.query.phone as string, req.query.email as string);
      res.json({ success: true, data: { duplicate: !!dup, existing: dup } });
    } catch (err) { next(err); }
  },

  async exportCsv(_req: AuthRequest, res: Response, next: NextFunction) {
    try {
      // Basic CSV export
      const { prisma } = await import('../../config/prisma');
      const enquiries = await prisma.enquiry.findMany({ where: { deletedAt: null }, include: { counselor: { select: { name: true } } } });
      const headers = ['Name', 'Phone', 'Email', 'City', 'Source', 'Status', 'Score', 'Course', 'Counselor', 'Created'];
      const rows = enquiries.map((e) => [
        e.name, e.phone, e.email || '', e.city || '', e.source, e.leadStatus, e.leadScore,
        Array.isArray(e.coursesInterested) ? (e.coursesInterested as string[]).join('; ') : '', e.counselor?.name || '', e.createdAt.toISOString(),
      ]);
      const csv = [headers, ...rows].map((r) => r.map((v) => `"${v}"`).join(',')).join('\n');
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="enquiries.csv"');
      res.send(csv);
    } catch (err) { next(err); }
  },

  async importCsv(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      if (!req.file) {
        res.status(400).json({ success: false, message: 'CSV file is required' });
        return;
      }
      const fs = await import('fs');
      const content = fs.readFileSync(req.file.path, 'utf-8');
      fs.unlinkSync(req.file.path);

      const lines = content.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length < 2) {
        res.status(400).json({ success: false, message: 'CSV file must contain a header row and at least one data row' });
        return;
      }

      const parseCsvLine = (line: string): string[] => {
        const result: string[] = [];
        let current = '';
        let inQuotes = false;
        for (let i = 0; i < line.length; i++) {
          const ch = line[i];
          if (ch === '"') {
            if (inQuotes && line[i + 1] === '"') { current += '"'; i++; }
            else inQuotes = !inQuotes;
          } else if (ch === ',' && !inQuotes) {
            result.push(current.trim());
            current = '';
          } else {
            current += ch;
          }
        }
        result.push(current.trim());
        return result;
      };

      const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
      const idx = (names: string[]) => headers.findIndex((h) => names.includes(h));
      const nameIdx = idx(['name', 'full name', 'student name']);
      const phoneIdx = idx(['phone', 'mobile', 'phone number']);
      const emailIdx = idx(['email', 'email address']);
      const cityIdx = idx(['city', 'location']);
      const sourceIdx = idx(['source', 'lead source']);
      const courseIdx = idx(['course', 'courses', 'courses interested']);
      const notesIdx = idx(['notes', 'remarks']);

      if (nameIdx === -1 || phoneIdx === -1) {
        res.status(400).json({ success: false, message: 'CSV must have Name and Phone columns' });
        return;
      }

      const validSources = ['WALK_IN', 'WEBSITE', 'INSTAGRAM', 'FACEBOOK', 'GOOGLE', 'REFERRAL', 'COLLEGE_VISIT', 'OTHER'];
      let imported = 0;
      let skipped = 0;
      const errors: string[] = [];

      for (let i = 1; i < lines.length; i++) {
        const cols = parseCsvLine(lines[i]);
        const name = cols[nameIdx];
        const phone = cols[phoneIdx];
        if (!name || !phone || phone.length < 10) {
          skipped++;
          errors.push(`Row ${i + 1}: Missing or invalid name/phone`);
          continue;
        }

        const dup = await enquiriesService.checkDuplicate(phone, emailIdx !== -1 ? cols[emailIdx] : undefined);
        if (dup) {
          skipped++;
          errors.push(`Row ${i + 1} (${name}): Duplicate phone/email`);
          continue;
        }

        const rawSource = sourceIdx !== -1 ? cols[sourceIdx]?.toUpperCase().replace(/[\s-]+/g, '_') : 'OTHER';
        const source = validSources.includes(rawSource) ? rawSource : 'OTHER';
        const courses = courseIdx !== -1 && cols[courseIdx]
          ? cols[courseIdx].split(';').map((c) => c.trim()).filter(Boolean)
          : [];

        await enquiriesService.create({
          name,
          phone,
          email: emailIdx !== -1 ? cols[emailIdx] || undefined : undefined,
          city: cityIdx !== -1 ? cols[cityIdx] || undefined : undefined,
          source,
          coursesInterested: courses,
          notes: notesIdx !== -1 ? cols[notesIdx] || undefined : undefined,
          assignedCounselorId: req.user!.role === 'COUNSELOR' ? req.user!.userId : undefined,
        }, req.user!.userId);
        imported++;
      }

      res.json({ success: true, data: { imported, skipped, errors } });
    } catch (err) { next(err); }
  },
};
