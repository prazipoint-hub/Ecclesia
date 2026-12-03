import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MainLayout } from '@/components/Layout/MainLayout';
import { ImportJobPanel } from '@/components/imports/ImportJobPanel';
import { EmptyBlock, ErrorBlock, LoadingBlock, card, primaryBtn, secondaryBtn } from '@/pages/account/shared';
import { AdminHeader, NoAccess } from '@/pages/admin/adminShared';
import { ErrorNotice } from '@/pages/auth/AuthShell';
import { td, th, toDateInput, usePermissions } from '@/pages/finance/financeShared';
import { apiClient } from '@/utils/api';
import { getApiErrorMessage } from '@/utils/apiError';
import { Drawer } from '@/components/common/Drawer';

const B = '/api/v2/leadership-register';
interface Appt { id: string; member: { id: string; name: string; membershipNumber: string }; position: { code: string; name: string; groupName: string | null }; scope: { type: string; id: string }; department: string | null; termStart: string; termEnd: string | null; status: string; current: boolean }
interface Position { id: string; code: string; name: string; group: string; scopeKind: string; allowMultiple: boolean; active: boolean }

const scopeLabel = (type: string) => `${type.charAt(0)}${type.slice(1).toLowerCase()} workspace`;

export const LeadershipRegisterPage = () => {
  const has = usePermissions();
  const qc = useQueryClient();
  const [asOf, setAsOf] = useState('');
  const [params] = useSearchParams();
  const [view, setView] = useState<'active' | 'expiring' | 'vacancies' | 'people' | 'history'>('active');
  const [positionFilter, setPositionFilter] = useState('');
  const [expiry, setExpiry] = useState('90');
  const [tab, setTab] = useState<'register' | 'import'>('register');
  const [revoking, setRevoking] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [selected, setSelected] = useState<Appt | null>(null);
  const list = useQuery({
    queryKey: ['appointments', asOf], enabled: has('leadership:appointment:view') || has('leadership:appointment:manage') || has('leadership:appointment:approve'),
    queryFn: async () => (await apiClient.get<{ total: number; appointments: Appt[] }>(`${B}/appointments`, { params: { ...(asOf ? { asOf } : {}), pageSize: 100 } })).data,
  });
  const positions = useQuery({ queryKey: ['leadership-positions'], enabled: has('leadership:position:view'), queryFn: async () => (await apiClient.get<{ positions: Position[] }>(`${B}/positions`)).data.positions });
  const visible = useMemo(() => {
    const now = new Date(); const days = Number(expiry); const memberId = params.get('memberId');
    return (list.data?.appointments ?? []).filter((a) => {
      if (memberId && a.member.id !== memberId) return false;
      if (positionFilter && a.position.code !== positionFilter) return false;
      if (view === 'active' || view === 'people') return a.current && a.status === 'ACTIVE';
      if (view === 'expiring') return a.current && !!a.termEnd && new Date(a.termEnd) >= now && new Date(a.termEnd).getTime() <= now.getTime() + days * 86400000;
      if (view === 'history') return !a.current || ['ENDED', 'REVOKED'].includes(a.status);
      return false;
    });
  }, [expiry, list.data?.appointments, params, positionFilter, view]);
  const vacancies = useMemo(() => (positions.data ?? []).filter((position) => position.active && !position.allowMultiple && !(list.data?.appointments ?? []).some((appointment) => appointment.position.code === position.code && appointment.current && appointment.status === 'ACTIVE')), [list.data?.appointments, positions.data]);
  const people = useMemo(() => Array.from(visible.reduce((grouped, appointment) => {
    const current = grouped.get(appointment.member.id) ?? { member: appointment.member, appointments: [] as Appt[] };
    current.appointments.push(appointment);
    grouped.set(appointment.member.id, current);
    return grouped;
  }, new Map<string, { member: Appt['member']; appointments: Appt[] }>()).values()), [visible]);
  const refresh = () => void qc.invalidateQueries({ queryKey: ['appointments'] });
  const approve = useMutation({ mutationFn: (id: string) => apiClient.post(`${B}/appointments/${id}/approve`), onSuccess: refresh });
  const revoke = useMutation({ mutationFn: (id: string) => apiClient.post(`${B}/appointments/${id}/revoke`, { reason: reason.trim() || undefined }), onSuccess: () => { setRevoking(null); setReason(''); refresh(); } });

  return (
    <MainLayout>
      <div className="mx-auto max-w-6xl space-y-6">
        <AdminHeader title="Leadership planning" subtitle="Active appointments, upcoming expiries, configured vacancies and person-centred role history." action={<button type="button" className={secondaryBtn} onClick={() => window.print()}>Print register</button>} />
        <div className="flex gap-1 overflow-x-auto rounded-xl border border-gray-200 bg-white p-1">{(['active', 'expiring', 'vacancies', 'people', 'history'] as const).map((item) => <button type="button" key={item} onClick={() => setView(item)} className={`rounded-lg px-3 py-2 text-sm font-medium ${view === item ? 'bg-primary-700 text-white' : 'text-gray-600 hover:bg-gray-50'}`}>{item.charAt(0).toUpperCase() + item.slice(1)}</button>)}</div>
        <div role="tablist" className="flex gap-1">
          {(['register', 'import'] as const).map((t) => <button key={t} role="tab" aria-selected={tab === t} type="button" onClick={() => setTab(t)} className={`rounded-lg px-3 py-1.5 text-sm font-medium ${tab === t ? 'bg-primary-50 text-primary-700' : 'text-gray-600 hover:bg-gray-100'}`}>{t === 'register' ? 'Register' : 'Import'}</button>)}
        </div>
        {tab === 'import' ? (
          has('leadership:import') ? <ImportJobPanel kind="LEADERSHIP" base={`${B}/import`} templateUrl={`${B}/import/template`} templateName="ecclesia-leadership-template.csv" /> : <NoAccess permission="leadership:import" />
        ) : (
          <section className={card}>
            <div className="mb-4 grid gap-3 sm:grid-cols-3"><label className="inline-flex items-center gap-2 text-sm text-gray-700">As at
              <input type="date" className="rounded border px-2 py-1" value={asOf} max="2100-01-01" onChange={(e) => setAsOf(e.target.value)} />
              {asOf && <button type="button" className="text-xs underline" onClick={() => setAsOf('')}>Today</button>}
            </label><label className="text-sm text-gray-700">Position<select className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2" value={positionFilter} onChange={(e) => setPositionFilter(e.target.value)}><option value="">All positions</option>{positions.data?.map((position) => <option key={position.id} value={position.code}>{position.name}</option>)}</select></label>{view === 'expiring' && <label className="text-sm text-gray-700">Expiry window<select className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2" value={expiry} onChange={(e) => setExpiry(e.target.value)}><option value="30">Next 30 days</option><option value="90">Next 90 days</option><option value="183">Next 6 months</option></select></label>}</div>
            {approve.error && <ErrorNotice message={getApiErrorMessage(approve.error)} />}
            {revoke.error && <ErrorNotice message={getApiErrorMessage(revoke.error)} />}
            {view === 'vacancies' ? (!vacancies.length ? <EmptyBlock message="No vacancies can be determined from configured single-holder positions." /> : <div className="grid gap-3 sm:grid-cols-2">{vacancies.map((position) => <div key={position.id} className="rounded-xl border border-amber-200 bg-amber-50 p-4"><p className="font-semibold text-amber-950">{position.name}</p><p className="mt-1 text-sm text-amber-800">{position.group} · no active appointment</p></div>)}</div>) : list.isLoading ? <LoadingBlock /> : list.error ? <ErrorBlock error={list.error} /> : !visible.length ? <EmptyBlock message="No appointments match this planning view." /> : view === 'people' ? (
              <div className="grid gap-4 md:grid-cols-2">{people.map(({ member, appointments }) => (
                <article key={member.id} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div><Link className="font-semibold text-primary-700 hover:underline" to={`/members/${member.id}`}>{member.name}</Link><p className="text-xs text-gray-500">{member.membershipNumber}</p></div>
                    <span className="rounded-full bg-primary-50 px-2.5 py-1 text-xs font-semibold text-primary-700">{appointments.length} active {appointments.length === 1 ? 'role' : 'roles'}</span>
                  </div>
                  <ul className="mt-4 space-y-3">{appointments.map((appointment) => <li key={appointment.id} className="border-t border-gray-100 pt-3 first:border-0 first:pt-0"><p className="text-sm font-medium text-gray-900">{appointment.position.name}</p><p className="text-xs text-gray-600">{scopeLabel(appointment.scope.type)} · {toDateInput(appointment.termStart)} to {appointment.termEnd ? toDateInput(appointment.termEnd) : 'open'}</p></li>)}</ul>
                </article>
              ))}</div>
            ) : (
              <div className="overflow-x-auto"><table className="w-full"><caption className="sr-only">Appointments</caption>
                <thead><tr><th className={th}>Person</th><th className={th}>Position</th><th className={th}>Level</th><th className={th}>Term</th><th className={th}>Status</th><th className={th}><span className="sr-only">Actions</span></th></tr></thead>
                <tbody>{visible.map((a) => (
                  <tr key={a.id} className="border-t">
                    <td className={td}><Link className="font-medium text-primary-700 hover:underline" to={`/members/${a.member.id}`}>{a.member.name}</Link> <span className="text-xs text-gray-400">{a.member.membershipNumber}</span></td>
                    <td className={td}>{a.position.name}{a.position.groupName && <span className="text-xs text-gray-400"> · {a.position.groupName}</span>}</td>
                    <td className={td}>{scopeLabel(a.scope.type)}</td>
                    <td className={td}>{toDateInput(a.termStart)} to {a.termEnd ? toDateInput(a.termEnd) : 'open'}</td>
                    <td className={td}>{a.status.toLowerCase()}{a.status === 'ACTIVE' && !a.current && ' (not in force on this date)'}</td>
                    <td className={td}>
                      <button type="button" className={secondaryBtn} onClick={() => setSelected(a)}>Details</button>
                      {a.status === 'PENDING' && has('leadership:appointment:approve') && <button type="button" className={primaryBtn} disabled={approve.isPending} onClick={() => approve.mutate(a.id)}>Approve</button>}
                      {['PENDING', 'ACTIVE'].includes(a.status) && has('leadership:appointment:manage') && (revoking === a.id ? (
                        <span className="flex flex-wrap items-center gap-2"><input aria-label="Reason" className="rounded border px-2 py-1 text-sm" value={reason} onChange={(e) => setReason(e.target.value)} /><button type="button" className={secondaryBtn} onClick={() => revoke.mutate(a.id)}>Confirm revoke</button></span>
                      ) : <button type="button" className={`${secondaryBtn} ml-2`} onClick={() => setRevoking(a.id)}>Revoke</button>)}
                    </td>
                  </tr>))}</tbody></table></div>
            )}
          </section>
        )}
      </div>
      <Drawer open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.member.name ?? 'Appointment details'} description={selected ? `${selected.position.name} · ${selected.status.toLowerCase()}` : undefined}>
        {selected && <div className="space-y-5">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            {[
              ['Membership number', selected.member.membershipNumber],
              ['Position code', selected.position.code],
              ['Position group', selected.position.groupName || '—'],
              ['Department', selected.department || '—'],
              ['Scope', scopeLabel(selected.scope.type)],
              ['Term start', toDateInput(selected.termStart)],
              ['Term end', selected.termEnd ? toDateInput(selected.termEnd) : 'Open-ended'],
              ['In force today', selected.current ? 'Yes' : 'No'],
            ].map(([label, value]) => <div key={label}><dt className="text-gray-500">{label}</dt><dd className="font-medium text-gray-900">{value}</dd></div>)}
          </dl>
          <section>
            <h3 className="font-semibold text-gray-900">Appointment history</h3>
            <ul className="mt-2 space-y-2 text-sm">
              {list.data?.appointments.filter((appointment) => appointment.member.id === selected.member.id).map((appointment) => <li key={appointment.id} className="rounded-lg border border-gray-200 p-3"><span className="font-medium">{appointment.position.name}</span><span className="block text-gray-600">{toDateInput(appointment.termStart)} to {appointment.termEnd ? toDateInput(appointment.termEnd) : 'open'} · {appointment.status.toLowerCase()}</span></li>)}
            </ul>
          </section>
        </div>}
      </Drawer>
    </MainLayout>
  );
};
