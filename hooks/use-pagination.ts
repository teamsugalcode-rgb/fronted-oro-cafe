'use client';

import { useCallback, useMemo, useState } from 'react';

export const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const;
export const DEFAULT_PAGE_SIZE = 20;

/** Page + page-size state for server-side pagination. Changing the page size returns to page 1. */
export function usePageState(initialPageSize: number = DEFAULT_PAGE_SIZE) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSizeState] = useState(initialPageSize);

  const setPageSize = useCallback((size: number) => {
    setPageSizeState(size);
    setPage(1);
  }, []);

  const resetPage = useCallback(() => setPage(1), []);

  return { page, setPage, pageSize, setPageSize, resetPage };
}

/** Client-side pagination over an array already loaded in memory. */
export function useClientPagination<T>(items: T[] | undefined, initialPageSize: number = DEFAULT_PAGE_SIZE) {
  const state = usePageState(initialPageSize);
  const list = items ?? [];
  const total = list.length;

  const pageItems = useMemo(() => {
    const start = (state.page - 1) * state.pageSize;
    return list.slice(start, start + state.pageSize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, state.page, state.pageSize]);

  return { ...state, total, pageItems };
}
