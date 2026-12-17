import { Router } from 'express';
import { feesController } from './fees.controller';
import { authenticate } from '../../middleware/auth';
import { requireAdminOrAccounts, requireRoles } from '../../middleware/roleGuard';
import { Role } from '@prisma/client';
import { validate } from '../../middleware/validate';
import { admissionSchema, recordPaymentSchema, enrollStudentSchema } from './fees.schema';

const router = Router();
router.use(authenticate);

router.post('/admissions', requireRoles(Role.ADMIN, Role.COUNSELOR, Role.ACCOUNTS), validate(admissionSchema), feesController.admit);
router.get('/plans', feesController.listPlans);
router.get('/plans/:planId', feesController.getPlan);
router.get('/payments', feesController.listPayments);
router.get('/dues', feesController.getDues);
router.post('/plans/:planId/payments', requireAdminOrAccounts, validate(recordPaymentSchema), feesController.recordPayment);
router.get('/payments/:paymentId/receipt', feesController.downloadReceipt);
router.post('/students/:studentId/enroll', requireRoles(Role.ADMIN, Role.COUNSELOR, Role.ACCOUNTS), validate(enrollStudentSchema), feesController.enroll);
router.get('/summary', feesController.summary);

export default router;
