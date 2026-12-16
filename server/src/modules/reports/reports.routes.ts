import { Router } from 'express';
import { authenticate } from '../../middleware/auth';
import { requireAdmin } from '../../middleware/roleGuard';
import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../middleware/auth';
import { prisma } from '../../config/prisma';
import { startOfMonth, endOfMonth, parseISO } from 'date-fns';

const router = Router();
router.use(authenticate);

router.get('/enquiry', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const where: any = { deletedAt: null };
    if (req.query.from) where.createdAt = { ...where.createdAt, gte: parseISO(req.query.from as string) };
    if (req.query.to) where.createdAt = { ...where.createdAt, lte: parseISO(req.query.to as string) };
    const data = await prisma.enquiry.findMany({ where, include: { counselor: { select: { name: true } } }, orderBy: { createdAt: 'desc' } });
    if (req.query.format === 'csv') {
      const csv = [['Name','Phone','Email','Source','Status','Score','Counselor','Created'], ...data.map(e => [e.name,e.phone,e.email||'',e.source,e.leadStatus,e.leadScore,e.counselor?.name||'',e.createdAt.toISOString()])].map(r=>r.map(v=>`"${v}"`).join(',')).join('\n');
      res.setHeader('Content-Type','text/csv'); res.setHeader('Content-Disposition','attachment;filename="enquiry-report.csv"'); res.send(csv); return;
    }
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

router.get('/attendance', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const batchId = req.query.batchId as string;
    const month = req.query.month as string || new Date().toISOString().slice(0, 7);
    const { attendanceService } = await import('../attendance/attendance.service');
    const data = batchId ? await attendanceService.monthlyRegister(batchId, month) : { sessions: [], register: [] };
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

router.get('/fees', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const start = req.query.from ? parseISO(req.query.from as string) : startOfMonth(new Date());
    const end = req.query.to ? parseISO(req.query.to as string) : endOfMonth(new Date());
    const payments = await prisma.payment.findMany({ where: { paidAt: { gte: start, lte: end } }, include: { receipt: true, feePlan: { include: { student: { select: { name: true, studentCode: true } }, enrollment: { include: { course: { select: { name: true } } } } } } }, orderBy: { paidAt: 'desc' } });
    if (req.query.format === 'csv') {
      const csv = [['Receipt','Student','Course','Amount','Mode','Ref','Date'], ...payments.map(p=>[p.receipt?.receiptNumber||'',p.feePlan.student.name,p.feePlan.enrollment?.course?.name||'',p.amount.toString(),p.mode,p.reference||'',p.paidAt.toISOString()])].map(r=>r.map(v=>`"${v}"`).join(',')).join('\n');
      res.setHeader('Content-Type','text/csv'); res.setHeader('Content-Disposition','attachment;filename="fees-report.csv"'); res.send(csv); return;
    }
    res.json({ success: true, data: payments });
  } catch (err) { next(err); }
});

router.get('/dues', async (_req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const data = await prisma.feePlan.findMany({
      where: { dueAmount: { gt: 0 } },
      include: { student: { select: { name: true, studentCode: true, phone: true } }, enrollment: { include: { course: { select: { name: true } } } } },
      orderBy: { dueAmount: 'desc' },
    });
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

router.get('/lost-leads', async (_req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const data = await prisma.enquiry.findMany({
      where: { deletedAt: null, leadStatus: 'LOST' },
      select: { id: true, name: true, phone: true, source: true, lostReason: true, createdAt: true, counselor: { select: { name: true } } },
      orderBy: { updatedAt: 'desc' },
    });
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

router.get('/followups', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const where: any = {};
    if (req.query.from) where.scheduledAt = { ...where.scheduledAt, gte: parseISO(req.query.from as string) };
    if (req.query.to) where.scheduledAt = { ...where.scheduledAt, lte: parseISO(req.query.to as string) };
    const data = await prisma.followUp.findMany({
      where,
      include: { enquiry: { select: { name: true, phone: true } }, createdBy: { select: { name: true } } },
      orderBy: { scheduledAt: 'desc' },
      take: 200,
    });
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

router.get('/audit', requireAdmin, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const data = await prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 200, include: { user: { select: { name: true } } } });
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

export default router;
