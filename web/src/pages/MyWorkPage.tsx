import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock3, Inbox, RefreshCw } from 'lucide-react';
import { MainLayout } from '@/components/Layout/MainLayout';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyBlock, ErrorBlock, LoadingBlock, card, secondaryBtn } from '@/pages/account/shared';
import { apiClient } from '@/utils/api';
import { useAuthStore } from '@/stores/authStore';

type WorkItem = { id: string; module: string; subject: string; action: string; status: string; createdAt?: string; dueAt?: string; waitingFor: string; href: string };
type FollowUp = { id: string; reason: string; dueDate: string; effectiveStatus: string; member?: { firstName: string; lastName: string } };
type CashItem = { id: string; cashier: string; cashierName?: string; submittedAt: string | null; submissionNo: number };
type Expenditure = { id: string; purpose: string; requestedAt: string; status: string; requester: string };
type ProfileChange = { id: string; field: string; createdAt: string; member?: { firstName?: string; lastName?: string }; status: string };

const settled = <T,>(result: PromiseSettledResult<T>, fallback: T): T => result.status === 'fulfilled' ? result.value : fallback;
const name = (value?: { firstName?: string; lastName?: string }) => [value?.firstName, value?.lastName].filter(Boolean).join(' ') || 'Member';

export const MyWorkPage = () => {
  const [filter, setFilter] = useState('All');
  const permissions = useAuthStore((state) => state.user?.organizationContexts.find((context) => context.roleId === state.currentContextId)?.permissions ?? state.user?.permissions ?? []);
  const churchId = useAuthStore((state) => state.user?.churchId);
  const has = (permission: string) => permissions.includes(permission);
  const query = useQuery({
    queryKey: ['my-work', churchId, permissions],
    queryFn: async (): Promise<WorkItem[]> => {
      const requests: Array<Promise<unknown>> = [];
      const keys: string[] = [];
      if (has('pastoral:followup:view')) { keys.push('overdue', 'upcoming'); requests.push(apiClient.get('/api/v2/pastoral/followups', { params: { status: 'OVERDUE', take: 100 } }), apiClient.get('/api/v2/pastoral/followups', { params: { status: 'PENDING', take: 100 } })); }
      if (has('finance:cash_session:review')) { keys.push('cash'); requests.push(apiClient.get('/api/v2/accounting/cash-sessions/review-queue')); }
      if (has('finance:expenditure:approve') && churchId) { keys.push('expenditure'); requests.push(apiClient.get(`/api/v2/churches/${churchId}/expenditures`, { params: { status: 'SUBMITTED' } })); }
      if (has('member:update')) { keys.push('profile'); requests.push(apiClient.get('/api/v2/profile-admin/changes')); }
      if (has('finance:deposit:verify')) { keys.push('deposits'); requests.push(apiClient.get('/api/v2/accounting/deposits', { params: { status: 'PENDING' } })); }
      if (has('leadership:appointment:approve')) { keys.push('leadership'); requests.push(apiClient.get('/api/v2/leadership-register/appointments', { params: { status: 'PENDING', pageSize: 100 } })); }
      const results = await Promise.allSettled(requests);
      const byKey = new Map(keys.map((key, index) => [key, settled(results[index], { data: {} } as never) as { data?: Record<string, unknown> }]));
      const out: WorkItem[] = [];
      const addFollowUps = (key: string) => ((byKey.get(key)?.data?.items ?? []) as FollowUp[]).forEach((item) => out.push({ id: item.id, module: 'Pastoral', subject: `${name(item.member)} · ${item.reason}`, action: item.effectiveStatus === 'OVERDUE' ? 'Complete overdue follow-up' : 'Complete scheduled follow-up', status: item.effectiveStatus, dueAt: item.dueDate, waitingFor: 'Your pastoral action', href: '/pastoral/followups' }));
      addFollowUps('overdue'); addFollowUps('upcoming');
      (((byKey.get('cash')?.data?.sessions ?? []) as CashItem[])).forEach((item) => out.push({ id: item.id, module: 'Finance', subject: `${item.cashierName ?? 'Cashier'} · Session ${item.submissionNo}`, action: 'Review cash handover', status: 'SUBMITTED', createdAt: item.submittedAt ?? undefined, waitingFor: 'Treasurer / reviewer', href: '/finance/cash-review' }));
      (((byKey.get('expenditure')?.data?.expenditures ?? []) as Expenditure[])).forEach((item) => out.push({ id: item.id, module: 'Approvals', subject: item.purpose, action: 'Approve or reject expenditure', status: item.status, createdAt: item.requestedAt, waitingFor: 'Finance approver', href: '/finance/expenditures' }));
      (((byKey.get('profile')?.data?.requests ?? []) as ProfileChange[])).filter((item) => item.status === 'PENDING').forEach((item) => out.push({ id: item.id, module: 'Membership', subject: `${name(item.member)} · ${item.field}`, action: 'Review profile correction', status: item.status, createdAt: item.createdAt, waitingFor: 'Membership administrator', href: '/admin/profile-review' }));
      (((byKey.get('deposits')?.data?.deposits ?? []) as Array<{ id: string; bankReference: string; depositDate: string }>)).forEach((item) => out.push({ id: item.id, module: 'Finance', subject: `Deposit ${item.bankReference}`, action: 'Verify deposit', status: 'PENDING', createdAt: item.depositDate, waitingFor: 'Independent verifier', href: '/finance/deposits' }));
      (((byKey.get('leadership')?.data?.appointments ?? []) as Array<{ id: string; member: { name: string }; position: { name: string }; termStart: string }>)).forEach((item) => out.push({ id: item.id, module: 'Leadership', subject: `${item.member.name} · ${item.position.name}`, action: 'Approve appointment', status: 'PENDING', createdAt: item.termStart, waitingFor: 'Leadership approver', href: '/leadership/register' }));
      return out.sort((a, b) => Number(a.status !== 'OVERDUE') - Number(b.status !== 'OVERDUE') || String(a.dueAt ?? a.createdAt).localeCompare(String(b.dueAt ?? b.createdAt)));
    },
  });
  const modules = ['All', 'Approvals', 'Finance', 'Pastoral', 'Membership', 'Leadership'];
  const items = useMemo(() => (query.data ?? []).filter((item) => filter === 'All' || item.module === filter), [query.data, filter]);
  const overdue = query.data?.filter((item) => item.status === 'OVERDUE').length ?? 0;
  return <MainLayout><div className="app-page">
    <PageHeader title="My Work" description="One queue for the approvals, follow-ups, reviews and corrections that need your active workspace." eyebrow="Tasks & approvals" actions={<button className={secondaryBtn} onClick={() => void query.refetch()}><RefreshCw className="h-4 w-4" />Refresh</button>} />
    <div className="grid gap-4 sm:grid-cols-3"><div className={card}><Inbox className="h-5 w-5 text-primary-700" /><p className="mt-3 text-sm text-gray-500">My action</p><p className="text-2xl font-semibold">{query.data?.length ?? 0}</p></div><div className={card}><Clock3 className="h-5 w-5 text-red-600" /><p className="mt-3 text-sm text-gray-500">Overdue</p><p className="text-2xl font-semibold">{overdue}</p></div><div className={card}><CheckCircle2 className="h-5 w-5 text-green-600" /><p className="mt-3 text-sm text-gray-500">Queue status</p><p className="mt-1 font-semibold">Live from workflows</p></div></div>
    <div className="flex gap-2 overflow-x-auto">{modules.map((module) => <button key={module} className={`rounded-full px-3 py-1.5 text-sm font-medium ${filter === module ? 'bg-primary-700 text-white' : 'bg-white text-gray-600 ring-1 ring-gray-200'}`} onClick={() => setFilter(module)}>{module}{module !== 'All' && query.data ? ` (${query.data.filter((item) => item.module === module).length})` : ''}</button>)}</div>
    {query.isLoading ? <LoadingBlock /> : query.error ? <ErrorBlock error={query.error} onRetry={() => void query.refetch()} /> : !items.length ? <EmptyBlock message="Nothing needs your action in this workspace." /> : <section className="data-table-shell overflow-x-auto"><table className="min-w-full"><thead><tr>{['Required action', 'Module', 'Subject', 'Status', 'Due / created', 'Waiting for', ''].map((heading) => <th key={heading} className="px-4 py-3 text-left text-xs uppercase tracking-wide text-gray-500">{heading}</th>)}</tr></thead><tbody className="divide-y divide-gray-100">{items.map((item) => <tr key={`${item.module}-${item.id}`} className="hover:bg-primary-50/30"><td className="px-4 py-4 font-medium text-gray-900">{item.action}</td><td className="px-4 py-4 text-sm text-gray-600">{item.module}</td><td className="px-4 py-4 text-sm text-gray-700">{item.subject}</td><td className="px-4 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${item.status === 'OVERDUE' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800'}`}>{item.status.replace(/_/g, ' ')}</span></td><td className="px-4 py-4 text-sm text-gray-600">{item.dueAt || item.createdAt ? new Date(item.dueAt ?? item.createdAt!).toLocaleDateString() : '—'}</td><td className="px-4 py-4 text-sm text-gray-600">{item.waitingFor}</td><td className="px-4 py-4"><Link className="font-semibold text-primary-700 hover:underline" to={item.href}>Open</Link></td></tr>)}</tbody></table></section>}
  </div></MainLayout>;
};
