// User management module
import { Router } from 'express';
import { usersController } from './users.controller';
import { authenticate } from '../../middleware/auth';
import { requireAdmin } from '../../middleware/roleGuard';
import { validate } from '../../middleware/validate';
import { createUserSchema, updateUserSchema } from './users.schema';

import { prisma } from '../../config/prisma';

const router = Router();
router.use(authenticate);

// Lightweight options endpoint for dropdowns (counselors, trainers)
router.get('/options', async (req, res, next) => {
  try {
    const role = req.query.role as string | undefined;
    const users = await prisma.user.findMany({
      where: { isActive: true, ...(role ? { role: role as any } : {}) },
      select: { id: true, name: true, role: true },
      orderBy: { name: 'asc' },
    });
    res.json({ success: true, data: users });
  } catch (err) { next(err); }
});

router.get('/', requireAdmin, usersController.list);
router.post('/', requireAdmin, validate(createUserSchema), usersController.create);
router.get('/:id', requireAdmin, usersController.getById);
router.patch('/:id', requireAdmin, validate(updateUserSchema), usersController.update);
router.delete('/:id', requireAdmin, usersController.deactivate);
router.delete('/:id/permanent', requireAdmin, usersController.remove);
router.post('/:id/reset-password', requireAdmin, usersController.resetPassword);

export default router;
