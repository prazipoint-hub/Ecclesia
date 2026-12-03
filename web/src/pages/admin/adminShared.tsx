import type { ReactNode } from 'react';
import { PageHeader } from '@/components/common/PageHeader';

export const AdminHeader = ({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) => (
  <PageHeader title={title} description={subtitle} eyebrow="Ecclesia workspace" actions={action} />
);

export const NoAccess = ({ permission }: { permission: string }) => (
  <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-900">
    You need the <code>{permission}</code> permission to use this page.
  </p>
);
