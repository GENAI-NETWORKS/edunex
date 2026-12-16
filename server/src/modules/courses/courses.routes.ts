import { Router } from 'express';
import { coursesController } from './courses.controller';
import { coursesService } from './courses.service';
import { authenticate } from '../../middleware/auth';
import { requireAdmin } from '../../middleware/roleGuard';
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

router.get('/', coursesController.list);
router.post('/', requireAdmin, validate(createCourseSchema), coursesController.create);
router.get('/:id', coursesController.getById);
router.patch('/:id', requireAdmin, validate(updateCourseSchema), coursesController.update);
router.delete('/:id', requireAdmin, coursesController.remove);

export default router;
