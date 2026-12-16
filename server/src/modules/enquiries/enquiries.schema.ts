import { z } from 'zod';

export const createEnquirySchema = z.object({
  name: z.string().min(2),
  phone: z.string().min(10).max(15),
  whatsapp: z.string().optional(),
  email: z.string().email().optional().or(z.literal('')),
  city: z.string().optional(),
  qualification: z.string().optional(),
  currentStatus: z.enum(['STUDENT', 'WORKING', 'JOB_SEEKER']).optional(),
  coursesInterested: z.array(z.string()).default([]),
  preferredMode: z.enum(['ONLINE', 'OFFLINE', 'HYBRID']).optional(),
  preferredTiming: z.string().optional(),
  source: z.enum(['WALK_IN', 'WEBSITE', 'INSTAGRAM', 'FACEBOOK', 'GOOGLE', 'REFERRAL', 'COLLEGE_VISIT', 'OTHER']).default('WALK_IN'),
  referredBy: z.string().optional(),
  budget: z.number().optional(),
  notes: z.string().optional(),
  assignedCounselorId: z.string().optional(),
  leadScore: z.enum(['HOT', 'WARM', 'COLD']).optional(),
});

export const updateEnquirySchema = createEnquirySchema.partial();

export const updateStatusSchema = z.object({
  leadStatus: z.enum(['NEW', 'CONTACTED', 'INTERESTED', 'DEMO_SCHEDULED', 'DEMO_ATTENDED', 'NEGOTIATION', 'ENROLLED', 'LOST', 'ON_HOLD']),
  lostReason: z.string().optional(),
  notes: z.string().optional(),
});
