import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

export const Breadcrumbs = ({ items }: { items: BreadcrumbItem[] }) => (
  <nav aria-label="Breadcrumb">
    <ol className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs text-gray-500">
      {items.map((item, index) => (
        <li key={`${item.label}-${index}`} className="flex min-w-0 items-center gap-1.5">
          {index > 0 && <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-gray-400" />}
          {item.to ? (
            <Link to={item.to} className="truncate font-medium hover:text-primary-700">
              {item.label}
            </Link>
          ) : (
            <span aria-current="page" className="truncate text-gray-600">{item.label}</span>
          )}
        </li>
      ))}
    </ol>
  </nav>
);

interface PageHeaderProps {
  title: string;
  description?: string;
  eyebrow?: string;
  breadcrumbs?: BreadcrumbItem[];
  actions?: ReactNode;
  children?: ReactNode;
}

export const PageHeader = ({ title, description, eyebrow, breadcrumbs, actions, children }: PageHeaderProps) => (
  <header className="flex flex-col gap-4 border-b border-gray-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
    <div className="min-w-0">
      {breadcrumbs?.length ? <Breadcrumbs items={breadcrumbs} /> : eyebrow ? <p className="page-eyebrow">{eyebrow}</p> : null}
      <h1 className="mt-2 break-words text-gray-950">{title}</h1>
      {description && <p className="page-description">{description}</p>}
      {children}
    </div>
    {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
  </header>
);

export const SectionHeading = ({ title, description, action }: { title: string; description?: string; action?: ReactNode }) => (
  <div className="flex flex-wrap items-start justify-between gap-3">
    <div>
      <h2 className="text-base font-semibold text-gray-900">{title}</h2>
      {description && <p className="mt-1 text-sm leading-6 text-gray-600">{description}</p>}
    </div>
    {action}
  </div>
);
