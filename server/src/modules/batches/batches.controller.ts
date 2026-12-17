import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../middleware/auth';
import { batchesService } from './batches.service';

export const batchesController = {
  async list(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const data = await batchesService.list(req.query as any);
      res.json({ success: true, data });
    } catch (err) { next(err); }
  },
  async create(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.status(201).json({ success: true, data: await batchesService.create(req.body) }); } catch (err) { next(err); }
  },
  async getById(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: await batchesService.getById(req.params.id, req.user?.role === 'TRAINER') }); } catch (err) { next(err); }
  },
  async update(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: await batchesService.update(req.params.id, req.body) }); } catch (err) { next(err); }
  },
  async remove(req: AuthRequest, res: Response, next: NextFunction) {
    try { await batchesService.remove(req.params.id); res.json({ success: true, message: 'Batch closed' }); } catch (err) { next(err); }
  },
  async getStudents(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: await batchesService.getStudents(req.params.id) }); } catch (err) { next(err); }
  },
};
