import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MainLayout } from '@/components/Layout/MainLayout';
import { FormField } from '@/components/forms/FormField';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { EmptyBlock, ErrorBlock, LoadingBlock, card, primaryBtn, secondaryBtn } from '@/pages/account/shared';
import { AdminHeader, NoAccess } from '@/pages/admin/adminShared';
import { apiClient } from '@/utils/api';
import type { CashSessionDetail, ReviewQueueItem } from '@/types/treasury';
import { ApiError, FinanceNav, td, th, usePermissions } from './financeShared';
import { MetricCard } from '@/components/common/MetricCard';
import { SectionHeading } from '@/components/common/PageHeader';
import { Printer } from 'lucide-react';

const QUEUE = ['accounting', 'cash-sessions', 'review-queue'] as const;
const base = '/api/v2/accounting/cash-sessions';

const MoneyList = ({ value }: { value: Record<string, string> }) => {
  const entries = Object.entries(value);
  return entries.length ? <>{entries.map(([cur, amt]) => <span key={cur} className="mr-3 whitespace-nowrap tabular-nums">{cur} {amt}</span>)}</> : <>—</>;
};

const ReviewPanel = ({ id, onDone }: { id: string; onDone: () => void }) => {
  const detail = useQuery({ queryKey: ['accounting', 'cash-sessions', id, 'detail'], queryFn: async () => (await apiClient.get<CashSessionDetail>(`${base}/${id}/detail`)).data });
  const [received, setReceived] = useState<Record<string, string>>({});
  const [note, setNote] = useState('');
  const [reason, setReason] = useState('');
  const d = detail.data;
  const approve = useMutation({
    mutationFn: () => apiClient.post(`${base}/${id}/approve`, { submissionNo: d!.submissionNo, received: d!.submission!.counts.map((c) => ({ currency: c.currency, amount: Number(received[c.currency]) })), ...(note.trim() && { note: note.trim() }) }),
    onSuccess: onDone,
  });
  const reject = useMutation({ mutationFn: () => apiClient.post(`${base}/${id}/reject`, { submissionNo: d!.submissionNo, reason: reason.trim() }), onSuccess: onDone });

  if (detail.isLoading) return <LoadingBlock />;
  if (detail.error || !d) return <ErrorBlock error={detail.error} />;
  const counts = d.submission?.counts ?? [];
  const allEntered = counts.length > 0 && counts.every((c) => received[c.currency] !== undefined && received[c.currency] !== '' && Number.isFinite(Number(received[c.currency])));
  return (
    <section className={card} aria-label="Session review">
      <div className="flex flex-wrap items-start justify-between gap-3"><SectionHeading title={`Cashier session #${d.submissionNo}`} description="Compare the submitted count with expected cash before making a custody decision." /><button type="button" className={`${secondaryBtn} print:hidden`} onClick={() => window.print()}><Printer className="h-4 w-4" />Print Handover</button></div>
      {d.changedSinceSubmission && <p role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">Receipts changed after this was submitted. Approval will be refused; reject it so the cashier can resubmit.</p>}
      <div className="my-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Transaction count" value={d.receipts.length} context="Receipts in this handover" />
        <MetricCard label="Currencies" value={counts.length} context="Cash counts submitted" />
        <MetricCard label="Submission" value={`#${d.submissionNo}`} context={d.status.toLowerCase()} />
        <MetricCard label="Integrity check" value={d.changedSinceSubmission ? 'Changed' : 'Clear'} context={d.changedSinceSubmission ? 'Receipts changed after submission' : 'Snapshot unchanged'} tone={d.changedSinceSubmission ? 'danger' : 'positive'} />
      </div>
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <div><dt className="font-medium text-gray-600">Cashier</dt><dd>{d.cashierName ?? 'Cashier'}</dd></div>
        <div><dt className="font-medium text-gray-600">Submitted</dt><dd>{d.submittedAt ? new Date(d.submittedAt).toLocaleString() : '—'}</dd></div>
        <div><dt className="font-medium text-gray-600">Expected cash (frozen at submission)</dt><dd><MoneyList value={d.snapshot?.expected ?? {}} /></dd></div>
        <div><dt className="font-medium text-gray-600">Cashier counted</dt><dd>{counts.map((c) => <span key={c.currency} className="mr-3 tabular-nums">{c.currency} {c.counted.toFixed(2)}</span>)}</dd></div>
        <div><dt className="font-medium text-gray-600">Non-cash collected (verified separately)</dt><dd><MoneyList value={d.snapshot?.other ?? {}} /></dd></div>
        <div><dt className="font-medium text-gray-600">Differences</dt><dd><MoneyList value={d.submission?.variances ?? {}} /></dd></div>
      </dl>
      {counts.some((count) => count.denominations && Object.keys(count.denominations).length) && <div className="mt-4 rounded-xl border border-gray-200 bg-gray-50 p-4"><h3 className="text-sm font-semibold text-gray-900">Submitted denominations</h3>{counts.map((count) => <p key={count.currency} className="mt-1 text-sm text-gray-700"><strong>{count.currency}:</strong> {Object.entries(count.denominations ?? {}).map(([denomination, quantity]) => `${quantity} × ${denomination}`).join(' · ') || 'Not supplied'}</p>)}</div>}
      {d.history.length > 0 && <div className="mt-4"><h3 className="text-sm font-semibold text-gray-900">Prior submission and rejection history</h3><ul className="mt-2 space-y-1 text-sm text-gray-600">{d.history.map((event, index) => <li key={`${event.at}-${index}`}>{new Date(event.at).toLocaleString()} · {event.action.replace(/_/g, ' ')} · {event.actorName ?? 'Church officer'}{event.note ? ` — ${event.note}` : ''}</li>)}</ul></div>}
      {d.submission?.notes && <p className="mt-3 text-sm text-gray-700"><strong>Cashier note:</strong> {d.submission.notes}</p>}
      <div className="data-table-shell data-table-scroll mt-5"><table className="w-full"><caption className="sr-only">Receipts in this session</caption>
        <thead><tr><th className={th}>Receipt</th><th className={th}>Type</th><th className={th}>Method</th><th className={th}>Amount</th></tr></thead>
        <tbody>{d.receipts.map((r) => <tr key={r.receiptNumber} className="border-t"><td className={td}>{r.receiptNumber}{r.status !== 'ISSUED' && ` (${r.status.toLowerCase()})`}</td><td className={td}>{r.incomeType}</td><td className={td}>{r.paymentMethod}</td><td className={td}>{r.currency} {r.amount.toFixed(2)}</td></tr>)}</tbody>
      </table></div>
      {d.status === 'SUBMITTED' && (
        <div className="mt-5 space-y-4 border-t pt-4">
          <p className="text-sm text-gray-600">Count the cash you were handed and enter it yourself for each currency. It is not pre-filled.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {counts.map((c) => <FormField key={c.currency} type="number" min="0" step="0.01" label={`Cash received (${c.currency})`} value={received[c.currency] ?? ''} onChange={(e) => setReceived({ ...received, [c.currency]: e.target.value })} />)}
          </div>
          <FormTextarea label="Note (required if received differs from the count)" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          {approve.error && <ApiError error={approve.error} />}
          <FormTextarea label="Reason for rejecting (at least 5 characters)" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
          {reject.error && <ApiError error={reject.error} />}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-gray-50 p-4">
            <button type="button" className={`${secondaryBtn} border-red-200 text-red-700 hover:border-red-300 hover:bg-red-50`} disabled={reason.trim().length < 5 || reject.isPending} onClick={() => reject.mutate()}>Reject and return</button>
            <button type="button" className={primaryBtn} disabled={!allEntered || approve.isPending} onClick={() => approve.mutate()}>{approve.isPending ? 'Approving…' : 'Approve handover'}</button>
          </div>
        </div>
      )}
    </section>
  );
};

export const CashReviewPage = () => {
  const has = usePermissions();
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<string | null>(null);
  const allowed = has('finance:cash_session:review');
  const queue = useQuery({ queryKey: QUEUE, enabled: allowed, queryFn: async () => (await apiClient.get<{ sessions: ReviewQueueItem[] }>(`${base}/review-queue`)).data.sessions });
  const done = () => { setSelected(null); void queryClient.invalidateQueries({ queryKey: QUEUE }); void queryClient.invalidateQueries({ queryKey: ['accounting', 'treasurer'] }); };
  return (
    <MainLayout>
      <div className="app-page">
        <AdminHeader title="Cash handover review" subtitle="Confirm the cash you received from each cashier. Approving records custody only; income was already recorded with each receipt." />
        <FinanceNav />
        {!allowed ? <NoAccess permission="finance:cash_session:review" /> : (
          <>
            <section className={card}>
              <h2 className="mb-3 text-lg font-medium text-gray-900">Awaiting review</h2>
              {queue.isLoading ? <LoadingBlock /> : queue.error ? <ErrorBlock error={queue.error} /> : !queue.data?.length ? <EmptyBlock message="No submitted sessions." /> : (
                <div className="overflow-x-auto"><table className="w-full"><caption className="sr-only">Submitted cash sessions</caption>
                  <thead><tr><th className={th}>Session / cashier</th><th className={th}>Submitted</th><th className={th}>Expected cash</th><th className={th}>Receipts</th><th className={th}>Flags</th><th className={th}><span className="sr-only">Action</span></th></tr></thead>
                  <tbody>{queue.data.map((s) => (
                    <tr key={s.id} className="border-t">
                      <td className={td}><span className="font-medium">Session {s.submissionNo}</span><span className="block text-xs text-gray-500">{s.cashierName ?? 'Cashier'}</span></td>
                      <td className={td}>{s.submittedAt ? new Date(s.submittedAt).toLocaleString() : '—'}</td>
                      <td className={td}><MoneyList value={s.expected} /></td>
                      <td className={td}>{s.receiptCount}</td>
                      <td className={td}>{s.discrepancy && <span className="font-medium text-red-600">Count differs</span>}{s.ownSession && <span className="text-gray-500"> Your own session</span>}</td>
                      <td className={td}><button type="button" className={secondaryBtn} disabled={s.ownSession} title={s.ownSession ? 'You cannot review your own session' : undefined} onClick={() => setSelected(s.id)}>Review</button></td>
                    </tr>))}</tbody>
                </table></div>
              )}
            </section>
            {selected && <ReviewPanel key={selected} id={selected} onDone={done} />}
          </>
        )}
      </div>
    </MainLayout>
  );
};
