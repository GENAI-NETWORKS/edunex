import { prisma } from '../../config/prisma';
import { Prisma } from '@prisma/client';
import { createError } from '../../middleware/errorHandler';
import { getPaginationParams, buildPaginatedResponse } from '../../utils/pagination';
import { writeAuditLog } from '../../utils/auditLog';
import { env } from '../../config/env';
import { format } from 'date-fns';

const generateStudentCode = async (db: Prisma.TransactionClient): Promise<string> => {
  const year = new Date().getFullYear();
  const count = await db.student.count();
  return `${env.STUDENT_CODE_PREFIX}-${year}-${String(count + 1).padStart(4, '0')}`;
};

export const studentsService = {
  async list(query: any) {
    const { page, limit, skip } = getPaginationParams(query);
    const where: any = { deletedAt: null };
    if (query.status) where.status = query.status;
    if (query.search) {
      where.OR = [
        { name: { contains: query.search } },
        { phone: { contains: query.search } },
        { studentCode: { contains: query.search } },
        { email: { contains: query.search } },
      ];
    }

    // Fetch only the displayed columns and the latest enrollment in one round trip.
    if (query.view === 'summary') {
      const pattern = '%' + (query.search || '') + '%';
      const rows = await prisma.$queryRaw<Array<{
        id: string; studentCode: string; name: string; phone: string; city: string | null;
        status: string; createdAt: Date; total: bigint; courseName: string | null; batchName: string | null;
      }>>`
        SELECT s.*, c.name AS courseName, b.batchName
        FROM (
          SELECT id, studentCode, name, phone, city, status, createdAt, COUNT(*) OVER () AS total
          FROM Student WHERE deletedAt IS NULL
          ${query.status ? Prisma.sql`AND status = ${query.status}` : Prisma.empty}
          ${query.search ? Prisma.sql`AND (name LIKE ${pattern} OR phone LIKE ${pattern}
            OR studentCode LIKE ${pattern} OR email LIKE ${pattern})` : Prisma.empty}
          ORDER BY createdAt DESC, id DESC LIMIT ${limit} OFFSET ${skip}
        ) s
        LEFT JOIN Enrollment e ON e.id = (
          SELECT id FROM Enrollment WHERE studentId = s.id ORDER BY createdAt DESC, id DESC LIMIT 1
        )
        LEFT JOIN Course c ON c.id = e.courseId
        LEFT JOIN Batch b ON b.id = e.batchId
        ORDER BY s.createdAt DESC, s.id DESC
      `;
      const total = rows.length ? Number(rows[0].total) : skip ? await prisma.student.count({ where }) : 0;
      const data = rows.map(({ total, courseName, batchName, ...student }) => ({
        ...student,
        enrollments: courseName === null ? [] : [{ course: { name: courseName }, batch: { batchName } }],
      }));
      return buildPaginatedResponse(data, total, page, limit);
    }

    const [total, data] = await Promise.all([
      prisma.student.count({ where }),
      prisma.student.findMany({
        where, skip, take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          enrollments: { include: { course: { select: { name: true } }, batch: { select: { batchName: true } } } },
        },
      }),
    ]);

    return buildPaginatedResponse(data, total, page, limit);
  },

  async create(data: any, userId: string, db: Prisma.TransactionClient = prisma) {
    const studentCode = await generateStudentCode(db);
    const student = await db.student.create({
      data: { ...data, studentCode, email: data.email || null },
    });
    await db.auditLog.create({ data: { userId, action: 'CREATED', entity: 'Student', entityId: student.id } });
    return student;
  },

  async convertFromEnquiry(enquiryId: string, extraData: any, userId: string, db: Prisma.TransactionClient = prisma) {
    const enquiry = await db.enquiry.findFirst({ where: { id: enquiryId, deletedAt: null }, include: { enrollment: true } });
    if (!enquiry) throw createError('Enquiry not found', 404);
    const existingStudent = await db.student.findUnique({ where: { enquiryId } });
    if (existingStudent || enquiry.enrollment) throw createError('Enquiry already converted to student', 409);

    const studentCode = await generateStudentCode(db);
    const student = await db.student.create({
      data: {
        studentCode,
        name: enquiry.name,
        phone: enquiry.phone,
        whatsapp: enquiry.whatsapp,
        email: enquiry.email,
        city: enquiry.city,
        qualification: enquiry.qualification,
        currentStatus: enquiry.currentStatus,
        enquiryId: enquiry.id,
        ...extraData,
      },
    });

    await db.enquiry.update({ where: { id: enquiryId }, data: { leadStatus: 'ENROLLED' } });
    await db.auditLog.create({ data: { userId, action: 'CONVERTED', entity: 'Student', entityId: student.id } });
    return student;
  },

  async getById(id: string, trainerView = false) {
    const student = await prisma.student.findFirst({
      where: { id, deletedAt: null },
      include: {
        enrollments: {
          include: {
            course: trainerView ? { select: { id: true, name: true } } : true,
            batch: { include: { trainer: { select: { id: true, name: true } } } },
            feePlan: { include: { installments: { orderBy: { dueDate: 'asc' } }, payments: { include: { receipt: true }, orderBy: { paidAt: 'desc' } } } },
          },
        },
        attendances: {
          include: { session: { select: { date: true, sessionType: true, batch: { select: { batchName: true } } } } },
          orderBy: { markedAt: 'desc' },
          take: 30,
        },
      },
    });
    if (!student) throw createError('Student not found', 404);
    const interactions = student.enquiryId
      ? await prisma.interaction.findMany({ where: { enquiryId: student.enquiryId }, orderBy: { createdAt: 'desc' } })
      : [];
    return { ...student, interactions };
  },

  async update(id: string, data: any, userId: string) {
    const updated = await prisma.student.update({ where: { id }, data: { ...data, email: data.email || null } });
    await writeAuditLog({ userId, action: 'UPDATED', entity: 'Student', entityId: id });
    return updated;
  },

  async remove(id: string, userId: string) {
    const updated = await prisma.student.update({ where: { id }, data: { deletedAt: new Date() } });
    await writeAuditLog({ userId, action: 'DELETED', entity: 'Student', entityId: id });
    return updated;
  },

  async enroll(studentId: string, data: any, userId: string, db: Prisma.TransactionClient = prisma) {
    const batch = await db.batch.findUnique({ where: { id: data.batchId }, include: { _count: { select: { enrollments: true } } } });
    if (!batch) throw createError('Batch not found', 404);
    if (batch._count.enrollments >= batch.capacity) throw createError('Batch is full', 400);

    if (batch.courseId !== data.courseId) throw createError('Choose a batch for the selected course', 400);
    const netFee = Math.round((data.courseFee - (data.discount || 0)) * 100) / 100;
    const paid = data.initialPayment || 0;
    const due = Math.round((netFee - paid) * 100) / 100;
    const enrollment = await db.enrollment.create({
      data: {
        studentId,
        courseId: data.courseId,
        batchId: data.batchId,
        joiningDate: data.joiningDate,
        mode: data.mode,
        courseFee: data.courseFee,
        discount: data.discount || 0,
        discountReason: data.discountReason,
        netFee,
        paymentPlan: data.paymentPlan,
        counselorId: data.counselorId,
      },
    });

    // Create fee plan
    const feePlan = await db.feePlan.create({
      data: {
        studentId,
        enrollmentId: enrollment.id,
        totalAmount: netFee,
        paidAmount: paid,
        dueAmount: due,
      },
    });

    // Create installments if provided
    if (data.installments?.length) {
      await db.installment.createMany({
        data: data.installments.map((inst: any) => ({
          feePlanId: feePlan.id,
          amount: inst.amount,
          dueDate: inst.dueDate,
          status: 'PENDING',
        })),
      });
    } else if (due > 0) {
      await db.installment.create({
        data: { feePlanId: feePlan.id, amount: due, dueDate: data.joiningDate, status: 'PENDING' },
      });
    }

    await db.auditLog.create({ data: { userId, action: 'ENROLLED', entity: 'Enrollment', entityId: enrollment.id } });
    return enrollment;
  },

  async attendanceSummary(studentId: string) {
    const attendances = await prisma.attendance.findMany({
      where: { studentId },
      include: { session: { select: { date: true, batchId: true, sessionType: true } } },
    });
    const total = attendances.filter((a) => a.session.sessionType === 'CLASS').length;
    const present = attendances.filter((a) => ['PRESENT', 'LATE'].includes(a.status)).length;
    const percentage = total > 0 ? Math.round((present / total) * 100) : 0;
    return { total, present, absent: total - present, percentage };
  },

  async feeSummary(studentId: string) {
    const feePlans = await prisma.feePlan.findMany({
      where: { studentId },
      include: { installments: true, payments: true },
    });
    const totalFee = feePlans.reduce((s, p) => s + Number(p.totalAmount), 0);
    const paidAmount = feePlans.reduce((s, p) => s + Number(p.paidAmount), 0);
    return { totalFee, paidAmount, dueAmount: totalFee - paidAmount };
  },

  async transferBatch(enrollmentId: string, newBatchId: string, reason: string | undefined, userId: string) {
    const enrollment = await prisma.enrollment.findUnique({ where: { id: enrollmentId } });
    if (!enrollment) throw createError('Enrollment not found', 404);
    const targetBatch = await prisma.batch.findUnique({ where: { id: newBatchId }, include: { _count: { select: { enrollments: true } } } });
    if (!targetBatch) throw createError('Target batch not found', 404);
    if (targetBatch._count.enrollments >= targetBatch.capacity) throw createError('Target batch is full', 400);

    const updated = await prisma.enrollment.update({
      where: { id: enrollmentId },
      data: { batchId: newBatchId },
      include: { batch: true },
    });

    await writeAuditLog({
      userId,
      action: 'BATCH_TRANSFERRED',
      entity: 'Enrollment',
      entityId: enrollmentId,
      changes: { batchId: { from: enrollment.batchId, to: newBatchId }, ...(reason ? { reason: { from: null, to: reason } } : {}) },
    });
    return updated;
  },
};
