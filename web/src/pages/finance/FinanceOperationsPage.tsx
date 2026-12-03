import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { AlertTriangle, Banknote, CheckCircle2, Landmark, WalletCards } from 'lucide-react';
import { MainLayout } from '@/components/Layout/MainLayout';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyBlock, ErrorBlock, LoadingBlock, card } from '@/pages/account/shared';
import { apiClient } from '@/utils/api';
import type { Deposit, TreasurerOverview } from '@/types/treasury';
import { FinanceNav } from './financeShared';

export const FinanceOperationsPage = () => {
  const query = useQuery({ queryKey: ['finance-operations'], queryFn: async () => {
    const [overview, sessions, deposits, reconciliations] = await Promise.all([
      apiClient.get<TreasurerOverview>('/api/v2/accounting/treasurer/overview'),
      apiClient.get<Array<{ id: string; status: string; sessionDate: string; submissionNo: number }>>('/api/v2/accounting/cash-sessions'),
      apiClient.get<{ deposits: Deposit[] }>('/api/v2/accounting/deposits'),
      apiClient.get<{ reconciliations: Array<{ id: string; status: string; periodEnd: string }> }>('/api/v2/accounting/reconciliations'),
    ]);
    return { overview: overview.data, sessions: sessions.data, deposits: deposits.data.deposits, reconciliations: reconciliations.data.reconciliations };
  } });
  const d = query.data; const money = (value: Record<string, string>) => Object.entries(value).map(([currency, amount]) => `${currency} ${amount}`).join(' · ') || '—';
  const exceptions = d ? [
    ...d.sessions.filter((item) => item.status === 'REJECTED').map((item) => ({ key: item.id, text: `Rejected session ${item.submissionNo} awaits correction`, to: '/finance/cash-sessions' })),
    ...d.overview.sessionsOutstanding.map((item) => ({ key: item.id, text: `Approved cash from ${new Date(item.sessionDate).toLocaleDateString()} is not fully deposited (${money(item.outstanding)})`, to: '/finance/deposits' })),
    ...d.deposits.filter((item) => item.status === 'REJECTED').map((item) => ({ key: item.id, text: `Rejected deposit ${item.bankReference} needs correction`, to: '/finance/deposits' })),
    ...d.reconciliations.filter((item) => item.status !== 'COMPLETED').map((item) => ({ key: item.id, text: `Bank reconciliation through ${new Date(item.periodEnd).toLocaleDateString()} is incomplete`, to: '/finance/reconciliation' })),
  ] : [];
  return <MainLayout><div className="app-page"><PageHeader title="Finance Operations" description="Cash custody, banking, reconciliation and month-end work in one control centre." eyebrow="Finance control centre" /><FinanceNav />
    {query.isLoading ? <LoadingBlock /> : query.error ? <ErrorBlock error={query.error} onRetry={() => void query.refetch()} /> : d && <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><Link to="/finance/cash-review" className={card}><WalletCards className="h-5 w-5 text-primary-700" /><p className="mt-3 text-sm text-gray-500">Sessions awaiting review</p><p className="text-2xl font-semibold">{d.overview.pendingSessions}</p></Link><Link to="/finance/deposits" className={card}><Banknote className="h-5 w-5 text-primary-700" /><p className="mt-3 text-sm text-gray-500">Approved cash in hand</p><p className="mt-1 text-lg font-semibold">{money(d.overview.undepositedCash)}</p></Link><Link to="/finance/deposits" className={card}><Landmark className="h-5 w-5 text-primary-700" /><p className="mt-3 text-sm text-gray-500">Deposits awaiting verification</p><p className="mt-1 text-lg font-semibold">{money(d.overview.depositsAwaitingVerification)}</p></Link><div className={card}><AlertTriangle className="h-5 w-5 text-amber-600" /><p className="mt-3 text-sm text-gray-500">Detected exceptions</p><p className="text-2xl font-semibold">{exceptions.length}</p></div></div>
      <section className={card}><h2 className="text-lg font-semibold">Finance exceptions</h2><p className="mt-1 text-sm text-gray-500">Only conditions detectable from current records are shown.</p>{!exceptions.length ? <div className="mt-4"><EmptyBlock message="No finance exceptions detected." /></div> : <ul className="mt-4 divide-y divide-gray-100">{exceptions.map((item) => <li key={`${item.key}-${item.text}`} className="flex items-center justify-between gap-4 py-3 text-sm"><span className="text-gray-800">{item.text}</span><Link className="font-semibold text-primary-700" to={item.to}>Resolve</Link></li>)}</ul>}</section>
      <section className={card}><h2 className="text-lg font-semibold">Month-end checklist</h2><div className="mt-4 grid gap-3 md:grid-cols-2">{[
        ['All submitted sessions reviewed', d.overview.pendingSessions === 0, '/finance/cash-review'], ['Approved cash deposited', d.overview.sessionsOutstanding.length === 0, '/finance/deposits'], ['Deposits independently verified', d.deposits.every((item) => item.status !== 'PENDING'), '/finance/deposits'], ['Bank reconciliation completed', d.reconciliations.some((item) => item.status === 'COMPLETED'), '/finance/reconciliation'], ['Rejected sessions corrected', d.sessions.every((item) => item.status !== 'REJECTED'), '/finance/cash-sessions'], ['Finance reports ready', true, '/finance/reports'],
      ].map(([label, complete, to]) => <Link key={String(label)} to={String(to)} className="flex items-center gap-3 rounded-xl border border-gray-200 p-4 hover:border-primary-300"><CheckCircle2 className={`h-5 w-5 ${complete ? 'text-green-600' : 'text-gray-300'}`} /><span className="text-sm font-medium text-gray-800">{String(label)}</span></Link>)}</div></section>
    </>}
  </div></MainLayout>;
};
