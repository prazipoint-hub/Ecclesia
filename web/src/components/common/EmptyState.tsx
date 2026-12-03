import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
}

export const EmptyState = ({ icon: Icon, title, description, action }: EmptyStateProps) => (
  <div className="flex min-h-56 flex-col items-center justify-center rounded-card border border-dashed border-gray-300 bg-white px-6 py-10 text-center">
    <Icon className="h-8 w-8 text-primary-600" aria-hidden="true" />
    <h3 className="mt-4 text-base font-semibold text-gray-900">{title}</h3>
    <p className="mt-2 max-w-sm text-sm leading-relaxed text-gray-600">{description}</p>
    {action && <div className="mt-6">{action}</div>}
  </div>
);
