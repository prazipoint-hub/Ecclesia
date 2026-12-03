import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CircleDollarSign, Crown, Users, type LucideIcon } from 'lucide-react';
import { MainLayout } from '@/components/Layout/MainLayout';
import { Tabs } from '@/components/common/Tabs';
import { apiClient } from '@/utils/api';
import { getApiErrorMessage } from '@/utils/apiError';
import { FormField } from '@/components/forms/FormField';
import { primaryBtn } from '@/pages/account/shared';
import { useAuthStore } from '@/stores/authStore';

type Tab = 'overview' | 'members' | 'leadership' | 'programmes' | 'events' | 'attendance' | 'finance' | 'reports';
type MemberRow = { id: string; membershipStatus: string; member: { id: string; firstName: string; lastName: string; phone?: string | null } };
type Dashboard = {
  organization: { id: string; name: string; shortName: string; organizationType: string; description?: string | null };
  activeMembers: number;
  leadership: Array<{ id: string; member: { firstName: string; lastName: string }; position: { name: string } }>;
  financialAccount?: { currency: string; currentBalance: number | string } | null;
  upcomingEvents: Array<{ id: string; title: string; startDateTime: string }>;
  events: Array<{ id: string; title: string; eventType: string; startDateTime: string; status: string; location?: string | null; _count: { attendances: number; checkIns: number; registrations: number } }>;
};

const money = (value: number | string | undefined, currency = 'USD') => {
  const amount = Number(value ?? 0);
  return `${currency} ${Number.isFinite(amount) ? amount.toFixed(2) : '0.00'}`;
};

export const OrganizationWorkspacePage = () => {
  const { organizationId = '' } = useParams();
  const [tab, setTab] = useState<Tab>('overview');
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [eventForm, setEventForm] = useState({ title: '', eventType: 'PROGRAMME', startDateTime: '', location: '' });
  const [saving, setSaving] = useState(false);
  const permissions = useAuthStore((state) => state.user?.permissions ?? []);

  useEffect(() => {
    setError(null);
    Promise.all([
      apiClient.get<Dashboard>(`/api/v2/organizations/${organizationId}/dashboard`),
      apiClient.get<{ memberships: MemberRow[] }>(`/api/v2/organizations/${organizationId}/members`, { params: { take: 100 } }),
    ]).then(([dashboardResponse, membersResponse]) => {
      setDashboard(dashboardResponse.data);
      setMembers(membersResponse.data.memberships ?? []);
    }).catch((cause) => setError(getApiErrorMessage(cause, 'Organisation workspace could not be loaded.')));
  }, [organizationId]);

  const tabItems = useMemo(() => [
    { value: 'overview' as const, label: 'Overview' }, { value: 'members' as const, label: 'Members' },
    { value: 'leadership' as const, label: 'Leadership' }, { value: 'programmes' as const, label: 'Programmes' },
    { value: 'events' as const, label: 'Events' }, { value: 'attendance' as const, label: 'Attendance' },
    { value: 'finance' as const, label: 'Finance' }, { value: 'reports' as const, label: 'Reports' },
  ], []);

  if (error) return <MainLayout><main className="app-page"><p role="alert" className="rounded-md border border-red-200 bg-red-50 p-5 text-red-800">{error}</p></main></MainLayout>;
  if (!dashboard) return <MainLayout><main className="app-page"><p className="text-sm text-gray-500">Loading organisation workspace…</p></main></MainLayout>;

  const { organization: org } = dashboard;
  const schedule = async (event: FormEvent) => {
    event.preventDefault(); setSaving(true); setError(null);
    try {
      await apiClient.post('/api/v2/events', { organizationId, title: eventForm.title.trim(), eventType: eventForm.eventType.trim(), startDateTime: new Date(eventForm.startDateTime).toISOString(), ...(eventForm.location.trim() && { location: eventForm.location.trim() }) });
      const response = await apiClient.get<Dashboard>(`/api/v2/organizations/${organizationId}/dashboard`);
      setDashboard(response.data); setEventForm({ title: '', eventType: 'PROGRAMME', startDateTime: '', location: '' });
    } catch (cause) { setError(getApiErrorMessage(cause, 'The organisation event could not be scheduled.')); }
    finally { setSaving(false); }
  };
  return <MainLayout><main className="app-page">
    <header><p className="page-eyebrow">{org.organizationType} workspace</p><h1 className="mt-2 text-2xl font-medium text-gray-950">{org.name}</h1><p className="mt-2 text-gray-600">{org.description || `${org.shortName} membership, leadership, programmes, events and finance.`}</p></header>
    <Tabs items={tabItems} value={tab} onChange={setTab} label="Organisation workspace sections" />
    {tab === 'overview' && <div className="grid gap-4 md:grid-cols-3">
      <Summary icon={Users} label="Active members" value={dashboard.activeMembers} />
      <Summary icon={Crown} label="Active leaders" value={dashboard.leadership.length} />
      <Summary icon={CircleDollarSign} label="Account balance" value={money(dashboard.financialAccount?.currentBalance, dashboard.financialAccount?.currency)} />
    </div>}
    {tab === 'members' && <Panel title="Members"><Rows empty="No members are registered in this organisation." rows={members.map((row) => ({ key: row.id, primary: `${row.member.firstName} ${row.member.lastName}`, secondary: row.membershipStatus }))} /></Panel>}
    {tab === 'leadership' && <Panel title="Leadership"><Rows empty="No active leadership appointments." rows={dashboard.leadership.map((row) => ({ key: row.id, primary: `${row.member.firstName} ${row.member.lastName}`, secondary: row.position.name }))} /></Panel>}
    {tab === 'programmes' && <Panel title="Programmes">
      {permissions.includes('event:create') && <form onSubmit={schedule} className="mb-5 grid gap-3 rounded-lg bg-gray-50 p-4 sm:grid-cols-2"><FormField required label="Programme title" value={eventForm.title} onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })} /><FormField required label="Programme type" value={eventForm.eventType} onChange={(e) => setEventForm({ ...eventForm, eventType: e.target.value })} /><FormField required type="datetime-local" label="Starts" value={eventForm.startDateTime} onChange={(e) => setEventForm({ ...eventForm, startDateTime: e.target.value })} /><FormField label="Location" value={eventForm.location} onChange={(e) => setEventForm({ ...eventForm, location: e.target.value })} /><button className={primaryBtn} disabled={saving || !eventForm.title.trim() || !eventForm.startDateTime}>{saving ? 'Scheduling…' : 'Schedule programme'}</button></form>}
      <Rows empty="No programmes have been recorded for this organisation." rows={(dashboard.events ?? []).map((event) => ({ key: event.id, primary: event.title, secondary: `${event.eventType.replace(/_/g, ' ')} · ${new Date(event.startDateTime).toLocaleString()} · ${event.status.toLowerCase()}` }))} />
    </Panel>}
    {tab === 'events' && <Panel title="Organisation events"><Rows empty="No organisation events." rows={(dashboard.events ?? []).map((event) => ({ key: event.id, primary: event.title, secondary: `${new Date(event.startDateTime).toLocaleString()}${event.location ? ` · ${event.location}` : ''}` }))} /></Panel>}
    {tab === 'attendance' && <Panel title="Attendance"><div className="divide-y divide-gray-200">{(dashboard.events ?? []).length ? (dashboard.events ?? []).map((event) => <div key={event.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><span><b className="block text-gray-900">{event.title}</b><small className="text-gray-500">{event._count.attendances} attendance records · {event._count.checkIns} check-ins · {event._count.registrations} registrations</small></span><span className="flex gap-2"><Link className="text-sm font-semibold text-primary-700 hover:underline" to={`/events/${event.id}/checkin`}>Check-in</Link><Link className="text-sm font-semibold text-primary-700 hover:underline" to={`/events/${event.id}/registrations`}>Registrations</Link></span></div>) : <p className="text-sm text-gray-500">Schedule an organisation event before recording attendance.</p>}</div></Panel>}
    {tab === 'finance' && <Panel title="Finance"><p className="text-sm text-gray-600">This organisation's account is isolated from the Circuit, Section and other organisations.</p><Link className="mt-4 inline-flex h-10 items-center rounded-md bg-primary-600 px-4 text-sm font-medium text-white" to={`/organizations/${organizationId}/finance`}>Open finance workspace</Link></Panel>}
    {tab === 'reports' && <div className="space-y-4"><div className="grid gap-4 sm:grid-cols-3"><Summary icon={Users} label="Active members" value={dashboard.activeMembers} /><Summary icon={Crown} label="Leadership appointments" value={dashboard.leadership.length} /><Summary icon={CircleDollarSign} label="Events recorded" value={(dashboard.events ?? []).length} /></div><Panel title="Operational report links"><div className="flex flex-wrap gap-3"><Link className={primaryBtn} to={`/organizations/${organizationId}/finance`}>Financial report</Link><Link className={primaryBtn} to={`/documents?scopeType=ORGANIZATION&scopeId=${encodeURIComponent(organizationId)}`}>Organisation documents</Link></div></Panel></div>}
  </main></MainLayout>;
};

const Summary = ({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string | number }) => <article className="rounded-card border border-gray-300 bg-white p-5 shadow-card"><Icon className="h-5 w-5 text-primary-700" /><p className="mt-4 text-sm text-gray-500">{label}</p><p className="mt-1 text-2xl font-semibold text-gray-950">{value}</p></article>;
const Panel = ({ title, children }: { title: string; children: ReactNode }) => <section className="rounded-card border border-gray-300 bg-white p-5 shadow-card"><h2 className="text-lg font-medium text-gray-950">{title}</h2><div className="mt-4">{children}</div></section>;
const Rows = ({ rows, empty }: { rows: Array<{ key: string; primary: string; secondary: string }>; empty: string }) => rows.length ? <div className="divide-y divide-gray-200">{rows.map((row) => <div className="flex items-center justify-between gap-3 py-3" key={row.key}><span className="font-medium text-gray-900">{row.primary}</span><span className="text-sm text-gray-500">{row.secondary}</span></div>)}</div> : <p className="text-sm text-gray-500">{empty}</p>;
