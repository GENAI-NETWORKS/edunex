import { z } from 'zod';

export const createFollowUpSchema = z.object({
  enquiryId: z.string().cuid(),
  scheduledAt: z.string().transform((v) => new Date(v)),
  type: z.enum(['CALL', 'WHATSAPP', 'EMAIL', 'VISIT', 'DEMO', 'OTHER']).default('CALL'),
  notes: z.string().optional(),
});

export const completeFollowUpSchema = z.object({
  outcome: z.enum(['ANSWERED', 'NOT_ANSWERED', 'BUSY', 'CALL_BACK_LATER', 'INTERESTED', 'NOT_INTERESTED', 'WRONG_NUMBER']),
  notes: z.string().optional(),
  nextFollowUp: z.object({
    scheduledAt: z.string().transform((v) => new Date(v)),
    type: z.enum(['CALL', 'WHATSAPP', 'EMAIL', 'VISIT', 'DEMO', 'OTHER']),
    notes: z.string().optional(),
  }).optional(),
});
