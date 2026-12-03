import { ChevronDown, LogOut, Menu, PanelLeftClose, PanelLeftOpen, Search, Settings, UserRound } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher';
import { useAuthStore } from '@stores/authStore';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { OrganizationSwitcher } from '@/components/hierarchy/OrganizationSwitcher';
import { RoleContextSwitcher } from '@/components/auth/RoleContextSwitcher';

interface HeaderProps {
  onMenuClick: () => void;
  sidebarCollapsed: boolean;
  onSidebarToggle: () => void;
}

const routeLabel = (part: string) => part
  .replace(/-/g, ' ')
  .replace(/\b\w/g, (letter) => letter.toUpperCase());

export const Header = ({ onMenuClick, sidebarCollapsed, onSidebarToggle }: HeaderProps) => {
  const [showUserMenu, setShowUserMenu] = useState(false);
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();
  const userMenuRef = useRef<HTMLDivElement>(null);

  const breadcrumb = useMemo(() => {
    // UUIDs and Prisma CUIDs are implementation details, not useful
    // breadcrumbs. Keep readable slugs while suppressing long opaque IDs.
    const parts = location.pathname.split('/').filter(Boolean).filter((part) => !/^[a-z0-9-]{20,}$/i.test(part));
    return parts.length ? parts.slice(-2).map(routeLabel).join(' / ') : 'Dashboard';
  }, [location.pathname]);

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) setShowUserMenu(false);
    };
    const escape = (event: KeyboardEvent) => event.key === 'Escape' && setShowUserMenu(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', escape);
    };
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/auth/login');
  };

  return (
    <header className={`sticky top-0 z-30 border-b border-gray-200 bg-white/95 backdrop-blur-sm transition-[margin] duration-200 ease-product ${sidebarCollapsed ? 'lg:ml-[76px]' : 'lg:ml-[252px]'}`}>
      <div className="flex h-[var(--topbar-height)] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            onClick={onMenuClick}
            className="icon-button lg:hidden"
            aria-label={t('header.toggleMenu')}
          >
            <Menu className="h-[18px] w-[18px]" />
          </button>
          <button
            type="button"
            className="icon-button hidden lg:inline-flex"
            onClick={onSidebarToggle}
            aria-label={sidebarCollapsed ? 'Expand navigation' : 'Collapse navigation'}
            title={sidebarCollapsed ? 'Expand navigation' : 'Collapse navigation'}
          >
            {sidebarCollapsed ? <PanelLeftOpen className="h-[18px] w-[18px]" /> : <PanelLeftClose className="h-[18px] w-[18px]" />}
          </button>
          <div className="hidden min-w-0 border-l border-gray-200 pl-3 md:block">
            <p className="truncate text-[11px] font-semibold uppercase tracking-[0.08em] text-gray-400">Workspace</p>
            <p className="truncate text-sm font-semibold text-gray-800">{breadcrumb}</p>
          </div>
          <div className="hidden xl:block"><OrganizationSwitcher /></div>
          <button
            type="button"
            onClick={() => navigate('/members/search')}
            className="ml-2 hidden h-[42px] min-w-56 items-center gap-2 rounded-[10px] border border-gray-300 bg-gray-50 px-3 text-left text-gray-400 hover:border-gray-300 hover:bg-white 2xl:flex"
            aria-label="Search members and records"
          >
            <Search className="h-4 w-4" />
            <span className="flex-1 text-[13px]">Search records</span>
            <kbd className="rounded border border-gray-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-gray-400">/</kbd>
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <div className="hidden md:block">
            <RoleContextSwitcher />
          </div>
          <div className="hidden sm:block"><LanguageSwitcher /></div>
          <NotificationBell />
          <div className="relative" ref={userMenuRef}>
            <button
              onClick={() => setShowUserMenu((prev) => !prev)}
              className="flex h-[42px] items-center gap-2 rounded-[10px] border border-transparent px-1.5 hover:border-gray-200 hover:bg-gray-50 sm:px-2"
              aria-expanded={showUserMenu}
              aria-haspopup="menu"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-700 text-xs font-semibold text-white ring-2 ring-primary-100">
                {user?.firstName?.charAt(0) || 'U'}
              </div>
              <span className="hidden text-left sm:block">
                <span className="block max-w-36 truncate text-[13px] font-semibold text-gray-800">{user?.firstName} {user?.lastName}</span>
                <span className="block max-w-36 truncate text-[10px] text-gray-500">{user?.email}</span>
              </span>
              <ChevronDown className="hidden h-3.5 w-3.5 text-gray-400 sm:block" />
            </button>

            {showUserMenu && (
              <div role="menu" className="absolute right-0 mt-2 w-60 overflow-hidden rounded-xl border border-gray-200 bg-white p-1.5 shadow-menu">
                <div className="border-b border-gray-100 px-2.5 py-2.5 sm:hidden">
                  <p className="font-semibold text-gray-900">{user?.firstName} {user?.lastName}</p>
                  <p className="mt-0.5 truncate text-xs text-gray-500">{user?.email}</p>
                </div>
                <button
                  type="button"
                  onClick={() => { setShowUserMenu(false); navigate('/my-account'); }}
                  className="flex min-h-10 w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[13px] font-medium text-gray-700 hover:bg-gray-50"
                >
                  <UserRound className="h-4 w-4" />
                  My account
                </button>
                <button
                  type="button"
                  onClick={() => { setShowUserMenu(false); navigate('/settings'); }}
                  className="flex min-h-10 w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[13px] font-medium text-gray-700 hover:bg-gray-50"
                >
                  <Settings className="h-4 w-4" />
                  {t('header.settings')}
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex min-h-10 w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[13px] font-medium text-red-600 hover:bg-red-50"
                >
                  <LogOut className="h-4 w-4" />
                  {t('header.logout')}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
