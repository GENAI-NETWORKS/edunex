import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../middleware/auth';
import { studentsService } from './students.service';

export const studentsController = {
  async list(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const result = await studentsService.list(req.query);
      res.json({ success: true, ...result });
    } catch (err) { next(err); }
  },
  async create(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.status(201).json({ success: true, data: await studentsService.create(req.body, req.user!.userId) }); } catch (err) { next(err); }
  },
  async convertFromEnquiry(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const student = await studentsService.convertFromEnquiry(req.params.enquiryId, req.body, req.user!.userId);
      res.status(201).json({ success: true, data: student });
    } catch (err) { next(err); }
  },
  async getById(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: await studentsService.getById(req.params.id, req.user?.role === 'TRAINER') }); } catch (err) { next(err); }
  },
  async update(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: await studentsService.update(req.params.id, req.body, req.user!.userId) }); } catch (err) { next(err); }
  },
  async remove(req: AuthRequest, res: Response, next: NextFunction) {
    try { await studentsService.remove(req.params.id, req.user!.userId); res.json({ success: true }); } catch (err) { next(err); }
  },
  async uploadPhoto(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      if (!req.file) { res.status(400).json({ success: false, message: 'No file uploaded' }); return; }
      const path = req.file.path.replace(/\\/g, '/');
      await studentsService.update(req.params.id, { photo: path }, req.user!.userId);
      res.json({ success: true, data: { path } });
    } catch (err) { next(err); }
  },
  async uploadDocument(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      if (!req.file) { res.status(400).json({ success: false, message: 'No file uploaded' }); return; }
      const path = req.file.path.replace(/\\/g, '/');
      await studentsService.update(req.params.id, { idProof: path }, req.user!.userId);
      res.json({ success: true, data: { path } });
    } catch (err) { next(err); }
  },
  async attendanceSummary(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: await studentsService.attendanceSummary(req.params.id) }); } catch (err) { next(err); }
  },
  async feeSummary(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: await studentsService.feeSummary(req.params.id) }); } catch (err) { next(err); }
  },
  async transferBatch(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { newBatchId, reason } = req.body;
      const updated = await studentsService.transferBatch(req.params.enrollmentId, newBatchId, reason, req.user!.userId);
      res.json({ success: true, data: updated });
    } catch (err) { next(err); }
  },
  async admissionPdf(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { prisma } = await import('../../config/prisma');
      const { generateAdmissionPDF } = await import('../../utils/pdf');
      const student = await studentsService.getById(req.params.id);
      const enrollment = student.enrollments[0];
      const settings = await prisma.setting.findMany({ where: { key: { in: ['company_name', 'company_address', 'company_phone'] } } });
      const getSetting = (k: string) => settings.find((s) => s.key === k)?.value || '';

      generateAdmissionPDF({
        studentCode: student.studentCode,
        name: student.name,
        phone: student.phone,
        email: student.email || undefined,
        city: student.city || undefined,
        qualification: student.qualification || undefined,
        guardianName: student.guardianName || undefined,
        guardianPhone: student.guardianPhone || undefined,
        address: student.address || undefined,
        courseName: enrollment?.course?.name || 'N/A',
        batchName: enrollment?.batch?.batchName || 'N/A',
        joiningDate: enrollment?.joiningDate || student.createdAt,
        mode: enrollment?.mode || 'OFFLINE',
        courseFee: Number(enrollment?.courseFee || 0),
        discount: Number(enrollment?.discount || 0),
        netFee: Number(enrollment?.netFee || 0),
        companyName: getSetting('company_name') || 'Neural Gen-AI Networks',
        companyAddress: getSetting('company_address') || 'India',
        companyPhone: getSetting('company_phone') || '',
      }, res);
    } catch (err) { next(err); }
  },
  async exportCsv(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { prisma } = await import('../../config/prisma');
      const students = await prisma.student.findMany({ where: { deletedAt: null }, include: { enrollments: { include: { course: { select: { name: true } } } } } });
      const headers = ['Student ID', 'Name', 'Phone', 'Email', 'City', 'Status', 'Course', 'Joined'];
      const rows = students.map((s) => [s.studentCode, s.name, s.phone, s.email || '', s.city || '', s.status, s.enrollments[0]?.course?.name || '', s.createdAt.toISOString()]);
      const csv = [headers, ...rows].map((r) => r.map((v) => `"${v}"`).join(',')).join('\n');
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="students.csv"');
      res.send(csv);
    } catch (err) { next(err); }
  },
};
