import type { ReactNode } from 'react';

export interface TabItem<T extends string> {
  value: T;
  label: string;
  count?: number;
}

export const Tabs = <T extends string>({ items, value, onChange, label }: { items: TabItem<T>[]; value: T; onChange: (value: T) => void; label: string }) => (
  <div className="tab-list" role="tablist" aria-label={label}>
    {items.map((item) => (
      <button
        key={item.value}
        type="button"
        role="tab"
        aria-selected={item.value === value}
        className="tab-trigger"
        onClick={() => onChange(item.value)}
      >
        {item.label}
        {item.count !== undefined && <span className="ml-1.5 rounded-full bg-gray-100 px-1.5 py-0.5 text-[10px] text-gray-600">{item.count}</span>}
      </button>
    ))}
  </div>
);

export const TabPanel = ({ children, labelledBy }: { children: ReactNode; labelledBy?: string }) => (
  <div role="tabpanel" aria-labelledby={labelledBy}>{children}</div>
);
