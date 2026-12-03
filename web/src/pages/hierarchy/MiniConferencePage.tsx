import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { Building2, CalendarDays, Landmark, UsersRound, WalletCards } from 'lucide-react';
import { MainLayout } from '@/components/Layout/MainLayout';
import { PageHeader } from '@/components/common/PageHeader';
import { Tabs } from '@/components/common/Tabs';
import { EmptyBlock, ErrorBlock, LoadingBlock, card, formatMoney, formatDate } from '@/pages/account/shared';
import { apiClient } from '@/utils/api';

type Summary = { id: string; name: string; description: string | null; status: string; district: { name: string }; _count: { circuits: number; programmes: number } };
type Detail = { id: string; name: string; status: string; district: { name: string }; circuits: Array<{ id: string; name: string }>; leadership: Array<{ id: string; memberId: string; status: string; termStart: string; termEnd: string | null; position: { name: string } }>; programmes: Array<{ id: string; title: string; programmeType: string; startsAt: string; status: string }>; organizations: Array<{ id: string; name: string; shortName: string; church: string }>; financialSummary: { incomeByCurrency: Array<{ currency: string; amount: number }>; expenditureByCurrency: Array<{ currency: string; amount: number }>; readOnly: boolean } };
type Tab = 'overview' | 'circuits' | 'leadership' | 'programmes' | 'organizations' | 'finance' | 'reports';

export const MiniConferencePage = () => {
  const { miniConferenceId } = useParams();
  const [tab, setTab] = useState<Tab>('overview');
  const list = useQuery({ queryKey: ['mini-conferences'], queryFn: async () => (await apiClient.get<{ miniConferences: Summary[] }>('/api/v2/hierarchy/mini-conferences')).data.miniConferences });
  const detail = useQuery({ queryKey: ['mini-conference', miniConferenceId], enabled: Boolean(miniConferenceId), queryFn: async () => (await apiClient.get<Detail>(`/api/v2/hierarchy/mini-conferences/${miniConferenceId}/dashboard`)).data });
  if (!miniConferenceId) return <MainLayout><main className="app-page"><PageHeader title="Mini-Conferences" description="District gatherings with explicit participating Circuits and read-only consolidated finance." eyebrow="Administration" />{list.isLoading ? <LoadingBlock /> : list.error ? <ErrorBlock error={list.error} /> : !list.data?.length ? <EmptyBlock message="No Mini-Conferences are configured." /> : <div className="grid gap-4 md:grid-cols-2">{list.data.map((item) => <Link key={item.id} to={`/mini-conferences/${item.id}`} className={`${card} hover:border-primary-300`}><div className="flex items-start justify-between"><Landmark className="h-5 w-5 text-primary-700" /><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">{item.status}</span></div><h2 className="mt-4 text-lg font-semibold">{item.name}</h2><p className="mt-1 text-sm text-gray-500">{item.district.name} · {item._count.circuits} Circuits · {item._count.programmes} programmes</p></Link>)}</div>}</main></MainLayout>;
  const d = detail.data;
  return <MainLayout><main className="app-page"><PageHeader title={d?.name ?? 'Mini-Conference'} description={d ? `${d.district.name} · ${d.status}` : 'Loading workspace…'} eyebrow="Mini-Conference" />{detail.isLoading ? <LoadingBlock /> : detail.error || !d ? <ErrorBlock error={detail.error ?? new Error('Mini-Conference not found')} /> : <><Tabs<Tab> label="Mini-Conference workspace" value={tab} onChange={setTab} items={[{ value: 'overview', label: 'Overview' }, { value: 'circuits', label: 'Participant Circuits' }, { value: 'leadership', label: 'Leadership' }, { value: 'programmes', label: 'Programmes' }, { value: 'organizations', label: 'Organisations' }, { value: 'finance', label: 'Financial Summary' }, { value: 'reports', label: 'Reports' }]} />
    {tab === 'overview' && <div className="grid gap-4 sm:grid-cols-3"><Tile icon={Building2} label="Participant Circuits" value={d.circuits.length} /><Tile icon={UsersRound} label="Leadership" value={d.leadership.length} /><Tile icon={CalendarDays} label="Programmes" value={d.programmes.length} /></div>}
    {tab === 'circuits' && <List items={d.circuits.map((x) => `${x.name}`)} empty="No participating Circuits." />}
    {tab === 'leadership' && <List items={d.leadership.map((x) => `${x.position.name} · ${x.status} · from ${formatDate(x.termStart)}`)} empty="No leadership appointments." />}
    {tab === 'programmes' && <List items={d.programmes.map((x) => `${x.title} · ${x.programmeType} · ${formatDate(x.startsAt)}`)} empty="No programmes." />}
    {tab === 'organizations' && <List items={d.organizations.map((x) => `${x.shortName} · ${x.church}`)} empty="No participating organisations." />}
    {tab === 'finance' && <section className={card}><p className="mb-4 text-sm text-amber-800">Read-only consolidated visibility; financial posting remains in each participating scope.</p><div className="grid gap-4 sm:grid-cols-2"><div><h2 className="font-semibold">Income</h2>{d.financialSummary.incomeByCurrency.map((x) => <p key={x.currency}>{formatMoney(x.amount, x.currency)}</p>)}</div><div><h2 className="font-semibold">Expenditure</h2>{d.financialSummary.expenditureByCurrency.map((x) => <p key={x.currency}>{formatMoney(x.amount, x.currency)}</p>)}</div></div></section>}
    {tab === 'reports' && <section className={card}><p className="text-sm text-gray-600">Use the report builder for period-filtered administrative and financial reports.</p><Link className="mt-3 inline-flex font-semibold text-primary-700 hover:underline" to="/reports">Open reports</Link></section>}
  </>}</main></MainLayout>;
};
const Tile = ({ icon: Icon, label, value }: { icon: typeof WalletCards; label: string; value: number }) => <article className={card}><Icon className="h-5 w-5 text-primary-700" /><p className="mt-3 text-sm text-gray-500">{label}</p><p className="text-2xl font-semibold">{value}</p></article>;
const List = ({ items, empty }: { items: string[]; empty: string }) => <section className={card}>{items.length ? <ul className="divide-y divide-gray-100">{items.map((item, index) => <li className="py-3 text-sm" key={`${item}-${index}`}>{item}</li>)}</ul> : <EmptyBlock message={empty} />}</section>;
