import { prisma } from '../../config/prisma';
import { createError } from '../../middleware/errorHandler';
import { env } from '../../config/env';
import { writeAuditLog } from '../../utils/auditLog';
import { studentsService } from '../students/students.service';

const getNextReceiptNumber = async (): Promise<string> => {
  const setting = await prisma.setting.findUnique({ where: { key: 'receipt_sequence' } });
  const seq = parseInt(setting?.value || '0') + 1;
  await prisma.setting.upsert({ where: { key: 'receipt_sequence' }, update: { value: String(seq) }, create: { key: 'receipt_sequence', value: String(seq) } });
  const prefix = (await prisma.setting.findUnique({ where: { key: 'receipt_prefix' } }))?.value || env.RECEIPT_PREFIX;
  return `${prefix}-${String(seq).padStart(5, '0')}`;
};

export const feesService = {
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
            student: { select: { id: true, name: true, studentCode: true } },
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
    const plan = await prisma.feePlan.findUnique({ where: { id: planId }, include: { student: true, enrollment: { include: { course: true } } } });
    if (!plan) throw createError('Fee plan not found', 404);

    const paidAt = data.paidAt ? new Date(data.paidAt) : new Date();
    const receiptNumber = await getNextReceiptNumber();

    const [payment] = await prisma.$transaction([
      prisma.payment.create({
        data: { feePlanId: planId, amount: data.amount, mode: data.mode, reference: data.reference, paidAt, collectedById: userId, notes: data.notes },
      }),
    ]);

    const receipt = await prisma.receipt.create({
      data: { receiptNumber, paymentId: payment.id },
    });

    // Update fee plan balances
    const newPaid = Number(plan.paidAmount) + data.amount;
    const newDue = Number(plan.totalAmount) - newPaid;
    await prisma.feePlan.update({ where: { id: planId }, data: { paidAmount: newPaid, dueAmount: Math.max(0, newDue) } });

    // Update installment status
    const pendingInstallments = await prisma.installment.findMany({
      where: { feePlanId: planId, status: { in: ['PENDING', 'OVERDUE'] } },
      orderBy: { dueDate: 'asc' },
    });
    let remaining = data.amount;
    for (const inst of pendingInstallments) {
      if (remaining <= 0) break;
      if (remaining >= Number(inst.amount)) {
        await prisma.installment.update({ where: { id: inst.id }, data: { status: 'PAID', paidAt } });
        remaining -= Number(inst.amount);
      }
    }

    await writeAuditLog({ userId, action: 'PAYMENT_RECORDED', entity: 'FeePlan', entityId: planId });
    return { payment, receipt };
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
