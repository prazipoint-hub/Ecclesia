import { z } from 'zod';

/**
 * Organizations & Fellowships Types
 *
 * CRITICAL PRINCIPLE:
 * One member record → Multiple organizational memberships
 * Organizations are workspaces within Ecclesia, not separate systems
 */

export const OrganizationTypeEnum = z.enum(['MUMC', 'RRW', 'UMYF', 'MGSS', 'JSS', 'CHILDREN_MINISTRIES']);

export const CreateOrganizationSchema = z.object({
  churchId: z.string().min(1).max(64),
  organizationType: OrganizationTypeEnum,
  name: z.string().min(1),
  shortName: z.string().min(1).max(20),
  description: z.string().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).default('ACTIVE'),
});

export const CreateOrganizationMembershipSchema = z.object({
  organizationId: z.string().min(1).max(64),
  memberId: z.string().min(1).max(64),
  membershipStatus: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED', 'LEFT']).default('ACTIVE'),
  notes: z.string().optional(),
});

export const AssignOrganizationRoleSchema = z.object({
  organizationId: z.string().min(1).max(64),
  memberId: z.string().min(1).max(64),
  position: z.string().min(1), // e.g., "President", "Treasurer", "Secretary"
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
});

export const CreateOrganizationExpenditureSchema = z.object({
  amount: z.number().positive().refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, 'Amount can have at most two decimal places'),
  currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, 'use a 3-letter currency code').default('USD'),
  purpose: z.string().trim().min(1).max(500),
  category: z.string().trim().min(1).max(120),
  attachments: z.array(z.string().trim().min(1).max(1000)).max(20).default([]),
});

export const CreateOrganizationReceiptSchema = z.object({
  memberId: z.string().trim().min(1).max(64).optional(),
  fundId: z.string().trim().min(1).max(64).optional(),
  costCentreId: z.string().trim().min(1).max(64).optional(),
  committeeId: z.string().trim().min(1).max(64).optional(),
  incomeType: z.string().trim().min(1).max(80),
  amount: z.number().positive().refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, 'Amount can have at most two decimal places'),
  currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, 'use a 3-letter currency code'),
  paymentMethod: z.enum(['CASH', 'BANK_TRANSFER', 'MOBILE_MONEY', 'CHEQUE', 'ONLINE', 'OTHER']),
  reference: z.string().trim().max(100).optional(),
}).strict();

export const OrganizationResponseSchema = z.object({
  id: z.string().min(1).max(64),
  churchId: z.string().min(1).max(64),
  organizationType: OrganizationTypeEnum,
  name: z.string(),
  shortName: z.string(),
  description: z.string().nullable(),
  status: z.enum(['ACTIVE', 'INACTIVE']),
  memberCount: z.number().optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const OrganizationMembershipResponseSchema = z.object({
  id: z.string().min(1).max(64),
  organizationId: z.string().min(1).max(64),
  memberId: z.string().min(1).max(64),
  membershipStatus: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED', 'LEFT']),
  joinedAt: z.string().datetime(),
  endedAt: z.string().datetime().nullable(),
  notes: z.string().nullable(),
});

export const OrganizationRoleAssignmentResponseSchema = z.object({
  id: z.string().min(1).max(64),
  organizationId: z.string().min(1).max(64),
  memberId: z.string().min(1).max(64),
  position: z.string(),
  startDate: z.string().datetime(),
  endDate: z.string().datetime().nullable(),
  status: z.enum(['ACTIVE', 'INACTIVE']),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type CreateOrganizationInput = z.infer<typeof CreateOrganizationSchema>;
export type CreateOrganizationMembershipInput = z.infer<typeof CreateOrganizationMembershipSchema>;
export type AssignOrganizationRoleInput = z.infer<typeof AssignOrganizationRoleSchema>;
export type CreateOrganizationReceiptInput = z.infer<typeof CreateOrganizationReceiptSchema>;
export type OrganizationResponse = z.infer<typeof OrganizationResponseSchema>;
export type OrganizationMembershipResponse = z.infer<typeof OrganizationMembershipResponseSchema>;
export type OrganizationRoleAssignmentResponse = z.infer<typeof OrganizationRoleAssignmentResponseSchema>;
