import { ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useOrganizationStore } from '@/stores/organizationStore';
import type { OrganizationUnit } from '@/types/organization';

export const OrganizationSwitcher = () => {
  const { scope, selectedUnitId, units, setScope, setSelectedUnitId, loadWorkspace } = useOrganizationStore();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const selectedUnit = units.find((unit) => unit.id === selectedUnitId) ?? units[0];

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) setIsOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, []);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const handleSelect = (unit: OrganizationUnit) => {
    setSelectedUnitId(unit.id);
    if (unit.type === 'DISTRICT' || unit.type === 'CIRCUIT') {
      setScope(unit.type === 'DISTRICT' ? 'DISTRICT' : 'CIRCUIT');
    }
    setIsOpen(false);
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        className="flex h-[42px] max-w-64 items-center gap-2 rounded-[10px] border border-gray-300 bg-white px-3 text-left text-sm hover:border-primary-200 hover:bg-primary-50"
      >
        <span className="rounded-md bg-primary-50 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-primary-700">{scope}</span>
        <span className="min-w-0 flex-1 truncate font-semibold text-gray-800">{selectedUnit?.displayName ?? 'Loading workspace…'}</span>
        <ChevronDown className="h-4 w-4 text-gray-500" />
      </button>

      {isOpen && <div role="listbox" className="absolute left-0 top-full z-50 mt-2 w-72 rounded-xl border border-gray-200 bg-white p-2 shadow-menu">
        {units.map((unit) => (
          <button
            type="button"
            role="option"
            aria-selected={selectedUnitId === unit.id}
            key={unit.id}
            onClick={() => handleSelect(unit)}
            className={`flex min-h-11 w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm ${
              selectedUnitId === unit.id ? 'bg-primary-50 text-primary-700' : 'text-gray-700 hover:bg-gray-50'
            }`}
          >
            <span>{unit.displayName}</span>
            <span className="text-xs uppercase tracking-wide text-gray-500">{unit.type}</span>
          </button>
        ))}
      </div>}
    </div>
  );
};
