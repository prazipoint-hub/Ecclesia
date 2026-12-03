import type { ReactNode } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, Inbox, Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader as StandardPageHeader } from '@/components/common/PageHeader';
import { getApiErrorMessage } from '@/utils/apiError';

export const card = 'rounded-card border border-gray-300 bg-white p-5 shadow-card sm:p-6';
export const primaryBtn =
  'inline-flex h-[42px] items-center justify-center gap-2 rounded-[10px] border border-primary-700 bg-primary-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:-translate-y-px hover:border-primary-800 hover:bg-primary-800 disabled:cursor-not-allowed disabled:opacity-60 disabled:transform-none';
export const secondaryBtn =
  'inline-flex h-[42px] items-center justify-center gap-2 rounded-[10px] border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-primary-700 shadow-sm hover:-translate-y-px hover:border-primary-300 hover:bg-primary-50 disabled:cursor-not-allowed disabled:opacity-60 disabled:transform-none';

export const formatMoney = (amount: number, currency: string): string => {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 2 }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
};

export const formatDate = (iso: string | null | undefined): string => {
  if (!iso) return '—';
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
};

export const titleCase = (value: string | null | undefined): string =>
  value ? value.toLowerCase().replace(/_/g, ' ').replace(/^\w/, (char) => char.toUpperCase()) : '—';

export const PageHeader = ({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) => (
  <StandardPageHeader title={title} description={subtitle} eyebrow="My Account" actions={action}>
    <Link to="/my-account" className="sr-only">Back to My Account</Link>
  </StandardPageHeader>
);

export const LoadingBlock = ({ label = 'Loading…' }: { label?: string }) => (
  <div role="status" className="flex min-h-32 items-center justify-center gap-3 rounded-card border border-gray-300 bg-white py-8 text-sm font-medium text-gray-500 shadow-card">
    <Loader2 className="h-5 w-5 animate-spin text-primary-600" /> {label}
  </div>
);

export const ErrorBlock = ({ error, onRetry }: { error: unknown; onRetry?: () => void }) => (
  <div role="alert" className="flex items-start gap-3 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-800 shadow-sm">
    <span className="rounded-lg bg-red-100 p-2"><AlertTriangle className="h-4 w-4 shrink-0" /></span>
    <div className="flex-1">
      <p>{getApiErrorMessage(error)}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="mt-2 font-medium underline">
          Try again
        </button>
      )}
    </div>
  </div>
);

export const EmptyBlock = ({ message }: { message: string }) => (
  <div className="flex min-h-36 flex-col items-center justify-center rounded-card border border-dashed border-gray-300 bg-white p-6 text-center">
    <Inbox className="mb-3 h-7 w-7 text-primary-600" />
    <p className="max-w-md text-sm leading-relaxed text-gray-500">{message}</p>
  </div>
);

export const Pagination = ({
  page,
  pageSize,
  total,
  onPage,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
}) => {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pagination" className="mt-4 flex items-center justify-between rounded-md border border-gray-200/80 bg-white p-2 text-sm text-gray-600 shadow-sm">
      <button type="button" className={secondaryBtn} disabled={page <= 1} onClick={() => onPage(page - 1)}>
        <ChevronLeft className="h-4 w-4" /> Previous
      </button>
      <span>
        Page {page} of {pages}
      </span>
      <button type="button" className={secondaryBtn} disabled={page >= pages} onClick={() => onPage(page + 1)}>
        Next <ChevronRight className="h-4 w-4" />
      </button>
    </nav>
  );
};
