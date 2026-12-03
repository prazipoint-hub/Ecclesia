import { Link } from 'react-router-dom';
import { Building2, FileText, Layers3, ShieldCheck } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { MainLayout } from '@/components/Layout/MainLayout';
import { useOrganizationStore, type OrganizationScope } from '@/stores/organizationStore';
import { useAuthStore } from '@stores/authStore';
import { ScopeBadge } from '@/components/hierarchy/ScopeBadge';
import { PageHeader, SectionHeading } from '@/components/common/PageHeader';
import { MetricCard } from '@/components/common/MetricCard';
import { Button } from '@/components/common/Button';
import type { HierarchyDashboard } from '@/types/reports';
import { apiClient } from '@/utils/api';
import { ErrorBlock, LoadingBlock } from '@/pages/account/shared';

type WorkspaceView = 'dashboard' | 'structure' | 'committees' | 'management';

const titleFor = (scope: OrganizationScope, view: WorkspaceView) => {
  const scopeName = `${scope.charAt(0)}${scope.slice(1).toLowerCase()}`;
  if (view === 'structure') return `${scopeName} structure`;
  if (view === 'committees') return `${scopeName} committees`;
  if (view === 'management') return `${scopeName} administration`;
  return `${scopeName} dashboard`;
};

export const ScopeWorkspacePage = ({
  scope,
  view = 'dashboard',
}: {
  scope: OrganizationScope;
  view?: WorkspaceView;
}) => {
  const { units, selectedUnitId, setScope, setSelectedUnitId, getSbusForScope } =
    useOrganizationStore();
  const selected =
    units.find((unit) => unit.id === selectedUnitId && unit.type === scope) ??
    units.find((unit) => unit.type === scope);
  const sbus = selected ? getSbusForScope(selected.id) : [];
  const scopePath = scope.toLowerCase();
  const permissions = useAuthStore((state) => state.user?.organizationContexts.find((context) => context.roleId === state.currentContextId)?.permissions ?? state.user?.permissions) ?? [];
  const can = (...required: string[]) => required.some((permission) => permissions.includes(permission));
  const canRollUp = permissions.includes('report:view:all_churches') && scope !== 'SECTION';
  const hierarchy = useQuery({
    queryKey: ['scope-workspace', 'hierarchy', scope],
    enabled: canRollUp && (scope === 'DISTRICT' || scope === 'CONFERENCE' || scope === 'CIRCUIT'),
    retry: false,
    queryFn: async () => (await apiClient.get<HierarchyDashboard>(`/api/v2/reports/dashboards/hierarchy/${scope.toLowerCase()}`)).data,
  });
  const attention = (hierarchy.data?.churches ?? []).filter((church) => church.activeMembers === 0 || church.eventsLast30Days === 0);
  const sectionActions = selected && scope === 'SECTION' ? [
    { label: 'Overview', detail: 'Section dashboard and current scope', to: '/section' },
    ...(can('member:view') ? [{ label: 'Members', detail: 'Find and maintain section members', to: '/members/search' }] : []),
    ...(can('leadership:appointment:view', 'leadership:appointment:manage', 'leadership:appointment:approve') ? [{ label: 'Leadership', detail: 'Appointments, terms and history', to: '/leadership/register' }] : []),
    ...(can('section_finance:view') ? [{ label: 'Finance', detail: 'Balances and scoped finance controls', to: `/sections/${selected.id}/finance` }] : []),
    ...(can('section_receipt:create') ? [{ label: 'POS', detail: 'Record a payment and issue its receipt', to: `/sections/${selected.id}/finance#receipts` }] : []),
    ...(can('section_expenditure:create', 'section_expenditure:approve') ? [{ label: 'Expenditure', detail: 'Submit and approve section spending', to: `/sections/${selected.id}/finance#expenditure` }] : []),
    ...(can('document:view', 'document:manage') ? [{ label: 'Documents', detail: 'Files held in this section scope', to: `/documents?scopeType=SECTION&scopeId=${encodeURIComponent(selected.id)}` }] : []),
    ...(can('section_audit:view', 'section_audit:manage') ? [{ label: 'Audits', detail: 'Half-year audit cycles and findings', to: `/sections/${selected.id}/audits` }] : []),
    ...(permissions.some((permission) => permission.startsWith('report:') || permission.startsWith('reports:')) ? [{ label: 'Reports', detail: 'Administrative and financial reports', to: '/section/reports' }] : []),
  ] : [];

  const selectWorkspace = () => {
    if (selected) setSelectedUnitId(selected.id);
    setScope(scope);
  };

  return (
    <MainLayout>
      <div className="app-page">
        <PageHeader
          title={titleFor(scope, view)}
          description={`${selected?.displayName ?? `Choose a ${scope.toLowerCase()} workspace`}. Review operational activity, governance and reporting for this scope.`}
          breadcrumbs={[{ label: 'Overview', to: `/${scopePath}` }, { label: scope.charAt(0) + scope.slice(1).toLowerCase() }]}
          actions={<Button onClick={selectWorkspace}>Use this workspace</Button>}
        >
          <div className="mt-3"><ScopeBadge type={scope} /></div>
        </PageHeader>
        {view === 'structure' ? (
          <section className="rounded-card border border-gray-300 bg-white p-6 shadow-card">
            <SectionHeading title="Available workspaces" description="Choose the organisational unit you want to operate in." />
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {units
                .filter((unit) => unit.type !== 'SECTION')
                .map((unit) => (
                  <button
                    key={unit.id}
                    type="button"
                    onClick={() => setSelectedUnitId(unit.id)}
                    className={`rounded-md border p-4 text-left transition-colors ${unit.id === selectedUnitId ? 'border-primary-300 bg-primary-50 shadow-sm' : 'border-gray-200 hover:border-primary-200 hover:bg-primary-50/40'}`}
                  >
                    <p className="font-medium text-gray-900">{unit.displayName}</p>
                    <p className="mt-1 text-sm text-gray-500">{unit.type}</p>
                  </button>
                ))}
            </div>
          </section>
        ) : view === 'committees' ? (
          <section className="rounded-card border border-gray-300 bg-white p-6 shadow-card">
            <div className="flex items-center gap-3">
              <Layers3 className="h-5 w-5 text-primary-600" />
              <h2 className="text-lg font-medium text-gray-900">Committee workspace</h2>
            </div>
            <p className="mt-3 text-gray-600">
              Committee record management is not enabled in this deployment yet. The navigation
              remains available so existing oversight pages do not lead to a missing route.
            </p>
            <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
              No committee create, edit, or delete control is shown until the corresponding server
              API is available.
            </p>
          </section>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-3">
              <MetricCard
                label="Current workspace"
                value={selected?.displayName ?? 'Not selected'}
                icon={Building2}
              />
              <MetricCard label="Sub-unit dashboards" value={String(sbus.length)} context="Available in this scope" icon={Layers3} />
              <MetricCard label="Reporting" value="Available" context="Live scoped reports" icon={FileText} />
            </div>
            <section className="rounded-card border border-gray-300 bg-white p-6 shadow-card">
              <SectionHeading title="Workspace actions" description="Open the operational areas available for this scope." action={<ShieldCheck className="h-5 w-5 text-primary-600" />} />
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {sectionActions.map((action) => <Link key={action.label} to={action.to} className="rounded-md border border-gray-200 p-4 transition-colors hover:border-primary-300 hover:bg-primary-50"><p className="font-medium text-gray-900">{action.label}</p><p className="mt-1 text-sm text-gray-500">{action.detail}</p></Link>)}
                {sbus.map((sbu) => (
                  <Link
                    key={sbu.id}
                    to={`/${scopePath}/sbus/${sbu.id}`}
                    className="rounded-md border border-gray-200 p-4 transition-colors hover:border-primary-300 hover:bg-primary-50"
                  >
                    <p className="font-medium text-gray-900">{sbu.name}</p>
                    <p className="mt-1 text-sm text-gray-500">Open SBU dashboard</p>
                  </Link>
                ))}
                {scope !== 'SECTION' && <Link
                  to={`/${scopePath}/reports`}
                  className="rounded-md border border-gray-200 p-4 transition-colors hover:border-primary-300 hover:bg-primary-50"
                >
                  <p className="font-medium text-gray-900">Reports</p>
                  <p className="mt-1 text-sm text-gray-500">Generate administrative reports</p>
                </Link>}
                {selected && scope === 'CIRCUIT' && (
                  <Link
                    to={`/${scope === 'CIRCUIT' ? 'circuits' : 'sections'}/${selected.id}/finance`}
                    className="rounded-md border border-gray-200 p-4 transition-colors hover:border-primary-300 hover:bg-primary-50"
                  >
                    <p className="font-medium text-gray-900">Finance workspace</p>
                    <p className="mt-1 text-sm text-gray-500">Receipts, expenditure approvals and balances</p>
                  </Link>
                )}
                {canRollUp && (
                  <Link
                    to="/dashboard/hierarchy"
                    className="rounded-md border border-gray-200 p-4 transition-colors hover:border-primary-300 hover:bg-primary-50"
                  >
                    <p className="font-medium text-gray-900">Church roll-up</p>
                    <p className="mt-1 text-sm text-gray-500">Member and attendance counts by church</p>
                  </Link>
                )}
              </div>
            </section>
            {canRollUp && (scope === 'DISTRICT' || scope === 'CONFERENCE' || scope === 'CIRCUIT') && (
              <section className="rounded-card border border-gray-300 bg-white p-6 shadow-card">
                <SectionHeading title="Operational oversight" description="Live membership and activity data from the subordinate churches in this workspace." />
                {hierarchy.isLoading ? <div className="mt-4"><LoadingBlock label="Loading hierarchy oversight…" /></div> : hierarchy.error ? <div className="mt-4"><ErrorBlock error={hierarchy.error} onRetry={() => void hierarchy.refetch()} /></div> : hierarchy.data && <div className="mt-4 space-y-5">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <Link to="/dashboard/hierarchy"><MetricCard label="Churches" value={hierarchy.data.totals.churches} context="Open detailed roll-up" icon={Building2} /></Link>
                    <Link to="/dashboard/hierarchy"><MetricCard label="Active members" value={hierarchy.data.totals.activeMembers.toLocaleString()} context="Across this hierarchy" icon={Layers3} /></Link>
                    <Link to="/dashboard/hierarchy"><MetricCard label="Attendance, 30 days" value={hierarchy.data.totals.attendanceLast30Days.toLocaleString()} context="Recorded attendances" icon={FileText} /></Link>
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-900">Attention required</h3>
                    {!attention.length ? <p className="mt-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">No inactivity or missing-member conditions are currently detectable.</p> : <ul className="mt-2 divide-y divide-gray-100 rounded-xl border border-amber-200 bg-amber-50/40">{attention.map((church) => <li key={church.churchId} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm"><span className="font-medium text-gray-900">{church.name}</span><span className="text-amber-800">{church.activeMembers === 0 ? 'No active members recorded' : 'No events recorded in the last 30 days'}</span></li>)}</ul>}
                  </div>
                  <div className="overflow-x-auto rounded-xl border border-gray-200"><table className="min-w-full text-sm"><thead className="bg-gray-50 text-left text-xs uppercase text-gray-500"><tr><th className="px-4 py-3">Church</th><th className="px-4 py-3">Circuit</th><th className="px-4 py-3">Members</th><th className="px-4 py-3">Events (30d)</th><th className="px-4 py-3">Attendance (30d)</th></tr></thead><tbody className="divide-y divide-gray-100">{hierarchy.data.churches.map((church) => <tr key={church.churchId}><td className="px-4 py-3 font-medium text-gray-900">{church.name}</td><td className="px-4 py-3 text-gray-600">{church.circuit ?? '—'}</td><td className="px-4 py-3">{church.activeMembers}</td><td className="px-4 py-3">{church.eventsLast30Days}</td><td className="px-4 py-3">{church.attendanceLast30Days}</td></tr>)}</tbody></table></div>
                </div>}
              </section>
            )}
          </>
        )}
      </div>
    </MainLayout>
  );
};
