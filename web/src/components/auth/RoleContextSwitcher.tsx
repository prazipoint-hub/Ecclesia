import { ChevronDown, Briefcase } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@stores/authStore';
import { useRoleAware } from '@stores/roleAwareStore';
import type { OrganizationLevel } from '@/types/auth';
import { workspaceLanding } from '@/utils/workspace';

const levelLabels: Record<OrganizationLevel, string> = {
  'CONFERENCE': 'Conference',
  'DISTRICT': 'District',
  'CIRCUIT': 'Circuit',
  'SECTION': 'Section',
  'CHURCH': 'Church',
  'ORGANIZATION': 'Organisation',
  'COMMITTEE': 'Committee',
};

const roleLabels: Record<string, string> = {
  'CONFERENCE_LEADER': 'Conference Leader',
  'DISTRICT_LEADER': 'District Leader',
  'DISTRICT_ORGANIZATION_LEADER': 'District Organization Leader',
  'CIRCUIT_LEADER': 'Circuit Leader',
  'CIRCUIT_ORGANIZATION_LEADER': 'Circuit Organization Leader',
  'SECTION_LEADER': 'Section Leader',
  'MEMBER': 'Member',
};

export const RoleContextSwitcher = () => {
  const { user, switchContext, currentContextId } = useAuthStore();
  const { getCurrentContext } = useRoleAware();
  const [isOpen, setIsOpen] = useState(false);
  const navigate = useNavigate();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setIsOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  if (!user || user.organizationContexts.length === 0) {
    return null;
  }

  const currentContext = getCurrentContext();
  if (!currentContext) return null;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        className="flex h-[42px] max-w-60 items-center gap-2 rounded-[10px] border border-gray-300 bg-white px-3 text-sm hover:border-primary-200 hover:bg-primary-50"
      >
        <Briefcase className="h-4 w-4 shrink-0 text-primary-700" />
        <div className="min-w-0 text-left">
          <div className="truncate text-[10px] font-semibold uppercase tracking-[0.08em] text-gray-500">{currentContext.organizationName}</div>
          <div className="truncate text-[12px] font-semibold text-gray-900">{roleLabels[currentContext.role] || currentContext.role}</div>
        </div>
        <ChevronDown className="h-4 w-4 text-gray-500" />
      </button>

      {isOpen && (
        <div role="listbox" className="absolute right-0 top-full z-50 mt-2 w-80 rounded-xl border border-gray-200 bg-white p-1.5 shadow-menu">
          <div className="border-b border-gray-100 px-4 py-2">
            <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-gray-500">Switch appointment</p>
          </div>
          <div className="max-h-80 space-y-1 overflow-y-auto px-1 py-1">
            {user.organizationContexts.map((context) => (
              <button
                key={context.roleId}
                type="button"
                role="option"
                aria-selected={currentContextId === context.roleId}
                onClick={() => {
                  switchContext(context.roleId);
                  navigate(workspaceLanding(context));
                  setIsOpen(false);
                }}
                className={`flex min-h-14 w-full flex-col gap-1 rounded-lg px-3 py-2 text-left text-sm transition ${
                  currentContextId === context.roleId
                    ? 'bg-primary-50'
                    : 'hover:bg-gray-50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium text-gray-900">{roleLabels[context.role] || context.role}</span>
                  <span className="text-xs uppercase tracking-wide text-gray-500">{levelLabels[context.organizationLevel]}</span>
                </div>
                <span className="text-xs text-gray-600">{context.organizationName}</span>
                {currentContextId === context.roleId && <span className="text-xs font-semibold text-primary-700">Current appointment</span>}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
