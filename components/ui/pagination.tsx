'use client';

import { useEffect } from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { PAGE_SIZE_OPTIONS } from '@/hooks/use-pagination';
import { cn } from '@/lib/utils';

type PaginationProps = {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  className?: string;
};

/** Footer pager for tables. Place it directly under the <table>, inside the card. */
export function Pagination({ page, pageSize, total, onPageChange, onPageSizeChange, className }: PaginationProps) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  // If rows were removed (or filters changed) and the current page no longer exists, step back.
  useEffect(() => {
    if (page > pageCount) onPageChange(pageCount);
  }, [page, pageCount, onPageChange]);

  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  const atStart = page <= 1;
  const atEnd = page >= pageCount;

  const navBtn =
    'inline-flex h-8 w-8 items-center justify-center rounded-md border border-black/10 bg-white text-black/60 hover:bg-black/[0.03] hover:text-ink disabled:opacity-40 disabled:pointer-events-none';

  return (
    <div
      className={cn(
        'flex flex-col gap-3 border-t border-black/[0.06] px-4 py-3 text-xs text-black/50 sm:flex-row sm:items-center sm:justify-between',
        className,
      )}
    >
      <div className="flex items-center gap-3">
        <span>
          {total === 0 ? 'No records' : `Showing ${from}–${to} of ${total}`}
        </span>
        {onPageSizeChange && (
          <label className="flex items-center gap-1.5">
            <span>Rows</span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="h-8 rounded-md border border-black/10 bg-white px-2 text-xs text-ink"
            >
              {PAGE_SIZE_OPTIONS.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        <button type="button" className={navBtn} onClick={() => onPageChange(1)} disabled={atStart} title="First page">
          <ChevronsLeft size={15} />
        </button>
        <button
          type="button"
          className={navBtn}
          onClick={() => onPageChange(page - 1)}
          disabled={atStart}
          title="Previous page"
        >
          <ChevronLeft size={15} />
        </button>
        <span className="px-2 text-ink">
          Page {Math.min(page, pageCount)} of {pageCount}
        </span>
        <button
          type="button"
          className={navBtn}
          onClick={() => onPageChange(page + 1)}
          disabled={atEnd}
          title="Next page"
        >
          <ChevronRight size={15} />
        </button>
        <button
          type="button"
          className={navBtn}
          onClick={() => onPageChange(pageCount)}
          disabled={atEnd}
          title="Last page"
        >
          <ChevronsRight size={15} />
        </button>
      </div>
    </div>
  );
}
