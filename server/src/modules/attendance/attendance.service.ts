import { prisma } from '../../config/prisma';
import { createError } from '../../middleware/errorHandler';
import { startOfMonth, endOfMonth, parseISO } from 'date-fns';
import crypto from 'crypto';
import QRCode from 'qrcode';

export const attendanceService = {
  async listSessions(query: { batchId?: string; date?: string }) {
    const where: any = {};
    if (query.batchId) where.batchId = query.batchId;
    if (query.date) where.date = new Date(query.date);
    return prisma.attendanceSession.findMany({
      where,
      orderBy: { date: 'desc' },
      include: { batch: { select: { batchName: true, course: { select: { name: true } } } }, _count: { select: { attendances: true } } },
    });
  },

  async createSession(data: { batchId: string; date: string; sessionType?: any; markedById: string }) {
    const existing = await prisma.attendanceSession.findUnique({ where: { batchId_date: { batchId: data.batchId, date: new Date(data.date) } } });
    if (existing) throw createError('Attendance session already exists for this batch and date', 409);

    const session = await prisma.attendanceSession.create({
      data: { batchId: data.batchId, date: new Date(data.date), sessionType: data.sessionType || 'CLASS', markedById: data.markedById },
    });

    // Auto-create attendance entries for all enrolled students (default Present)
    const enrollments = await prisma.enrollment.findMany({ where: { batchId: data.batchId } });
    if (enrollments.length > 0) {
      await prisma.attendance.createMany({
        data: enrollments.map((e) => ({ sessionId: session.id, studentId: e.studentId, status: 'PRESENT', markedById: data.markedById })),
      });
    }

    return prisma.attendanceSession.findUnique({
      where: { id: session.id },
      include: { attendances: { include: { student: { select: { id: true, name: true, studentCode: true } } } } },
    });
  },

  async getSession(sessionId: string) {
    return prisma.attendanceSession.findUnique({
      where: { id: sessionId },
      include: {
        batch: { select: { batchName: true, course: { select: { name: true } } } },
        attendances: { include: { student: { select: { id: true, name: true, studentCode: true, phone: true } } } },
      },
    });
  },

  async getSessionByBatchDate(batchId: string, dateStr: string) {
    const date = new Date(dateStr);
    return prisma.attendanceSession.findUnique({
      where: { batchId_date: { batchId, date } },
      include: {
        batch: { select: { batchName: true, course: { select: { name: true } } } },
        attendances: {
          include: { student: { select: { id: true, name: true, studentCode: true, phone: true, whatsapp: true, guardianPhone: true } } },
          orderBy: { student: { name: 'asc' } },
        },
      },
    });
  },

  async updateSessionType(sessionId: string, sessionType: 'CLASS' | 'HOLIDAY' | 'CANCELLED') {
    return prisma.attendanceSession.update({ where: { id: sessionId }, data: { sessionType } });
  },

  async markAttendance(sessionId: string, records: { studentId: string; status: any; notes?: string }[], userId: string) {
    const updates = records.map((r) =>
      prisma.attendance.upsert({
        where: { sessionId_studentId: { sessionId, studentId: r.studentId } },
        update: { status: r.status, notes: r.notes, editedAt: new Date(), editedById: userId },
        create: { sessionId, studentId: r.studentId, status: r.status, notes: r.notes, markedById: userId },
      })
    );
    return Promise.all(updates);
  },

  async monthlyRegister(batchId: string, month: string) {
    const date = parseISO(month + '-01');
    const start = startOfMonth(date);
    const end = endOfMonth(date);

    const [sessions, enrollments] = await Promise.all([
      prisma.attendanceSession.findMany({
        where: { batchId, date: { gte: start, lte: end } },
        include: { attendances: true },
        orderBy: { date: 'asc' },
      }),
      prisma.enrollment.findMany({ where: { batchId }, include: { student: { select: { id: true, name: true, studentCode: true } } } }),
    ]);

    const students = enrollments.map((e) => e.student);
    const register = students.map((student) => {
      const attendance: Record<string, string> = {};
      sessions.forEach((session) => {
        const dateKey = session.date.toISOString().split('T')[0];
        const record = session.attendances.find((a) => a.studentId === student.id);
        attendance[dateKey] = record ? record.status : 'N/A';
      });
      const classSessions = sessions.filter((s) => s.sessionType === 'CLASS');
      const present = classSessions.filter((s) =>
        s.attendances.some((a) => a.studentId === student.id && ['PRESENT', 'LATE'].includes(a.status))
      ).length;
      const percentage = classSessions.length > 0 ? Math.round((present / classSessions.length) * 100) : 0;
      return { student, attendance, totalClasses: classSessions.length, present, percentage };
    });

    return { sessions: sessions.map((s) => ({ id: s.id, date: s.date, sessionType: s.sessionType })), register };
  },

  async todayAttendance(batchId: string) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return prisma.attendanceSession.findUnique({
      where: { batchId_date: { batchId, date: today } },
      include: { attendances: { include: { student: { select: { id: true, name: true, studentCode: true, phone: true, whatsapp: true } } } } },
    });
  },

  async absentees(query: { batchId?: string; date?: string }) {
    const date = query.date ? new Date(query.date) : new Date();
    date.setHours(0, 0, 0, 0);
    const where: any = { date };
    if (query.batchId) where.batchId = query.batchId;

    return prisma.attendanceSession.findMany({
      where,
      include: {
        batch: { select: { batchName: true } },
        attendances: {
          where: { status: 'ABSENT' },
          include: { student: { select: { id: true, name: true, phone: true, whatsapp: true, guardianPhone: true } } },
        },
      },
    });
  },

  async generateQr(sessionId: string, baseUrl: string, expiryMinutes = 30) {
    const token = crypto.randomBytes(16).toString('hex');
    const expiresAt = new Date(Date.now() + expiryMinutes * 60 * 1000);
    await prisma.attendanceSession.update({ where: { id: sessionId }, data: { qrToken: token, qrExpiresAt: expiresAt } });
    const checkinUrl = `${baseUrl}/attendance/checkin/${token}`;
    const qrDataUrl = await QRCode.toDataURL(checkinUrl, { width: 260, margin: 2 });
    return { token, expiresAt, checkinUrl, qrDataUrl };
  },

  async qrCheckin(token: string, studentIdentifier: string) {
    const session = await prisma.attendanceSession.findFirst({ where: { qrToken: token } });
    if (!session) throw createError('Invalid QR token', 400);
    if (!session.qrExpiresAt || session.qrExpiresAt < new Date()) throw createError('QR code has expired', 400);

    const student = await prisma.student.findFirst({
      where: { deletedAt: null, OR: [{ id: studentIdentifier }, { studentCode: studentIdentifier.trim().toUpperCase() }] },
    });
    if (!student) throw createError('Student ID not found', 404);

    const enrolled = await prisma.enrollment.findUnique({ where: { studentId_batchId: { studentId: student.id, batchId: session.batchId } } });
    if (!enrolled) throw createError('Student is not enrolled in this batch', 403);

    const existing = await prisma.attendance.findUnique({ where: { sessionId_studentId: { sessionId: session.id, studentId: student.id } } });
    if (existing) {
      await prisma.attendance.update({ where: { id: existing.id }, data: { status: 'PRESENT', editedAt: new Date() } });
    } else {
      await prisma.attendance.create({ data: { sessionId: session.id, studentId: student.id, status: 'PRESENT', markedById: student.id } });
    }

    return { message: `Welcome ${student.name}! Attendance marked Present.`, studentName: student.name, date: session.date };
  },
};
