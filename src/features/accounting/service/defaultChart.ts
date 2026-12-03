import type { AccountType } from '../types';

export const DEFAULT_CHART: { code: string; name: string; type: AccountType; parentCode?: string }[] = [
  { code: '10000', name: 'Assets', type: 'ASSET' },
  { code: '20000', name: 'Liabilities', type: 'LIABILITY' },
  { code: '30000', name: 'Fund Balances / Net Assets', type: 'EQUITY' },
  { code: '40000', name: 'Income', type: 'REVENUE' },
  { code: '50000', name: 'Programme / Direct Costs', type: 'EXPENSE' },
  { code: '60000', name: 'Operating Expenses', type: 'EXPENSE' },
  { code: '70000', name: 'Transfers', type: 'EQUITY' },
  { code: '80000', name: 'Control / Reconciliation Accounts', type: 'ASSET' },
  { code: '1000', name: 'Cash on Hand', type: 'ASSET', parentCode: '10000' },
  { code: '1100', name: 'Bank Accounts', type: 'ASSET', parentCode: '10000' },
  { code: '1200', name: 'Mobile Money & Online Clearing', type: 'ASSET', parentCode: '80000' },
  { code: '1300', name: 'Accounts Receivable', type: 'ASSET', parentCode: '10000' },
  { code: '2000', name: 'Accounts Payable', type: 'LIABILITY', parentCode: '20000' },
  { code: '3000', name: 'Net Assets (Fund Balance)', type: 'EQUITY', parentCode: '30000' },
  { code: '3100', name: 'Opening Balance Equity', type: 'EQUITY', parentCode: '30000' },
  { code: '4000', name: 'Tithes', type: 'REVENUE', parentCode: '40000' },
  { code: '4100', name: 'Offerings', type: 'REVENUE', parentCode: '40000' },
  { code: '4200', name: 'Donations', type: 'REVENUE', parentCode: '40000' },
  { code: '4300', name: 'Fundraising Income', type: 'REVENUE', parentCode: '40000' },
  { code: '4900', name: 'Other Income', type: 'REVENUE', parentCode: '40000' },
  { code: '5000', name: 'Administrative Expenses', type: 'EXPENSE', parentCode: '60000' },
  { code: '5100', name: 'Building & Maintenance', type: 'EXPENSE', parentCode: '60000' },
  { code: '5200', name: 'Salaries & Allowances', type: 'EXPENSE', parentCode: '60000' },
  { code: '5300', name: 'Missions & Outreach', type: 'EXPENSE', parentCode: '50000' },
  { code: '5400', name: 'Utilities', type: 'EXPENSE', parentCode: '60000' },
  { code: '5900', name: 'Other Expenses', type: 'EXPENSE', parentCode: '60000' },
];

/** Where a receipt's money lands, by how it was paid. */
export const assetAccountForPayment = (method: string): string => {
  switch (method) {
    case 'CASH': return '1000';
    case 'MOBILE_MONEY':
    case 'ONLINE': return '1200';
    default: return '1100'; // BANK_TRANSFER, CHEQUE, anything unknown
  }
};

export const revenueAccountForIncome = (incomeType: string): string =>
  ({ TITHE: '4000', OFFERING: '4100', DONATION: '4200', FUNDRAISING: '4300' } as Record<string, string>)[incomeType] ?? '4900';

export const expenseAccountForCategory = (category: string): string => {
  const c = category.toLowerCase();
  if (c.includes('admin')) return '5000';
  if (c.includes('build') || c.includes('maint')) return '5100';
  if (c.includes('salar') || c.includes('allowance') || c.includes('wage')) return '5200';
  if (c.includes('mission') || c.includes('outreach')) return '5300';
  if (c.includes('utilit')) return '5400';
  return '5900';
};
