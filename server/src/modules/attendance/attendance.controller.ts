import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../middleware/auth';
import { attendanceService } from './attendance.service';

export const attendanceController = {
  async listSessions(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: await attendanceService.listSessions(req.query as any) }); } catch (err) { next(err); }
  },
  async createSession(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.status(201).json({ success: true, data: await attendanceService.createSession({ ...req.body, markedById: req.user!.userId }) }); } catch (err) { next(err); }
  },
  async getSession(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: await attendanceService.getSession(req.params.sessionId) }); } catch (err) { next(err); }
  },
  async getSessionByBatchDate(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { batchId, date } = req.query as { batchId: string; date: string };
      res.json({ success: true, data: await attendanceService.getSessionByBatchDate(batchId, date) });
    } catch (err) { next(err); }
  },
  async updateSessionType(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: await attendanceService.updateSessionType(req.params.sessionId, req.body.sessionType) }); } catch (err) { next(err); }
  },
  async markAttendance(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: await attendanceService.markAttendance(req.params.sessionId, req.body.records, req.user!.userId) }); } catch (err) { next(err); }
  },
  async monthlyRegister(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const month = req.query.month as string || new Date().toISOString().slice(0, 7);
      res.json({ success: true, data: await attendanceService.monthlyRegister(req.params.batchId, month) });
    } catch (err) { next(err); }
  },
  async todayAttendance(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: await attendanceService.todayAttendance(req.params.batchId) }); } catch (err) { next(err); }
  },
  async absentees(req: AuthRequest, res: Response, next: NextFunction) {
    try { res.json({ success: true, data: await attendanceService.absentees(req.query as any) }); } catch (err) { next(err); }
  },
  async generateQr(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const baseUrl = process.env.CORS_ORIGIN || 'http://localhost:5173';
      res.json({ success: true, data: await attendanceService.generateQr(req.params.sessionId, baseUrl) });
    } catch (err) { next(err); }
  },
  async qrCheckin(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const identifier = req.body.studentCode || req.body.studentId;
      res.json({ success: true, data: await attendanceService.qrCheckin(req.params.token, identifier) });
    } catch (err) { next(err); }
  },
};
