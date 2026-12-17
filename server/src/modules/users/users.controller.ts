import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../middleware/auth';
import { usersService } from './users.service';

export const usersController = {
  async list(_req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const users = await usersService.list();
      res.json({ success: true, data: users });
    } catch (err) { next(err); }
  },

  async create(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const user = await usersService.create(req.body);
      res.status(201).json({ success: true, data: user });
    } catch (err) { next(err); }
  },

  async getById(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const user = await usersService.getById(req.params.id);
      res.json({ success: true, data: user });
    } catch (err) { next(err); }
  },

  async update(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      if (req.params.id === req.user!.userId && (req.body.isActive === false || (req.body.role && req.body.role !== 'ADMIN'))) {
        res.status(400).json({ message: 'You cannot disable or demote your own account.' });
        return;
      }
      const user = await usersService.update(req.params.id, req.body);
      res.json({ success: true, data: user });
    } catch (err) { next(err); }
  },

  async deactivate(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      if (req.params.id === req.user!.userId) {
        res.status(400).json({ message: 'You cannot disable your own account.' });
        return;
      }
      await usersService.deactivate(req.params.id);
      res.json({ success: true, message: 'User deactivated' });
    } catch (err) { next(err); }
  },

  async remove(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      await usersService.remove(req.params.id, req.user!.userId);
      res.json({ success: true });
    } catch (err) { next(err); }
  },

  async resetPassword(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { newPassword } = req.body;
      if (!newPassword || newPassword.length < 8) {
        res.status(422).json({ success: false, message: 'Password must be at least 8 characters' });
        return;
      }
      const result = await usersService.resetPassword(req.params.id, newPassword);
      res.json({ success: true, data: result });
    } catch (err) { next(err); }
  },
};
