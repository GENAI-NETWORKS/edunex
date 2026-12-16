import { Response, NextFunction } from 'express';
import { AuthRequest } from './auth';
import { Role } from '@prisma/client';

export const requireRoles = (...roles: Role[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Unauthenticated' });
      return;
    }
    if (!roles.includes(req.user.role as Role)) {
      res.status(403).json({ success: false, message: 'Insufficient permissions' });
      return;
    }
    next();
  };
};

export const requireAdmin = requireRoles(Role.ADMIN);
export const requireAdminOrCounselor = requireRoles(Role.ADMIN, Role.COUNSELOR);
export const requireAdminOrTrainer = requireRoles(Role.ADMIN, Role.TRAINER);
export const requireAdminOrAccounts = requireRoles(Role.ADMIN, Role.ACCOUNTS);
