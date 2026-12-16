import { z } from 'zod';

export const createStudentSchema = z.object({
  name: z.string().min(2),
  phone: z.string().min(10),
  whatsapp: z.string().optional(),
  email: z.string().email().optional().or(z.literal('')),
  city: z.string().optional(),
  qualification: z.string().optional(),
  currentStatus: z.enum(['STUDENT', 'WORKING', 'JOB_SEEKER']).optional(),
  guardianName: z.string().optional(),
  guardianPhone: z.string().optional(),
  guardianRelation: z.string().optional(),
  address: z.string().optional(),
  idProofType: z.string().optional(),
  enquiryId: z.string().optional(),
});

export const updateStudentSchema = createStudentSchema.partial().extend({
  status: z.enum(['ACTIVE', 'COMPLETED', 'DROPPED', 'ON_HOLD']).optional(),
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
