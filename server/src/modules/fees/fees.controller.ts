import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../middleware/auth';
import { feesService } from './fees.service';
import { generateReceiptPDF } from '../../utils/pdf';
import { prisma } from '../../config/prisma';

export const feesController = {
  async admit(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      if (req.body.initialPayment > 0 && req.user!.role === 'COUNSELOR') {
        res.status(403).json({ message: 'Only admins and accounts staff can collect payments' });
        return;
      }
      const student = await feesService.admit(req.body, req.user!.userId);
      res.status(201).json({ success: true, data: student });
    } catch (err) { next(err); }
  },
  async listPlans(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: await feesService.listPlans(req.query) }); } catch (err) { next(err); }
  },
  async listPayments(_req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: await feesService.listPayments() }); } catch (err) { next(err); }
  },
  async getPlan(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: await feesService.getPlan(req.params.planId) }); } catch (err) { next(err); }
  },
  async getDues(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: await feesService.getDues(req.query) }); } catch (err) { next(err); }
  },
  async recordPayment(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.status(201).json({ success: true, data: await feesService.recordPayment(req.params.planId, req.body, req.user!.userId) }); } catch (err) { next(err); }
  },
  async summary(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: await feesService.summary() }); } catch (err) { next(err); }
  },
  async enroll(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.status(201).json({ success: true, data: await feesService.enroll(req.params.studentId, req.body, req.user!.userId) }); } catch (err) { next(err); }
  },
  async downloadReceipt(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const payment = await prisma.payment.findUnique({
        where: { id: req.params.paymentId },
        include: { receipt: true, feePlan: { include: { student: true, enrollment: { include: { course: true } } } } },
      });
      if (!payment || !payment.receipt) { res.status(404).json({ success: false, message: 'Receipt not found' }); return; }

      const settings = await prisma.setting.findMany({ where: { key: { in: ['company_name', 'company_address', 'company_phone'] } } });
      const getSetting = (k: string) => settings.find((s) => s.key === k)?.value || '';

      generateReceiptPDF({
        receiptNumber: payment.receipt.receiptNumber,
        studentName: payment.feePlan.student.name,
        studentCode: payment.feePlan.student.studentCode,
        courseName: payment.feePlan.enrollment?.course?.name || '',
        amount: Number(payment.amount),
        mode: payment.mode,
        reference: payment.reference || undefined,
        paidAt: payment.paidAt,
        companyName: getSetting('company_name') || 'Neural Gen-AI Networks',
        companyAddress: getSetting('company_address') || 'India',
        companyPhone: getSetting('company_phone') || '',
      }, res);
    } catch (err) { next(err); }
  },
};
