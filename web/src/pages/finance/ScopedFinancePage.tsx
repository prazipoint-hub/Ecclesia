import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Receipt, RefreshCw, WalletCards } from 'lucide-react';
import { MainLayout } from '@/components/Layout/MainLayout';
import { FormField } from '@/components/forms/FormField';
import { FormSelect } from '@/components/forms/FormSelect';
import { apiClient } from '@/utils/api';
import { getApiErrorMessage } from '@/utils/apiError';
import { PageHeader, SectionHeading } from '@/components/common/PageHeader';
import { MetricCard } from '@/components/common/MetricCard';
import { primaryBtn, secondaryBtn } from '@/pages/account/shared';
import { useAuthStore } from '@/stores/authStore';
import { ApprovalTimeline, type ApprovalStep } from '@/components/common/ApprovalTimeline';

type UnitKind = 'circuit' | 'section' | 'organization';
type Receipt = { id: string; receiptNumber: string; amount: number; currency: string; incomeType: string; paymentMethod?: string; reference?: string | null; issuedAt?: string; recordedAt?: string };
type Workflow = { currentStage: number; status: string; steps: Array<{ stage: number; position: string; status: string; approverName?: string | null; decisionAt?: string | null; comments?: string | null }> };
type Expenditure = { id: string; purpose: string; amount: number; currency: string; status: string; requestedAt?: string; workflow?: Workflow | null; canDecideCurrentStage?: boolean };
type Dashboard = { summary?: Record<string, unknown>; recentReceipts?: Receipt[]; pendingExpenditures?: Expenditure[] };

const config = {
  circuit: { label: 'Circuit', resource: 'circuits', id: 'circuitId', receiptPermission: 'circuit_receipt:create', expenditurePermission: 'circuit_expenditure:create', approvalPermission: 'circuit_expenditure:approve', paymentPermission: 'circuit_payment:create' },
  section: { label: 'Section', resource: 'sections', id: 'sectionId', receiptPermission: 'section_receipt:create', expenditurePermission: 'section_expenditure:create', approvalPermission: 'section_expenditure:approve', paymentPermission: 'section_payment:create' },
  organization: { label: 'Organisation', resource: 'organizations', id: 'organizationId', receiptPermission: 'organization_finance:receipt:create', expenditurePermission: 'organization_finance:expenditure:create', approvalPermission: 'organization_finance:expenditure:approve', paymentPermission: '' },
} as const;

const money = (value: number, currency = 'USD') => new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 2 }).format(value);
const CURRENCIES = ['USD', 'ZWG', 'ZAR'];
const INCOME_TYPES = ['OFFERING', 'TITHE', 'DONATION', 'FUNDRAISING', 'OTHER'];

/**
 * The three finance APIs use different persistence, but share the same operator
 * flow: view an isolated balance, issue a receipt, and submit/approve spending.
 * Keeping this adapter in the web app deliberately does not flatten their server
 * scopes: every request remains addressed to its persisted resource id.
 */
export const ScopedFinancePage = ({ kind }: { kind: UnitKind }) => {
  const params = useParams();
  const c = config[kind];
  const id = params[c.id];
  const churchId = useAuthStore((state) => state.user?.churchId);
  const permissions = useAuthStore((state) => state.user?.permissions ?? []);
  const base = id ? `/api/v2/${c.resource}/${id}${kind === 'circuit' ? '' : '/finance'}` : '';
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [expenditures, setExpenditures] = useState<Expenditure[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [receipt, setReceipt] = useState({ memberId: '', amount: '', currency: 'USD', incomeType: 'OFFERING', paymentMethod: 'CASH', reference: '' });
  const [members, setMembers] = useState<Array<{ id: string; firstName: string; lastName: string; membershipNumber: string }>>([]);
  const [lastReceipt, setLastReceipt] = useState<Receipt | null>(null);
  const [expense, setExpense] = useState({ amount: '', currency: 'USD', purpose: '', category: '' });
  const [approvalNote, setApprovalNote] = useState('');

  const load = useCallback(async () => {
    if (!base) return;
    setLoading(true); setError(null);
    try {
      const dashboardUrl = kind === 'organization' ? `${base}/summary` : `${base}/dashboard`;
      const [dashboardResult, spendingResult] = await Promise.all([
        apiClient.get<Dashboard | Array<{ currency: string; income: number }>>(dashboardUrl),
        apiClient.get<{ expenditures: Expenditure[] }>(kind === 'organization' ? `${base}/expenditures` : `${base}/expenditures/pending`),
      ]);
      const summary = Array.isArray(dashboardResult.data) ? { summary: { byCurrency: dashboardResult.data } } : dashboardResult.data;
      setDashboard(summary);
      setExpenditures(spendingResult.data.expenditures ?? []);
    } catch (cause) { setError(getApiErrorMessage(cause, 'Finance data could not be loaded.')); }
    finally { setLoading(false); }
  }, [base, kind]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (!churchId) return;
    apiClient.get<{ members: Array<{ id: string; firstName: string; lastName: string; membershipNumber: string }> }>('/api/v2/members', { params: { churchId, take: 100 } })
      .then(({ data }) => setMembers(data.members ?? []))
      .catch(() => setMembers([]));
  }, [churchId]);

  const issueReceipt = async (event: FormEvent) => {
    event.preventDefault();
    if (!base) return;
    setMessage(null); setError(null);
    try {
      const { data } = await apiClient.post<Receipt>(`${base}/receipts`, { ...receipt, ...(receipt.memberId ? {} : { memberId: undefined }), amount: Number(receipt.amount) });
      setLastReceipt(data);
      setReceipt({ ...receipt, amount: '', reference: '' }); setMessage('Receipt issued and posted to the scoped ledger.'); void load();
    } catch (cause) { setError(getApiErrorMessage(cause)); }
  };
  const requestExpenditure = async (event: FormEvent) => {
    event.preventDefault();
    if (!base) return;
    setMessage(null); setError(null);
    try {
      const categoryKey = kind === 'organization' ? 'category' : 'expenseCategory';
      await apiClient.post(`${base}/expenditures`, { amount: Number(expense.amount), currency: expense.currency, purpose: expense.purpose, [categoryKey]: expense.category });
      setExpense({ ...expense, amount: '', purpose: '' }); setMessage('Expenditure request submitted to its scoped approval workflow.'); void load();
    } catch (cause) { setError(getApiErrorMessage(cause)); }
  };
  const decide = async (item: Expenditure, approved: boolean) => {
    if (!base) return;
    try {
      const note = approvalNote.trim() || undefined;
      await apiClient.post(`${base}/expenditures/${item.id}/approve`, kind === 'organization' ? { approved, comments: note } : { approved, approverNotes: note });
      setApprovalNote(''); setMessage(approved ? 'Approval recorded. The workflow will advance only when its next required role decides.' : 'Expenditure request rejected.'); void load();
    } catch (cause) { setError(getApiErrorMessage(cause)); }
  };
  const pay = async (item: Expenditure) => {
    if (!base) return;
    try { await apiClient.post(`${base}/expenditures/${item.id}/pay`, { paymentMethod: 'BANK_TRANSFER' }); setMessage('Payment recorded.'); void load(); }
    catch (cause) { setError(getApiErrorMessage(cause)); }
  };

  if (!id) return <MainLayout><div className="mx-auto max-w-3xl rounded-lg border border-amber-200 bg-amber-50 p-6 text-amber-900">Choose a persisted {c.label.toLowerCase()} before opening its finance workspace.</div></MainLayout>;
  const income = Array.isArray((dashboard?.summary as { byCurrency?: unknown[] } | undefined)?.byCurrency) ? (dashboard!.summary as { byCurrency: Array<{ currency: string; income: number }> }).byCurrency : [];
  const receipts = dashboard?.recentReceipts ?? [];
  const pending = dashboard?.pendingExpenditures ?? expenditures;

  return <MainLayout><main className="app-page">
    <PageHeader title="Scoped finance workspace" description={`Record income and manage expenditure without leaving this ${c.label.toLowerCase()} scope.`} eyebrow={`${c.label} finance`} actions={<button type="button" className={secondaryBtn} onClick={() => void load()} disabled={loading}><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Refresh</button>} />
    {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">{error}</p>}{message && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-800">{message}</p>}
    <section className="grid gap-4 md:grid-cols-3">{income.length ? income.map((row) => <MetricCard key={row.currency} label={`${row.currency} income`} value={money(Number(row.income), row.currency)} context="Scoped receipts" />) : <MetricCard label="Receipts" value={String(receipts.length)} context="Recorded in this workspace" /> }<MetricCard label="Pending expenditure" value={String(pending.length)} context="Awaiting workflow action" icon={WalletCards} /></section>

    <section id="receipts" className="grid scroll-mt-20 gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
      <form onSubmit={issueReceipt} className="rounded-card border border-gray-300 bg-white p-5 shadow-card sm:p-6">
        <SectionHeading title="Record payment" description="Create a scoped receipt and post the collection to the ledger." action={<Receipt className="h-5 w-5 text-primary-700" />} />
        <div className="mt-5 grid gap-4 sm:grid-cols-2"><FormSelect label="Member / payer (optional)" placeholder="Anonymous / walk-in" value={receipt.memberId} options={members.map((member) => ({ value: member.id, label: `${member.firstName} ${member.lastName} · ${member.membershipNumber}` }))} onChange={(e) => setReceipt({ ...receipt, memberId: e.target.value })} /><FormField required label="Amount" type="number" min="0.01" step="0.01" inputMode="decimal" value={receipt.amount} onChange={(e) => setReceipt({ ...receipt, amount: e.target.value })} /><FormSelect required label="Currency" value={receipt.currency} options={CURRENCIES.map((value) => ({ value, label: value }))} onChange={(e) => setReceipt({ ...receipt, currency: e.target.value })} /><FormSelect required label="Income category" value={receipt.incomeType} options={INCOME_TYPES.map((value) => ({ value, label: value.replace('_', ' ') }))} onChange={(e) => setReceipt({ ...receipt, incomeType: e.target.value })} /><FormSelect label="Payment method" value={receipt.paymentMethod} options={['CASH', 'BANK_TRANSFER', 'MOBILE_MONEY', 'CHEQUE', 'OTHER'].map((value) => ({ value, label: value.replace('_', ' ') }))} onChange={(e) => setReceipt({ ...receipt, paymentMethod: e.target.value })} /><FormField label="Reference" value={receipt.reference} onChange={(e) => setReceipt({ ...receipt, reference: e.target.value })} /></div>
        <button className={`${primaryBtn} mt-5 w-full sm:w-auto`} type="submit">Record payment</button>
        {lastReceipt && <Link className="ml-3 inline-flex text-sm font-semibold text-primary-700 hover:underline" to={`/receipts/${kind}/${id}/${lastReceipt.id}`}>Open receipt {lastReceipt.receiptNumber}</Link>}
      </form>
      <aside className="rounded-card bg-navy-900 p-5 text-white shadow-card" aria-label="Session summary">
        <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-blue-200/60">Current session</p><h2 className="mt-2 text-lg font-semibold text-white">{c.label} collection</h2>
        <dl className="mt-5 divide-y divide-white/10 text-sm"><div className="flex justify-between py-3"><dt className="text-blue-100/60">Currency</dt><dd className="font-semibold">{receipt.currency}</dd></div><div className="flex justify-between py-3"><dt className="text-blue-100/60">Transactions</dt><dd className="font-semibold tabular-nums">{receipts.length}</dd></div><div className="flex justify-between py-3"><dt className="text-blue-100/60">Pending requests</dt><dd className="font-semibold tabular-nums">{pending.length}</dd></div><div className="flex justify-between py-3"><dt className="text-blue-100/60">Scope</dt><dd className="font-semibold">{c.label}</dd></div></dl>
        {kind === 'organization' && <p className="mt-4 rounded-lg bg-white/[0.06] p-3 text-xs leading-5 text-blue-100/70">Cash receipts require an open cashier session for this organisation.</p>}
      </aside>
    </section>

    <form onSubmit={requestExpenditure} className="rounded-card border border-gray-300 bg-white p-5 shadow-card sm:p-6"><SectionHeading title="New expenditure request" description="Submit spending into the scoped approval workflow." action={<WalletCards className="h-5 w-5 text-primary-700" />} /><div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><FormField required label="Amount" type="number" min="0.01" step="0.01" inputMode="decimal" value={expense.amount} onChange={(e) => setExpense({ ...expense, amount: e.target.value })} /><FormSelect required label="Currency" value={expense.currency} options={CURRENCIES.map((value) => ({ value, label: value }))} onChange={(e) => setExpense({ ...expense, currency: e.target.value })} /><FormField required label="Purpose" value={expense.purpose} onChange={(e) => setExpense({ ...expense, purpose: e.target.value })} /><FormField required label="Category" value={expense.category} onChange={(e) => setExpense({ ...expense, category: e.target.value })} /></div><button className={`${primaryBtn} mt-5`} type="submit">Submit request</button></form>

    <section className="grid gap-6 lg:grid-cols-2"><List title="Recent receipts" empty="No receipts yet." rows={receipts.map((r) => <li key={r.id} className="flex justify-between gap-4 border-t border-gray-200 py-3"><Link to={`/receipts/${kind}/${id}/${r.id}`}><b className="financial-id hover:underline">{r.receiptNumber}</b><small className="block text-gray-500">{r.incomeType}</small></Link><span className="font-semibold tabular-nums">{money(Number(r.amount), r.currency)}</span></li>)} /><div className="rounded-card border border-gray-300 bg-white p-5 shadow-card"><SectionHeading title="Expenditure workflow" description="Review decisions and record approved payments." />{expenditures.length ? <><div className="mt-4"><FormField label="Decision note (optional)" value={approvalNote} onChange={(e) => setApprovalNote(e.target.value)} /></div><ul className="mt-3">{expenditures.map((x) => {
      const eligible = x.workflow ? x.canDecideCurrentStage === true : permissions.includes(c.approvalPermission);
      const timeline: ApprovalStep[] = x.workflow?.steps.map((step) => ({
        label: step.position,
        status: step.status === 'APPROVED' ? 'complete' : step.status === 'REJECTED' ? 'rejected' : step.stage === x.workflow?.currentStage ? 'current' : 'pending',
        actor: step.approverName ?? undefined,
        date: step.decisionAt ? new Date(step.decisionAt).toLocaleString() : undefined,
        note: step.comments ?? undefined,
      })) ?? [];
      return <li key={x.id} className="border-t border-gray-200 py-4"><div className="flex flex-wrap items-center justify-between gap-3"><span><b>{x.purpose}</b><small className="block text-gray-500">{x.status} · {money(Number(x.amount), x.currency)}</small></span><span className="flex flex-wrap gap-2">{x.status === 'SUBMITTED' && eligible && <><button className={primaryBtn} type="button" onClick={() => void decide(x, true)}>Approve</button><button className={secondaryBtn} type="button" onClick={() => void decide(x, false)}>Reject</button></>}{x.status === 'APPROVED' && c.paymentPermission && permissions.includes(c.paymentPermission) && <button className={primaryBtn} type="button" onClick={() => void pay(x)}>Record payment</button>}</span></div>{timeline.length > 0 && <div className="mt-4 rounded-lg bg-gray-50 p-4"><ApprovalTimeline steps={timeline} /></div>}</li>;
    })}</ul></> : <p className="mt-3 text-sm text-gray-500">No expenditure requests awaiting this workflow.</p>}</div></section>
    <Link to="/finance" className="text-sm font-semibold text-primary-700 hover:underline">Back to church finance</Link>
  </main></MainLayout>;
};

const List = ({ title, empty, rows }: { title: string; empty: string; rows: React.ReactNode[] }) => <section className="rounded-card border border-gray-300 bg-white p-5 shadow-card"><h2 className="text-lg font-medium text-gray-900">{title}</h2>{rows.length ? <ul className="mt-3">{rows}</ul> : <p className="mt-3 text-sm text-gray-500">{empty}</p>}</section>;
