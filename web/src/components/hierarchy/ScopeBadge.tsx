import type { ReactNode } from 'react';
import { Building2, Landmark, ShieldCheck, Users } from 'lucide-react';
import type { OrganizationUnit } from '@/types/organization';

export const ScopeBadge = ({ type }: { type: OrganizationUnit['type'] }) => {
  const labels: Record<OrganizationUnit['type'], { label: string; className: string; icon: ReactNode }> = {
    CONFERENCE: {
      label: 'Conference',
      className: 'bg-primary-100 text-primary-800',
      icon: <Landmark className="h-3.5 w-3.5" />,
    },
    DISTRICT: {
      label: 'District',
      className: 'bg-primary-50 text-primary-700',
      icon: <Building2 className="h-3.5 w-3.5" />,
    },
    CIRCUIT: {
      label: 'Circuit',
      className: 'bg-blue-100 text-blue-700',
      icon: <ShieldCheck className="h-3.5 w-3.5" />,
    },
    SECTION: {
      label: 'Section',
      className: 'bg-gray-100 text-gray-700',
      icon: <Users className="h-3.5 w-3.5" />,
    },
  };

  const config = labels[type];

  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${config.className}`}>
      {config.icon}
      {config.label}
    </span>
  );
};
