import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { Printer, RefreshCw } from 'lucide-react';
import { MainLayout } from '@/components/Layout/MainLayout';
import { PageHeader } from '@/components/common/PageHeader';
import { DetailItem, DetailList } from '@/components/common/DetailList';
import { ErrorBlock, LoadingBlock, secondaryBtn } from '@/pages/account/shared';
import { apiClient } from '@/utils/api';

type ReceiptView = {
  id: string; receiptNumber: string; amount: number | string; currency: string; incomeType: string;
  paymentMethod: string; reference?: string | null; issuedAt?: string; recordedAt?: string;
  payerName?: string | null; cashierName?: string | null; scopeName?: string; scopeType?: string;
  churchName?: string; sessionNumber?: string | null; status?: string;
};

const endpoint = (kind: string, scopeId: string, receiptId: string) => {
  if (kind === 'church') return `/api/v2/churches/${scopeId}/receipts/${receiptId}/print`;
  if (kind === 'circuit') return `/api/v2/circuits/${scopeId}/receipts/${receiptId}/print`;
  if (kind === 'section') return `/api/v2/sections/${scopeId}/finance/receipts/${receiptId}/print`;
  if (kind === 'organization') return `/api/v2/organizations/${scopeId}/finance/receipts/${receiptId}/print`;
  return '';
};

export const ReceiptDetailPage = () => {
  const { kind = '', scopeId = '', receiptId = '' } = useParams();
  const url = endpoint(kind, scopeId, receiptId);
  const [message, setMessage] = useState<string | null>(null);
  const receipt = useQuery({ queryKey: ['receipt', kind, scopeId, receiptId], enabled: Boolean(url), queryFn: async () => (await apiClient.get<ReceiptView>(url)).data });
  const r = receipt.data;
  const issuedAt = r?.issuedAt ?? r?.recordedAt;
  const reprint = async () => {
    await receipt.refetch();
    setMessage('Original receipt reloaded. No receipt, journal, or session total was created.');
  };

  return <MainLayout><main className="app-page print:p-0">
    <div className="print:hidden"><PageHeader title="Receipt" description="Immutable payment record and print copy." actions={<div className="flex gap-2"><button type="button" className={secondaryBtn} onClick={() => void reprint()}><RefreshCw className="h-4 w-4" />Reprint</button><button type="button" className={secondaryBtn} onClick={() => window.print()}><Printer className="h-4 w-4" />Print Receipt</button></div>} /></div>
    {message && <p role="status" className="print:hidden rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
    {receipt.isLoading ? <LoadingBlock label="Loading receipt…" /> : receipt.error || !r ? <ErrorBlock error={receipt.error ?? new Error('Receipt not found')} onRetry={() => void receipt.refetch()} /> : (
      <article className="mx-auto max-w-2xl rounded-card border border-gray-300 bg-white p-7 shadow-card print:max-w-none print:border-0 print:p-0 print:shadow-none">
        <header className="border-b border-gray-200 pb-5 text-center">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-700">{r.churchName ?? 'Ecclesia UMC'}</p>
          <h1 className="mt-2 text-2xl font-semibold text-gray-950">Official Receipt</h1>
          <p className="mt-2 font-mono text-sm text-gray-600">{r.receiptNumber}</p>
        </header>
        <div className="py-6"><DetailList>
          <DetailItem label="Date and time">{issuedAt ? new Date(issuedAt).toLocaleString() : '—'}</DetailItem>
          <DetailItem label="Payer / member">{r.payerName || 'Anonymous / walk-in'}</DetailItem>
          <DetailItem label="Category">{r.incomeType.replace(/_/g, ' ')}</DetailItem>
          <DetailItem label="Amount"><strong>{r.currency} {Number(r.amount).toFixed(2)}</strong></DetailItem>
          <DetailItem label="Payment method">{r.paymentMethod.replace(/_/g, ' ')}</DetailItem>
          <DetailItem label="Reference">{r.reference || '—'}</DetailItem>
          <DetailItem label="Cashier">{r.cashierName || 'System user'}</DetailItem>
          <DetailItem label="Scope">{r.scopeName ?? scopeId} ({r.scopeType ?? kind.toUpperCase()})</DetailItem>
          <DetailItem label="Session number">{r.sessionNumber || 'Not attached to a cash session'}</DetailItem>
          <DetailItem label="Status">{r.status ?? 'ISSUED'}</DetailItem>
        </DetailList></div>
        <footer className="border-t border-gray-200 pt-5 text-center text-xs text-gray-500">Reprints reproduce this original record and do not post another financial transaction.</footer>
      </article>
    )}
    <Link className="print:hidden text-sm font-semibold text-primary-700 hover:underline" to={kind === 'church' ? '/finance' : kind === 'organization' ? `/organizations/${scopeId}/finance` : `/${kind}s/${scopeId}/finance`}>Back to finance</Link>
  </main></MainLayout>;
};
