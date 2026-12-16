import { Router } from 'express';
import { followupsController } from './followups.controller';
import { authenticate } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { createFollowUpSchema, completeFollowUpSchema } from './followups.schema';

const router = Router();
router.use(authenticate);

router.get('/', followupsController.list);
router.post('/', validate(createFollowUpSchema), followupsController.create);
router.get('/today', followupsController.today);
router.get('/overdue', followupsController.overdue);
router.get('/upcoming', followupsController.upcoming);
router.get('/completed', followupsController.completed);
router.get('/overdue-count', followupsController.overdueCount);
router.patch('/:id/complete', validate(completeFollowUpSchema), followupsController.complete);
router.delete('/:id', followupsController.remove);

export default router;
