import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

interface MetricCardProps {
  label: string;
  value: string | number;
  context?: string;
  icon?: LucideIcon;
  iconElement?: ReactNode;
  tone?: 'default' | 'positive' | 'warning' | 'danger';
}

const toneClass = {
  default: 'text-primary-700 bg-primary-50',
  positive: 'text-emerald-700 bg-emerald-50',
  warning: 'text-amber-700 bg-amber-50',
  danger: 'text-red-700 bg-red-50',
};

export const MetricCard = ({ label, value, context, icon: Icon, iconElement, tone = 'default' }: MetricCardProps) => (
  <article className="metric-card">
    <div className="flex items-start justify-between gap-3">
      <p className="metric-label">{label}</p>
      {iconElement ?? (Icon && <span className={`rounded-lg p-2 ${toneClass[tone]}`}><Icon aria-hidden="true" className="h-4 w-4" /></span>)}
    </div>
    <p className="metric-value">{value}</p>
    {context && <p className="metric-context">{context}</p>}
  </article>
);

export const MetricGrid = ({ children }: { children: ReactNode }) => (
  <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{children}</section>
);
