import type { ReactNode } from 'react';

export const DataTable = ({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) => (
  <div className={`data-table-shell ${className}`}>
    <div className="data-table-scroll">
      <table aria-label={label} className="min-w-full text-sm">{children}</table>
    </div>
  </div>
);

export const DataTableHead = ({ children, align = 'left' }: { children?: ReactNode; align?: 'left' | 'right' | 'center' }) => (
  <th scope="col" className={`whitespace-nowrap px-5 py-3.5 ${align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left'}`}>{children}</th>
);

export const DataTableCell = ({ children, numeric = false, className = '' }: { children?: ReactNode; numeric?: boolean; className?: string }) => (
  <td className={`px-5 py-3.5 align-middle text-gray-700 ${numeric ? 'text-right tabular-nums' : ''} ${className}`}>{children}</td>
);

export const FilterBar = ({ children, actions }: { children: ReactNode; actions?: ReactNode }) => (
  <div className="filter-bar">
    <div className="flex min-w-0 flex-1 flex-wrap items-end gap-2">{children}</div>
    {actions && <div className="ml-auto flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);
