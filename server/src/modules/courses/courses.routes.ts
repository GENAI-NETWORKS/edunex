import { Router } from 'express';
import { coursesController } from './courses.controller';
import { coursesService } from './courses.service';
import { authenticate } from '../../middleware/auth';
import { requireAdmin, requireRoles } from '../../middleware/roleGuard';
import { prisma } from '../../config/prisma';
import { validate } from '../../middleware/validate';
import { createCourseSchema, updateCourseSchema } from './courses.schema';

const router = Router();

// Public active courses list for website enquiry form
router.get('/public', async (_req, res, next) => {
  try {
    const data = await coursesService.list({ isActive: true });
    res.json({ success: true, data: data.map((c) => ({ id: c.id, name: c.name, category: c.category, durationWeeks: c.durationWeeks, fee: c.fee })) });
  } catch (err) { next(err); }
});

router.use(authenticate);

router.get('/batch-options', async (req, res, next) => {
  try {
    const data = await prisma.course.findMany({
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
    res.json({ success: true, data });
  } catch (err) { next(err); }
});

router.use(requireRoles('ADMIN', 'COUNSELOR', 'ACCOUNTS'));

router.get('/', coursesController.list);
router.post('/', requireAdmin, validate(createCourseSchema), coursesController.create);
router.get('/:id', coursesController.getById);
router.patch('/:id', requireAdmin, validate(updateCourseSchema), coursesController.update);
router.delete('/:id', requireAdmin, coursesController.remove);

export default router;
