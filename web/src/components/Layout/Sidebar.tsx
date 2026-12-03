import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { LucideIcon } from 'lucide-react';
import { BarChart3, Boxes, Church, HelpCircle, Coins, FileCheck2, BookOpen, Building2, CalendarDays, CheckCircle2, ChevronRight, FileText, Heart, HeartHandshake, Home, Landmark, Layers3, Mail, Megaphone, Code2, Database, PanelLeftClose, ScrollText, Search, Settings, Shield, SlidersHorizontal, UserCog, Upload, UserCircle, UserPlus, Users, UsersRound, X} from 'lucide-react';
import { useAuthStore } from '@stores/authStore';
import { useOrganizationStore } from '@stores/organizationStore';
import { readPreview } from '@/utils/preview';

interface SidebarProps { isOpen: boolean; onClose: () => void; collapsed?: boolean; onCollapse?: () => void; }
const item = (name: string, href: string, icon: LucideIcon) => ({ name, href, icon });

export const Sidebar = ({ isOpen, onClose, collapsed = false, onCollapse = () => undefined }: SidebarProps) => {
  const location = useLocation();
  const { t } = useTranslation();
  const { scope, selectedUnitId, getSbusForScope } = useOrganizationStore();
  const activeContext = useAuthStore((state) => state.user?.organizationContexts.find((context) => context.roleId === state.currentContextId));
  const permissions = useAuthStore((state) => state.user?.organizationContexts.find((context) => context.roleId === state.currentContextId)?.permissions ?? state.user?.permissions) ?? [];
  const user = useAuthStore((state) => state.user);
  const isPreview = Boolean(readPreview());
  const any = (...names: string[]) => names.some((name) => permissions.includes(name));
  const effectiveScope = activeContext && ['CONFERENCE', 'DISTRICT', 'CIRCUIT', 'SECTION'].includes(activeContext.organizationLevel)
    ? activeContext.organizationLevel as typeof scope
    : scope;
  const scopePrefix = effectiveScope.toLowerCase();
  const isOrganisationWorkspace = activeContext?.organizationLevel === 'ORGANIZATION';
  const isSectionWorkspace = activeContext?.organizationLevel === 'SECTION';
  const workspaceHome = isOrganisationWorkspace ? `/organizations/${activeContext.organizationId}` : `/${scopePrefix}`;
  const overview = [
    item(t('nav.dashboard'), workspaceHome, Home),
    item('My Work', '/my-work', CheckCircle2),
    ...(!isPreview ? [item(t('nav.myAccount'), '/my-account', UserCircle), item('My appointments', '/my-account/contexts', UsersRound), item(t('nav.give'), '/give', Heart)] : []),
  ];
  const people = [
    ...(effectiveScope === 'CONFERENCE' ? [item(t('nav.districts'), '/conference/districts', Building2)] : []),
    ...(effectiveScope === 'DISTRICT' ? [item(t('nav.circuits'), '/district/circuits', Building2)] : []),
    ...(permissions.includes('member:view') ? [item(t('nav.members'), '/members', Users)] : []),
    ...(permissions.includes('member:view') ? [item(t('nav.directory'), '/members/search', Search)] : []),
    ...(permissions.includes('member:import') ? [item(t('nav.importMembers'), '/members/import', Upload)] : []),
    ...(permissions.includes('member:import') ? [item('Import (checked first)', '/members/import-jobs', Upload)] : []),
    ...(['leadership:appointment:view', 'leadership:appointment:manage', 'leadership:appointment:approve', 'leadership:import'].some((p) => permissions.includes(p)) ? [item('Leadership register', '/leadership/register', UsersRound)] : []),
    ...(['circuit:view', 'circuit:register', 'circuit:onboard'].some((p) => permissions.includes(p)) ? [item('Circuits and onboarding', '/circuits', Building2)] : []),
    ...(permissions.includes('visitor:view') ? [item(t('nav.visitors'), '/visitors', UserPlus)] : []),
    ...(permissions.includes('leadership:term:manage') ? [item(t('nav.leadership'), '/leadership', UsersRound)] : []),
  ];
  const hasPastoralRead = permissions.some((permission) => permission.startsWith('pastoral:') && permission.endsWith(':view'));
  const hasEventRead = any('event:view', 'event:view:all', 'attendance:view', 'attendance:analytics:view');
  const hasCommitteeRead = any('committee:view', 'committee:view:all');
  const ministry = [
    ...(hasPastoralRead ? [item(t('nav.pastoralCare'), '/pastoral', HeartHandshake)] : []),
    ...(permissions.includes('pastoral:dashboard:view') ? [item(t('nav.careDashboard'), '/pastoral/dashboard', HeartHandshake)] : []),
    ...(permissions.includes('pastoral:visit:view') ? [item(t('nav.visits'), '/pastoral/visits', HeartHandshake)] : []),
    ...(permissions.includes('pastoral:followup:view') ? [item(t('nav.followUps'), '/pastoral/followups', HeartHandshake)] : []),
    ...(any('pastoral:prayer:view', 'pastoral:prayer:manage') ? [item(t('nav.prayer'), '/pastoral/prayer', HeartHandshake)] : []),
    ...(hasEventRead ? [item(t('nav.events'), '/events', CalendarDays), item(t('nav.upcomingEvents'), '/events/upcoming', CalendarDays)] : []),
    ...(any('event:attendance:manage', 'attendance:manage') ? [item(t('nav.eventCheckIn'), '/events/scan', CalendarDays)] : []),
    ...(permissions.includes('attendance:analytics:view') ? [item(t('nav.attendanceAnalytics'), '/events/analytics', BarChart3)] : []),
    ...(permissions.includes('absence:followup:manage') ? [item(t('nav.absenceFollowUp'), '/events/absences', CalendarDays)] : []),
    ...(hasCommitteeRead ? [item(t('nav.committees'), `/${scopePrefix}/committees`, Layers3)] : []),
    ...(permissions.some((permission) => permission.startsWith('organization_finance:') || permission === 'organization:view') ? [item('Organisations', '/organizations', Church)] : []),
    ...getSbusForScope(selectedUnitId).map((sbu) => item(sbu.name, `/${scopePrefix}/sbus/${sbu.id}`, Building2)),
  ];
  const hasFinanceRead = permissions.includes('finance:view') || permissions.some((permission) => /^(organization|section)_finance:.*view/.test(permission));
  const finance = [
    ...(permissions.includes('finance:view') ? [item('Finance Operations', '/finance/operations', BarChart3), item(t('nav.finance'), '/finance', BarChart3)] : []),
    ...(isOrganisationWorkspace && hasFinanceRead ? [item('Organisation finance', workspaceHome, BarChart3)] : []),
    ...(isSectionWorkspace && hasFinanceRead ? [item('Section finance', `/sections/${activeContext.organizationId}/finance`, BarChart3)] : []),
    ...(permissions.includes('finance:view') ? [item(t('nav.accounts'), '/finance/accounts', BookOpen), item(t('nav.journals'), '/finance/journals', FileText), item(t('nav.budgets'), '/finance/budgets', BarChart3), item(t('nav.financeReports'), '/finance/reports', FileText)] : []),
  ];
  const hasReports = permissions.some((permission) => permission.startsWith('report:') || permission.startsWith('reports:'));
  const insights = [
    ...(hasReports ? [item(t('nav.reports'), `/${scopePrefix}/reports`, FileText), item(t('nav.reportCatalog'), '/reports', FileText), item(t('nav.savedReports'), '/reports/saved', FileText), item(t('nav.churchDashboard'), '/dashboard/church', BarChart3)] : []),
    ...(permissions.includes('report:view:all_churches') ? [item(t('nav.hierarchyDashboard'), '/dashboard/hierarchy', BarChart3)] : []),
  ];
  const administration = [
    ...(permissions.includes('notification:broadcast:create') ? [item(t('nav.broadcasts'), '/admin/broadcasts', Megaphone)] : []),
    ...(permissions.includes('notification:template:manage') ? [item(t('nav.templates'), '/admin/templates', Mail)] : []),
    ...(permissions.includes('admin:role:manage') ? [item(t('nav.roles'), '/admin/roles', Shield)] : []),
    ...(permissions.includes('access:assign') || permissions.includes('access:assign:global') ? [item('Access by unit', '/admin/access', Shield)] : []),
    ...(permissions.includes('admin:user:manage') ? [item(t('nav.users'), '/admin/users', UserCog)] : []),
    ...(permissions.includes('admin:settings:manage') ? [item(t('nav.systemSettings'), '/admin/settings', SlidersHorizontal)] : []),
    ...(permissions.includes('admin:audit:view') ? [item(t('nav.auditLog'), '/admin/audit-log', ScrollText)] : []),
    ...(permissions.includes('admin:retention:manage') ? [item(t('nav.dataRetention'), '/admin/retention', Database)] : []),
    ...(permissions.includes('admin:api:view') ? [item(t('nav.apiReference'), '/admin/api', Code2)] : []),
    ...(permissions.includes('mini_conference:view') ? [item('Mini-Conferences', '/mini-conferences', Landmark)] : []),
    ...(permissions.includes('campaign:manage') ? [item('Campaigns', '/campaigns', Coins)] : []),
    ...(permissions.includes('group:view') ? [item('Small groups', '/groups', UsersRound)] : []),
    ...(permissions.includes('asset:view') ? [item('Assets', '/assets', Boxes)] : []),
    ...(permissions.includes('document:view') ? [item('Documents', '/documents', FileCheck2)] : []),
    ...(!isPreview ? [item(t('nav.settings'), '/settings', Settings)] : []),
  ];
  const groups = [
    { label: 'Overview', items: overview },
    { label: 'People', items: people },
    { label: 'Ministry', items: ministry },
    { label: 'Finance', items: finance },
    { label: 'Insights', items: insights },
    { label: 'Administration', items: administration },
  ].filter((group) => group.items.length > 0);

  return <>
    {isOpen && <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={onClose} />}
    <aside className={`fixed left-0 top-0 z-50 flex h-screen w-[252px] flex-col overflow-hidden bg-navy-900 text-white shadow-[8px_0_30px_rgba(5,20,38,0.08)] transition-[width,transform] duration-200 ease-product lg:translate-x-0 ${collapsed ? 'lg:w-[76px]' : 'lg:w-[252px]'} ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
      <div className={`flex h-[66px] shrink-0 items-center border-b border-white/[0.08] ${collapsed ? 'lg:justify-center lg:px-2' : 'justify-between px-4'}`}>
        <Link to={workspaceHome} className="flex min-w-0 items-center gap-2.5" onClick={onClose} title="Ecclesia">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-white/[0.1] text-white ring-1 ring-white/[0.12]"><Church className="h-[19px] w-[19px]" /></span>
          <span className={`min-w-0 ${collapsed ? 'lg:hidden' : ''}`}>
            <span className="block text-[15px] font-semibold tracking-tight">Ecclesia</span>
            <span className="block truncate text-[10px] font-medium uppercase tracking-[0.12em] text-blue-200/55">UMC Management</span>
          </span>
        </Link>
        <button className="rounded p-1.5 text-gray-400 hover:bg-white/10 hover:text-white lg:hidden" onClick={onClose} aria-label={t('common.close')}><X className="h-4 w-4" /></button>
      </div>
      <nav className={`flex-1 space-y-5 overflow-x-hidden overflow-y-auto py-4 [scrollbar-width:thin] [scrollbar-color:rgba(255,255,255,.14)_transparent] ${collapsed ? 'lg:px-2' : 'px-3'}`} aria-label="Primary navigation">
        {groups.map((group) => <div key={group.label}>
          <p className={`mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-blue-100/35 ${collapsed ? 'lg:hidden' : ''}`}>{group.label}</p>
          <div className="space-y-px">{group.items.map((navItem) => {
            const Icon = navItem.icon;
            const active = location.pathname === navItem.href || (navItem.href !== `/${scopePrefix}` && location.pathname.startsWith(`${navItem.href}/`));
            return <Link key={`${group.label}-${navItem.href}-${navItem.name}`} to={navItem.href} onClick={onClose} title={collapsed ? navItem.name : undefined} aria-current={active ? 'page' : undefined} className={`group relative flex h-[38px] items-center gap-3 rounded-[10px] px-2.5 text-[13px] transition-colors ${collapsed ? 'lg:justify-center lg:px-0' : ''} ${active ? 'bg-white/[0.1] font-semibold text-white' : 'text-blue-100/65 hover:bg-white/[0.06] hover:text-white'}`}>{active && <span className={`absolute left-0 h-5 w-0.5 rounded-r-full bg-blue-300 ${collapsed ? 'lg:-left-2' : ''}`} />}<Icon className={`h-[18px] w-[18px] shrink-0 ${active ? 'text-blue-300' : 'text-blue-100/45 group-hover:text-blue-100/80'}`} /><span className={`min-w-0 flex-1 truncate ${collapsed ? 'lg:hidden' : ''}`}>{navItem.name}</span>{active && <ChevronRight className={`h-3.5 w-3.5 text-blue-100/35 ${collapsed ? 'lg:hidden' : ''}`} />}</Link>;
          })}</div>
        </div>)}
      </nav>
      <div className={`border-t border-white/[0.08] py-3 ${collapsed ? 'lg:px-2' : 'px-3'}`}>
        {!isPreview && <Link to="/settings" title="Help and settings" className={`mb-1 flex h-[38px] items-center gap-3 rounded-[10px] px-2.5 text-[13px] text-blue-100/60 hover:bg-white/[0.06] hover:text-white ${collapsed ? 'lg:justify-center lg:px-0' : ''}`}><HelpCircle className="h-[18px] w-[18px]" /><span className={collapsed ? 'lg:hidden' : ''}>Help & settings</span></Link>}
        <div className={`flex items-center gap-2.5 rounded-[10px] bg-white/[0.04] px-2 py-2 ${collapsed ? 'lg:justify-center lg:bg-transparent lg:px-0' : ''}`}>
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-600 text-xs font-semibold text-white ring-1 ring-white/10">
            {user?.firstName?.charAt(0) || 'U'}
          </div>
          <div className={`min-w-0 flex-1 ${collapsed ? 'lg:hidden' : ''}`}>
            <p className="truncate text-[12px] font-semibold text-white">{user?.firstName ? `${user.firstName} ${user.lastName ?? ''}` : user?.email || 'User'}</p>
            <p className="truncate text-[10px] text-blue-100/45">{activeContext ? `${activeContext.organizationName} workspace` : `${effectiveScope.charAt(0)}${effectiveScope.slice(1).toLowerCase()} workspace`}</p>
          </div>
        </div>
        <button type="button" onClick={onCollapse} className={`mt-2 hidden h-9 w-full items-center gap-2 rounded-[9px] px-2.5 text-xs text-blue-100/45 hover:bg-white/[0.06] hover:text-blue-100 lg:flex ${collapsed ? 'justify-center px-0' : ''}`} aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'} title={collapsed ? 'Expand navigation' : undefined}><PanelLeftClose className={`h-4 w-4 ${collapsed ? 'rotate-180' : ''}`} /><span className={collapsed ? 'hidden' : ''}>Collapse navigation</span></button>
      </div>
    </aside>
  </>;
};
export default Sidebar;
