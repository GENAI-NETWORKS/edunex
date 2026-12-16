import { Router } from 'express';
import { studentsController } from './students.controller';
import { authenticate } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { createStudentSchema, updateStudentSchema, enrollStudentSchema } from './students.schema';
import { upload } from '../../middleware/upload';

const router = Router();
router.use(authenticate);

router.get('/', studentsController.list);
router.post('/', validate(createStudentSchema), studentsController.create);
router.post('/from-enquiry/:enquiryId', studentsController.convertFromEnquiry);
router.get('/export', studentsController.exportCsv);
router.get('/:id', studentsController.getById);
router.patch('/:id', validate(updateStudentSchema), studentsController.update);
router.delete('/:id', studentsController.remove);
router.post('/:id/photo', upload.single('photo'), studentsController.uploadPhoto);
router.post('/:id/documents', upload.single('document'), studentsController.uploadDocument);
router.get('/:id/attendance-summary', studentsController.attendanceSummary);
router.get('/:id/fee-summary', studentsController.feeSummary);
router.get('/:id/admission-pdf', studentsController.admissionPdf);
router.post('/enrollments/:enrollmentId/transfer', studentsController.transferBatch);

export default router;
