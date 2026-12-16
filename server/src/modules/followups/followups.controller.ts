import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../middleware/auth';
import { followupsService } from './followups.service';

export const followupsController = {
  async list(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: await followupsService.list(req.query, req.user!.userId, req.user!.role) }); } catch (err) { next(err); }
  },
  async today(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: await followupsService.today(req.user!.userId, req.user!.role) }); } catch (err) { next(err); }
  },
  async overdue(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: await followupsService.overdue(req.user!.userId, req.user!.role) }); } catch (err) { next(err); }
  },
  async upcoming(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: await followupsService.upcoming(req.user!.userId, req.user!.role) }); } catch (err) { next(err); }
  },
  async completed(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: await followupsService.completed(req.user!.userId, req.user!.role) }); } catch (err) { next(err); }
  },
  async overdueCount(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: { count: await followupsService.overdueCount(req.user!.userId, req.user!.role) } }); } catch (err) { next(err); }
  },
  async create(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.status(201).json({ success: true, data: await followupsService.create(req.body, req.user!.userId) }); } catch (err) { next(err); }
  },
  async complete(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: await followupsService.complete(req.params.id, req.body, req.user!.userId) }); } catch (err) { next(err); }
  },
  async remove(req: AuthRequest, res: Response, next: NextFunction) {
    try { await followupsService.remove(req.params.id); res.json({ success: true, message: 'Follow-up deleted' }); } catch (err) { next(err); }
  },
};
