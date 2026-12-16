import { z } from 'zod';

export const createUserSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  phone: z.string().optional(),
  role: z.enum(['ADMIN', 'COUNSELOR', 'TRAINER', 'ACCOUNTS']),
  password: z.string().min(8),
});

export const updateUserSchema = z.object({
  name: z.string().min(2).optional(),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  role: z.enum(['ADMIN', 'COUNSELOR', 'TRAINER', 'ACCOUNTS']).optional(),
  isActive: z.boolean().optional(),
});
