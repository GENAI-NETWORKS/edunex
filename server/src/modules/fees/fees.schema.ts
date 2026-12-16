import { z } from 'zod';

export const recordPaymentSchema = z.object({
  amount: z.number().positive(),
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
