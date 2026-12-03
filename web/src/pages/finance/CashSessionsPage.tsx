import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MainLayout } from '@/components/Layout/MainLayout';
import { FormField } from '@/components/forms/FormField';
import { FormTextarea } from '@/components/forms/FormTextarea';
import { EmptyBlock, ErrorBlock, LoadingBlock, card, primaryBtn } from '@/pages/account/shared';
import { AdminHeader, NoAccess } from '@/pages/admin/adminShared';
import { apiClient } from '@/utils/api';
import type { CashSession, CurrentCashSession } from '@/types/accounting';
import type { CashSessionDetail } from '@/types/treasury';
import { ApiError, FinanceNav, money, num, statusBadge, td, th, toDateInput, usePermissions } from './financeShared';

const CURRENT = ['accounting', 'cash-sessions', 'current'] as const;
const LIST = ['accounting', 'cash-sessions'] as const;
const DENOMINATIONS = [100, 50, 20, 10, 5, 2, 1, 0.5, 0.25, 0.1, 0.05, 0.01];

export const varianceClass = (variance: number | null): string =>
  variance === null || variance === 0 ? 'text-gray-800' : variance < 0 ? 'font-medium text-red-600' : 'font-medium text-amber-600';

const titleCase = (value: string) => value.toLowerCase().replace(/(^|_)([a-z])/g, (_m, space, letter) => `${space ? ' ' : ''}${letter.toUpperCase()}`);

export const CashSessionsPage = () => {
  const has = usePermissions();
  const queryClient = useQueryClient();
  const canManage = has('finance:cash_session:manage');
  const current = useQuery({ queryKey: CURRENT, enabled: canManage, queryFn: async () => (await apiClient.get<CurrentCashSession | null>('/api/v2/accounting/cash-sessions/current')).data });
  const list = useQuery({ queryKey: LIST, queryFn: async () => (await apiClient.get<CashSession[]>('/api/v2/accounting/cash-sessions')).data });
  const session = current.data;
  const detail = useQuery({
    queryKey: ['accounting', 'cash-sessions', session?.id, 'detail'],
    enabled: !!session,
    queryFn: async () => (await apiClient.get<CashSessionDetail>(`/api/v2/accounting/cash-sessions/${session!.id}/detail`)).data,
  });
  const [opening, setOpening] = useState('');
  const [paidOut, setPaidOut] = useState('0');
  const [notes, setNotes] = useState('');
  const [quantities, setQuantities] = useState<Record<string, Record<string, string>>>({});
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    const previous = detail.data?.submission;
    if (!previous) return;
    setPaidOut(String(previous.cashPaidOut ?? 0));
    setNotes(previous.notes ?? '');
    setQuantities(Object.fromEntries(previous.counts.map((count) => [count.currency, Object.fromEntries(Object.entries(count.denominations ?? {}).map(([denomination, quantity]) => [denomination, String(quantity)]))])));
  }, [detail.data?.id, detail.data?.submissionNo]);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: CURRENT });
    void queryClient.invalidateQueries({ queryKey: LIST });
    void queryClient.invalidateQueries({ queryKey: ['accounting', 'cash-sessions'] });
  };
  const open = useMutation({
    mutationFn: () => apiClient.post('/api/v2/accounting/cash-sessions', { openingBalance: Number(opening) }),
    onSuccess: () => { setOpening(''); setSubmitted(false); refresh(); },
  });
  const currencies = useMemo(() => {
    const found = Object.keys(detail.data?.live?.expected ?? {});
    return found.length ? found : session ? [session.currency] : [];
  }, [detail.data?.live?.expected, session]);
  const counted = (currency: string) => DENOMINATIONS.reduce((total, denomination) => total + denomination * Number(quantities[currency]?.[String(denomination)] || 0), 0);
  const expected = (currency: string) => {
    const live = Number(detail.data?.live?.expected?.[currency] ?? 0);
    const previousPayout = detail.data?.submission?.cashPaidOut ?? 0;
    return live + (currency === session?.currency ? previousPayout - Number(paidOut || 0) : 0);
  };
  const hasVariance = currencies.some((currency) => Math.abs(counted(currency) - expected(currency)) > 0.005);
  const submit = useMutation({
    mutationFn: (id: string) => apiClient.post(`/api/v2/accounting/cash-sessions/${id}/submit`, {
      counts: currencies.map((currency) => ({
        currency,
        counted: Number(counted(currency).toFixed(2)),
        denominations: Object.fromEntries(Object.entries(quantities[currency] ?? {}).filter(([, quantity]) => Number(quantity) > 0).map(([denomination, quantity]) => [denomination, Number(quantity)])),
      })),
      cashPaidOut: Number(paidOut || 0),
      ...(notes.trim() && { notes: notes.trim() }),
    }),
    onSuccess: () => { setSubmitted(true); setPaidOut('0'); setNotes(''); setQuantities({}); refresh(); },
  });

  return (
    <MainLayout>
      <div className="app-page">
        <AdminHeader title="Cash sessions" subtitle="Cashiers count and submit each session; a different authorised person approves or rejects the handover." />
        <FinanceNav />
        {!has('finance:view') ? <NoAccess permission="finance:view" /> : (
          <>
            {canManage && (
              <section className={card}>
                <h2 className="mb-3 text-lg font-medium text-gray-900">Current session</h2>
                {current.isLoading ? <LoadingBlock /> : current.error ? <ErrorBlock error={current.error} /> : session ? (
                  <div className="space-y-4">
                    <p className="text-sm text-gray-600">Opened {toDateInput(session.openedAt)} with {session.currency} {money(session.openingBalance)}. Cash received so far: <strong>{session.currency} {money(session.cashReceivedSoFar)}</strong>.</p>
                    {session.status === 'REJECTED' && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"><strong>Correction required.</strong> {session.reviewNote || 'The reviewer rejected this count. Correct it and resubmit.'}</div>}
                    {detail.isLoading ? <LoadingBlock /> : detail.error ? <ErrorBlock error={detail.error} /> : (
                      <>
                        {submit.error && <ApiError error={submit.error} />}
                        <FormField type="number" min="0" step="0.01" label={`Cash paid out (${session.currency})`} value={paidOut} onChange={(e) => setPaidOut(e.target.value)} />
                        {currencies.map((currency) => (
                          <fieldset key={currency} className="rounded-xl border border-gray-200 p-4">
                            <legend className="px-1 text-sm font-semibold text-gray-900">Count {currency}</legend>
                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
                              {DENOMINATIONS.map((denomination) => (
                                <FormField key={denomination} type="number" inputMode="numeric" min="0" step="1" label={`${currency} ${denomination} quantity`} value={quantities[currency]?.[String(denomination)] ?? ''} onChange={(e) => setQuantities((old) => ({ ...old, [currency]: { ...old[currency], [String(denomination)]: e.target.value } }))} />
                              ))}
                            </div>
                            <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-3">
                              <div><dt className="text-gray-500">Expected</dt><dd className="font-semibold">{currency} {money(expected(currency))}</dd></div>
                              <div><dt className="text-gray-500">Counted</dt><dd className="font-semibold">{currency} {money(counted(currency))}</dd></div>
                              <div><dt className="text-gray-500">Difference</dt><dd className={varianceClass(counted(currency) - expected(currency))}>{currency} {money(counted(currency) - expected(currency))}</dd></div>
                            </dl>
                          </fieldset>
                        ))}
                        <FormTextarea label={`Notes${hasVariance ? ' (required because the count differs)' : ' (optional)'}`} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
                        <button type="button" className={primaryBtn} disabled={!currencies.length || (hasVariance && !notes.trim()) || submit.isPending} onClick={() => submit.mutate(session.id)}>{submit.isPending ? 'Submitting…' : session.status === 'REJECTED' ? 'Resubmit for review' : 'Submit for review'}</button>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {submitted && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">Cash session submitted. It is locked while another authorised person reviews the handover.</p>}
                    <p className="text-sm text-gray-600">No session is open or awaiting your correction.</p>
                    {open.error && <ApiError error={open.error} />}
                    <FormField type="number" min="0" step="0.01" label="Opening cash" value={opening} onChange={(e) => setOpening(e.target.value)} />
                    <button type="button" className={primaryBtn} disabled={opening === '' || open.isPending} onClick={() => open.mutate()}>Open session</button>
                  </div>
                )}
              </section>
            )}
            <section className={card}>
              <h2 className="mb-3 text-lg font-medium text-gray-900">History</h2>
              {list.isLoading ? <LoadingBlock /> : list.error ? <ErrorBlock error={list.error} /> : list.data && list.data.length === 0 ? <EmptyBlock message="No sessions yet." /> : (
                <div className="data-table-scroll">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead><tr><th className={th}>Opened</th><th className={th}>Status</th><th className={`${th} text-right`}>Opening</th><th className={`${th} text-right`}>Expected</th><th className={`${th} text-right`}>Counted</th><th className={`${th} text-right`}>Variance</th></tr></thead>
                    <tbody className="divide-y divide-gray-100">
                      {list.data?.map((s) => (
                        <tr key={s.id}>
                          <td className={td}>{toDateInput(s.openedAt)}</td><td className={td}><span className={statusBadge(s.status)}>{titleCase(s.status)}</span></td>
                          <td className={num}>{s.currency} {money(s.openingBalance)}</td><td className={num}>{money(s.expectedBalance)}</td><td className={num}>{money(s.countedBalance)}</td>
                          <td className={`${num} ${varianceClass(s.variance)}`}>{money(s.variance)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </MainLayout>
  );
};
