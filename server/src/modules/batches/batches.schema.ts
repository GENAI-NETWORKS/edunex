import { z } from 'zod';

export const createBatchSchema = z.object({
  batchName: z.string().min(2),
  courseId: z.string().cuid(),
  trainerId: z.string().cuid().optional(),
  startDate: z.string().transform((v) => new Date(v)),
  endDate: z.string().transform((v) => new Date(v)).optional(),
  daysOfWeek: z.array(z.string()),
  timing: z.string(),
  mode: z.enum(['ONLINE', 'OFFLINE', 'HYBRID']).default('OFFLINE'),
  capacity: z.number().int().positive(),
  status: z.enum(['UPCOMING', 'RUNNING', 'COMPLETED']).default('UPCOMING'),
});

export const updateBatchSchema = createBatchSchema.partial();
