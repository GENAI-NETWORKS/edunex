import { z } from 'zod';

export const createCourseSchema = z.object({
  name: z.string().min(2),
  category: z.string().min(2),
  durationWeeks: z.number().int().positive(),
  fee: z.number().positive(),
  syllabusSummary: z.string().optional(),
  isActive: z.boolean().optional(),
});

export const updateCourseSchema = createCourseSchema.partial();
