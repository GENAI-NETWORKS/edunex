import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../middleware/auth';
import { dashboardService } from './dashboard.service';

export const dashboardController = {
  async kpis(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: await dashboardService.adminKpis() }); } catch (err) { next(err); }
  },
  async admin(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: await dashboardService.adminKpis() }); } catch (err) { next(err); }
  },
  async counselor(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { prisma } = await import('../../config/prisma');
      const userId = req.user!.userId;
      const [myLeads, todayFu, overdueFu] = await Promise.all([
        prisma.enquiry.count({ where: { assignedCounselorId: userId, deletedAt: null } }),
        prisma.followUp.count({ where: { createdById: userId, scheduledAt: { gte: new Date(new Date().setHours(0,0,0,0)), lte: new Date(new Date().setHours(23,59,59,999)) } } }),
        prisma.followUp.count({ where: { createdById: userId, scheduledAt: { lt: new Date(new Date().setHours(0,0,0,0)) }, outcome: 'PENDING' } }),
      ]);
      res.json({ success: true, data: { myLeads, todayFollowUps: todayFu, overdueFollowUps: overdueFu } });
    } catch (err) { next(err); }
  },
  async trainer(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { prisma } = await import('../../config/prisma');
      const userId = req.user!.userId;
      const myBatches = await prisma.batch.findMany({ where: { trainerId: userId, status: 'RUNNING' }, include: { course: { select: { name: true } }, _count: { select: { enrollments: true } } } });
      res.json({ success: true, data: { myBatches } });
    } catch (err) { next(err); }
  },
  async enquiryTrend(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: await dashboardService.enquiryTrend(Number(req.query.months) || 6) }); } catch (err) { next(err); }
  },
  async leadFunnel(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: await dashboardService.leadFunnel() }); } catch (err) { next(err); }
  },
  async sourcePerformance(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: await dashboardService.sourcePerformance() }); } catch (err) { next(err); }
  },
  async courseEnrollments(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: await dashboardService.courseEnrollments() }); } catch (err) { next(err); }
  },
  async monthlyRevenue(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: await dashboardService.monthlyRevenue(Number(req.query.months) || 6) }); } catch (err) { next(err); }
  },
  async counselorPerformance(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: await dashboardService.counselorPerformance() }); } catch (err) { next(err); }
  },
};
