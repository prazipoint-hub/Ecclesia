import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  page: number;
  pageCount: number;
  total?: number;
  onPageChange: (page: number) => void;
}

export function Pagination({ page, pageCount, total, onPageChange }: PaginationProps) {
  const safeCount = Math.max(pageCount, 1);
  const safePage = Math.min(Math.max(page, 1), safeCount);

  return (
    <nav className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 px-4 py-3" aria-label="Pagination">
      <p className="text-xs font-medium text-gray-500">
        Page <span className="text-gray-900">{safePage}</span> of {safeCount}
        {typeof total === 'number' ? <span className="ml-1 text-gray-400">&middot; {total.toLocaleString()} records</span> : null}
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="icon-button h-9 w-auto gap-1.5 px-3 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40"
          onClick={() => onPageChange(safePage - 1)}
          disabled={safePage <= 1}
        >
          <ChevronLeft size={15} aria-hidden="true" /> Previous
        </button>
        <button
          type="button"
          className="icon-button h-9 w-auto gap-1.5 px-3 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40"
          onClick={() => onPageChange(safePage + 1)}
          disabled={safePage >= safeCount}
        >
          Next <ChevronRight size={15} aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
