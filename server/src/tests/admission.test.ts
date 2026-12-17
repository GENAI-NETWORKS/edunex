import assert from 'node:assert/strict';
import { test } from 'node:test';
import { prisma } from '../config/prisma';
import { admissionSchema } from '../modules/fees/fees.schema';
import { feesService } from '../modules/fees/fees.service';

const input = {
  student: { name: 'Sample Student', phone: '0000000000' },
  courseId: 'csamplecourse', batchId: 'csamplebatch', joiningDate: '2026-01-31',
  courseFee: 12000, discount: 2000, paymentMode: 'UPI', reference: 'test',
};

test('admissions reject invalid amounts before creating records', () => {
  for (const initialPayment of [-1, 10000.01, 1.234]) {
    assert.equal(admissionSchema.safeParse({ ...input, initialPayment }).success, false);
  }
});

for (const paymentPlan of ['FULL', 'INSTALLMENTS']) {
  for (const initialPayment of [0, 2000.01, 10000]) {
    test(`${paymentPlan} admission with ${initialPayment} paid`, async t => {
      const writes: Record<string, any> = {};
      const create = (name: string) => ({ data }: any) => (writes[name] = { id: name, ...data });
      const db = {
        student: { count: () => 0, create: create('student') },
        batch: { findUnique: () => ({ courseId: input.courseId, capacity: 2, _count: { enrollments: 0 } }) },
        enrollment: { create: create('enrollment') },
        feePlan: { create: create('plan'), findUniqueOrThrow: () => writes.plan },
        installment: { createMany: ({ data }: any) => { writes.schedule = data; } },
        payment: { create: create('payment') },
        receipt: { create: create('receipt') },
        setting: { findUnique: () => null, upsert: () => undefined },
        auditLog: { create: create('audit') },
      };
      t.mock.method(prisma, '$transaction', (fn: Function) => fn(db));
      await feesService.admit(admissionSchema.parse({ ...input, initialPayment, paymentPlan }), 'collector');
      const due = 1000000 - Math.round(initialPayment * 100);
      assert.equal(writes.plan.totalAmount, 10000);
      assert.equal(writes.plan.paidAmount, initialPayment);
      assert.equal(writes.plan.dueAmount, due / 100);
      const schedule = writes.schedule ?? [];
      assert.equal(schedule.length, !due ? 0 : paymentPlan === 'FULL' ? 1 : 3);
      assert.equal(schedule.reduce((sum: number, item: any) => sum + Math.round(item.amount * 100), 0), due);
      assert.equal(Boolean(writes.receipt), initialPayment > 0);
      assert.equal(writes.payment?.amount ?? 0, initialPayment);
      if (initialPayment) {
        assert.equal(writes.payment.mode, 'UPI');
        assert.equal(writes.payment.feePlanId, writes.plan.id);
        assert.equal(writes.receipt.paymentId, writes.payment.id);
      }
    });
  }
}
