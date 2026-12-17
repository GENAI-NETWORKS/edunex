import { Prisma, PaymentMode } from '@prisma/client';
import { addMonths } from 'date-fns';
import type { Admission } from './fees.schema';
import { prisma } from '../../config/prisma';
import { createError } from '../../middleware/errorHandler';
import { env } from '../../config/env';
import { studentsService } from '../students/students.service';

const getNextReceiptNumber = async (db: Prisma.TransactionClient): Promise<string> => {
  const setting = await db.setting.findUnique({ where: { key: 'receipt_sequence' } });
  const seq = parseInt(setting?.value || '0') + 1;
  await db.setting.upsert({ where: { key: 'receipt_sequence' }, update: { value: String(seq) }, create: { key: 'receipt_sequence', value: String(seq) } });
  const prefix = (await db.setting.findUnique({ where: { key: 'receipt_prefix' } }))?.value || env.RECEIPT_PREFIX;
  return `${prefix}-${String(seq).padStart(5, '0')}`;
};

async function savePayment(db: Prisma.TransactionClient, planId: string, data: {
  amount: number; mode: PaymentMode; paidAt: Date; reference?: string; notes?: string;
}, userId: string) {
  const receiptNumber = await getNextReceiptNumber(db);
  const payment = await db.payment.create({
    data: { feePlanId: planId, amount: data.amount, mode: data.mode, reference: data.reference,
      paidAt: data.paidAt, collectedById: userId, notes: data.notes },
  });
  const receipt = await db.receipt.create({ data: { receiptNumber, paymentId: payment.id } });
  await db.auditLog.create({ data: { userId, action: 'PAYMENT_RECORDED', entity: 'FeePlan', entityId: planId } });
  return { payment, receipt };
}

export function admissionSchedule(data: Admission) {
  const due = Math.round((data.courseFee - data.discount - data.initialPayment) * 100);
  if (!due) return [];
  const count = data.paymentPlan === 'FULL' ? 1 : data.installmentCount;
  const offset = data.initialPayment && count > 1 ? 1 : 0;
  return Array.from({ length: count }, (_, i) => ({
    amount: (Math.floor(due / count) + (i < due % count ? 1 : 0)) / 100,
    dueDate: addMonths(data.joiningDate, offset + i),
  }));
}

export const feesService = {
  async admit(data: Admission, userId: string) {
    return prisma.$transaction(async db => {
      const { guardianName, guardianPhone, guardianRelation, address } = data.student;
      const student = data.enquiryId
        ? await studentsService.convertFromEnquiry(data.enquiryId, { guardianName, guardianPhone, guardianRelation, address }, userId, db)
        : await studentsService.create(data.student, userId, db);
      const enrollment = await studentsService.enroll(student.id, {
        ...data, installments: admissionSchedule(data),
      }, userId, db);
      if (data.initialPayment > 0) {
        const plan = await db.feePlan.findUniqueOrThrow({ where: { enrollmentId: enrollment.id } });
        await savePayment(db, plan.id, {
          amount: data.initialPayment, mode: data.paymentMode, reference: data.reference,
          notes: 'Initial admission payment', paidAt: new Date(),
        }, userId);
      }
      return { id: student.id, studentCode: student.studentCode };
    }, { isolationLevel: 'Serializable', timeout: 30000 });
  },

  async listPlans(query: any) {
    const where: any = {};
    if (query.studentId) where.studentId = query.studentId;
    if (query.search) {
      where.student = {
        OR: [
          { name: { contains: query.search } },
          { studentCode: { contains: query.search } },
          { phone: { contains: query.search } },
        ],
      };
    }
    return prisma.feePlan.findMany({
      where,
      include: {
        student: { select: { id: true, name: true, studentCode: true, phone: true, whatsapp: true } },
        enrollment: { include: { course: { select: { name: true } }, batch: { select: { batchName: true } } } },
        installments: { orderBy: { dueDate: 'asc' } },
        payments: { include: { receipt: true }, orderBy: { paidAt: 'desc' } },
      },
      orderBy: { createdAt: 'desc' },
    });
  },

  async listPayments() {
    return prisma.payment.findMany({
      orderBy: { paidAt: 'desc' },
      take: 100,
      include: {
        receipt: true,
        feePlan: {
          include: {
            student: { select: { id: true, name: true, studentCode: true, whatsapp: true, phone: true } },
            enrollment: { include: { course: { select: { name: true } } } },
          },
        },
      },
    });
  },

  async getPlan(planId: string) {
    const plan = await prisma.feePlan.findUnique({
      where: { id: planId },
      include: {
        student: { select: { id: true, name: true, studentCode: true, phone: true } },
        enrollment: { include: { course: true, batch: true } },
        installments: { orderBy: { dueDate: 'asc' } },
        payments: { include: { receipt: true }, orderBy: { paidAt: 'desc' } },
      },
    });
    if (!plan) throw createError('Fee plan not found', 404);
    return plan;
  },

  async getDues(query: any) {
    const where: any = { dueAmount: { gt: 0 } };
    if (query.overdue) {
      where.installments = { some: { status: 'OVERDUE' } };
    }
    return prisma.feePlan.findMany({
      where,
      include: {
        student: { select: { id: true, name: true, studentCode: true, phone: true } },
        enrollment: { include: { course: { select: { name: true } } } },
        installments: { where: { status: { in: ['PENDING', 'OVERDUE'] } }, orderBy: { dueDate: 'asc' } },
      },
      orderBy: { dueAmount: 'desc' },
    });
  },

  async recordPayment(planId: string, data: any, userId: string) {
    return prisma.$transaction(async db => {
      const plan = await db.feePlan.findUnique({ where: { id: planId } });
      if (!plan) throw createError('Fee plan not found', 404);
      if (data.amount > Number(plan.dueAmount)) throw createError('Payment exceeds outstanding balance', 400);
      const paidAt = data.paidAt ? new Date(data.paidAt) : new Date();
      const result = await savePayment(db, planId, { ...data, paidAt }, userId);
      // Update fee plan balances
      const newPaid = plan.paidAmount.plus(data.amount);
      const newDue = plan.totalAmount.minus(newPaid);
      await db.feePlan.update({ where: { id: planId }, data: { paidAmount: newPaid, dueAmount: newDue } });

      // Update installment status
      const pendingInstallments = await db.installment.findMany({
        where: { feePlanId: planId, status: { in: ['PENDING', 'OVERDUE'] } },
        orderBy: { dueDate: 'asc' },
      });
      // The admission payment has already been deducted from the schedule.
      // Include credit from earlier partial payments without counting it twice.
      let remaining = pendingInstallments.reduce((sum, inst) => sum.plus(inst.amount), new Prisma.Decimal(0)).minus(newDue);
      for (const inst of pendingInstallments) {
        if (remaining.lessThan(inst.amount)) break;
        await db.installment.update({ where: { id: inst.id }, data: { status: 'PAID', paidAt } });
        remaining = remaining.minus(inst.amount);
      }

      return result;
    }, { isolationLevel: 'Serializable', timeout: 30000 });
  },

  async summary() {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    const [collected, pending] = await Promise.all([
      prisma.payment.aggregate({ _sum: { amount: true }, where: { paidAt: { gte: startOfMonth, lte: endOfMonth } } }),
      prisma.feePlan.aggregate({ _sum: { dueAmount: true }, where: { dueAmount: { gt: 0 } } }),
    ]);

    return {
      collectedThisMonth: Number(collected._sum.amount || 0),
      totalPending: Number(pending._sum.dueAmount || 0),
    };
  },

  async enroll(studentId: string, data: any, userId: string) {
    return studentsService.enroll(studentId, data, userId);
  },
};
