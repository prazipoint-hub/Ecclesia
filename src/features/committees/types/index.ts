import { z } from 'zod';

export const CreateCommitteeSchema = z.object({
  name: z.string().trim().min(3).max(120),
  description: z.string().trim().max(2000).optional(),
});
export const UpdateCommitteeSchema = CreateCommitteeSchema.partial();
export type CreateCommitteeDTO = z.infer<typeof CreateCommitteeSchema>;
export type UpdateCommitteeDTO = z.infer<typeof UpdateCommitteeSchema>;

export const CreateCommitteeExpenditureSchema = z.object({
  amount: z.number().positive().refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, 'Amount can have at most two decimal places'),
  currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, 'use a 3-letter currency code').default('USD'),
  purpose: z.string().trim().min(1).max(500),
  category: z.string().trim().min(1).max(120),
  attachments: z.array(z.string().trim().min(1).max(1000)).max(20).default([]),
});
