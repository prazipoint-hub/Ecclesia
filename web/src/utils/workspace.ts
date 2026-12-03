import type { UserOrganizationContext } from '@/types/auth';

export const workspaceLanding = (context?: UserOrganizationContext | null): string => {
  if (!context) return '/my-account';
  const role = context.role.toLowerCase().replace(/_/g, ' ');
  if (role.includes('pastor')) return '/pastoral/dashboard';
  if (role.includes('treasurer') || role.includes('finance')) return '/finance/operations';
  if (role.includes('secretary')) return '/finance/cash-review';
  if (context.organizationLevel === 'ORGANIZATION') return `/organizations/${context.organizationId}`;
  if (context.organizationLevel === 'CHURCH') return '/circuit';
  if (context.organizationLevel === 'COMMITTEE') return '/circuit/committees';
  return `/${context.organizationLevel.toLowerCase()}`;
};
