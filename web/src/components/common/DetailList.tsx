import type { ReactNode } from 'react';

export const DetailList = ({ children, columns = 2 }: { children: ReactNode; columns?: 1 | 2 | 3 }) => (
  <dl className={`grid gap-x-8 gap-y-5 ${columns === 1 ? 'grid-cols-1' : columns === 3 ? 'sm:grid-cols-2 xl:grid-cols-3' : 'sm:grid-cols-2'}`}>
    {children}
  </dl>
);

export const DetailItem = ({ label, children, mono = false }: { label: string; children: ReactNode; mono?: boolean }) => (
  <div className="min-w-0">
    <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-gray-500">{label}</dt>
    <dd className={`mt-1.5 break-words text-sm font-medium text-gray-900 ${mono ? 'financial-id' : ''}`}>{children || '—'}</dd>
  </div>
);
