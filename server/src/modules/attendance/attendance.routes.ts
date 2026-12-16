import { Router } from 'express';
import { attendanceController } from './attendance.controller';
import { authenticate } from '../../middleware/auth';
import { requireAdminOrTrainer } from '../../middleware/roleGuard';

const router = Router();

// Public QR check-in endpoint for students
router.post('/qr/:token', attendanceController.qrCheckin);

router.use(authenticate);

router.get('/sessions', attendanceController.listSessions);
router.get('/sessions/lookup', attendanceController.getSessionByBatchDate);
router.post('/sessions', requireAdminOrTrainer, attendanceController.createSession);
router.get('/sessions/:sessionId', attendanceController.getSession);
router.patch('/sessions/:sessionId/type', requireAdminOrTrainer, attendanceController.updateSessionType);
router.post('/sessions/:sessionId/mark', requireAdminOrTrainer, attendanceController.markAttendance);
router.get('/batch/:batchId/register', attendanceController.monthlyRegister);
router.get('/batch/:batchId/today', attendanceController.todayAttendance);
router.get('/absentees', attendanceController.absentees);
router.post('/sessions/:sessionId/generate-qr', requireAdminOrTrainer, attendanceController.generateQr);

export default router;
