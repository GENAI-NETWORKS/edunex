import { createStudentSchema } from '../students/students.schema';
import { z } from 'zod';

export const recordPaymentSchema = z.object({
  amount: z.number().positive().multipleOf(0.01),
  mode: z.enum(['CASH', 'UPI', 'CARD', 'BANK_TRANSFER', 'CHEQUE']),
  reference: z.string().optional(),
  paidAt: z.string().optional(),
  notes: z.string().optional(),
});

export const enrollStudentSchema = z.object({
  courseId: z.string().cuid(),
  batchId: z.string().cuid(),
  joiningDate: z.string().transform((v) => new Date(v)),
  mode: z.enum(['ONLINE', 'OFFLINE', 'HYBRID']).default('OFFLINE'),
  courseFee: z.number().positive(),
  discount: z.number().min(0).default(0),
  discountReason: z.string().optional(),
  paymentPlan: z.enum(['FULL', 'INSTALLMENTS']).default('FULL'),
  counselorId: z.string().optional(),
  installments: z.array(z.object({
    amount: z.number().positive(),
    dueDate: z.string().transform((v) => new Date(v)),
  })).optional(),
});

export const admissionSchema = enrollStudentSchema.omit({ installments: true }).extend({
  student: createStudentSchema.omit({ enquiryId: true }),
  enquiryId: z.string().cuid().optional(),
  joiningDate: z.coerce.date(),
  courseFee: z.number().positive().max(99999999.99).multipleOf(0.01),
  discount: z.number().nonnegative().multipleOf(0.01).default(0),
  initialPayment: z.number().nonnegative().multipleOf(0.01).default(0),
  paymentMode: recordPaymentSchema.shape.mode.default('CASH'),
  reference: z.string().trim().max(191).optional(),
  installmentCount: z.number().int().min(2).max(6).default(3),
}).superRefine((v, ctx) => {
  const due = Math.round((v.courseFee - v.discount - v.initialPayment) * 100);
  if (due < 0 || (v.paymentPlan === 'INSTALLMENTS' && due > 0 && due < v.installmentCount)) {
    ctx.addIssue({ code: 'custom', path: ['initialPayment'], message: 'Invalid balance for selected plan' });
  }
});
export type Admission = z.infer<typeof admissionSchema>;
