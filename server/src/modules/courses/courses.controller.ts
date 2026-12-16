import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../middleware/auth';
import { coursesService } from './courses.service';

export const coursesController = {
  async list(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { isActive, category } = req.query;
      const data = await coursesService.list({
        isActive: isActive !== undefined ? isActive === 'true' : undefined,
        category: category as string,
      });
      res.json({ success: true, data });
    } catch (err) { next(err); }
  },
  async create(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.status(201).json({ success: true, data: await coursesService.create(req.body) }); } catch (err) { next(err); }
  },
  async getById(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: await coursesService.getById(req.params.id) }); } catch (err) { next(err); }
  },
  async update(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: await coursesService.update(req.params.id, req.body) }); } catch (err) { next(err); }
  },
  async remove(req: AuthRequest, res: Response, next: NextFunction) {
    try { await coursesService.remove(req.params.id); res.json({ success: true, message: 'Course deactivated' }); } catch (err) { next(err); }
  },
};
