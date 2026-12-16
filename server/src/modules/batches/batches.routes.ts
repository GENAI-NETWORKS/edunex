import { Router } from 'express';
import { batchesController } from './batches.controller';
import { authenticate } from '../../middleware/auth';
import { requireAdmin, requireAdminOrCounselor } from '../../middleware/roleGuard';
import { validate } from '../../middleware/validate';
import { createBatchSchema, updateBatchSchema } from './batches.schema';

const router = Router();
router.use(authenticate);

router.get('/', batchesController.list);
router.post('/', requireAdmin, validate(createBatchSchema), batchesController.create);
router.get('/:id', batchesController.getById);
router.patch('/:id', requireAdmin, validate(updateBatchSchema), batchesController.update);
router.delete('/:id', requireAdmin, batchesController.remove);
router.get('/:id/students', batchesController.getStudents);

export default router;
