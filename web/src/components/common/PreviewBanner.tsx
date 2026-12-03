import { Eye } from 'lucide-react';
import { exitPreview, readPreview } from '@/utils/preview';
import { useOrganizationStore } from '@/stores/organizationStore';

export const PreviewBanner = () => {
  const info = readPreview();
  const scopeLabel = useOrganizationStore((state) => state.getCurrentScopeLabel());
  if (!info) return null;
  return (
    <div role="status" className="flex flex-wrap items-center justify-center gap-3 border-b border-primary-200 bg-primary-50 px-4 py-2 text-sm font-semibold text-primary-900">
      <Eye className="h-4 w-4" />
      <span>Previewing: {info.roleName} · {scopeLabel}. Read-only — posting and approvals remain disabled.</span>
      <button type="button" onClick={() => void exitPreview()} className="rounded-[8px] bg-navy-900 px-3 py-1.5 text-white hover:bg-navy-800">Exit preview</button>
    </div>
  );
};
