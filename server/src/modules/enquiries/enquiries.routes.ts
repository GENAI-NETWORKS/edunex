import { Router } from 'express';
import { enquiriesController } from './enquiries.controller';
import { authenticate } from '../../middleware/auth';
import { requireRoles, requireAdminOrCounselor } from '../../middleware/roleGuard';
import { Role } from '@prisma/client';
import { validate } from '../../middleware/validate';
import { createEnquirySchema, updateEnquirySchema, updateStatusSchema } from './enquiries.schema';
import { upload } from '../../middleware/upload';

const router = Router();

// Public route - no auth required (for website embed)
router.post('/public', validate(createEnquirySchema), enquiriesController.createPublic);

// All routes below require auth
router.use(authenticate);
router.use(requireRoles(Role.ADMIN, Role.COUNSELOR, Role.ACCOUNTS));

router.get('/', enquiriesController.list);
router.post('/', requireAdminOrCounselor, validate(createEnquirySchema), enquiriesController.create);
router.get('/kanban', enquiriesController.kanban);
router.get('/export', enquiriesController.exportCsv);
router.post('/import', requireAdminOrCounselor, upload.single('file'), enquiriesController.importCsv);
router.get('/check-duplicate', enquiriesController.checkDuplicate);
router.get('/:id', enquiriesController.getById);
router.patch('/:id', requireAdminOrCounselor, validate(updateEnquirySchema), enquiriesController.update);
router.patch('/:id/status', requireAdminOrCounselor, validate(updateStatusSchema), enquiriesController.updateStatus);
router.delete('/:id', requireAdminOrCounselor, enquiriesController.remove);
router.get('/:id/timeline', enquiriesController.getTimeline);
router.post('/:id/notes', requireAdminOrCounselor, enquiriesController.addNote);

export default router;
