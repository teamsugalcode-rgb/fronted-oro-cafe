'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import toast from 'react-hot-toast';
import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell, LoadingPanel } from '@/components/ui/loading-panel';
import { Pagination } from '@/components/ui/pagination';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { useClientPagination } from '@/hooks/use-pagination';
import { apiError, stockCountsApi } from '@/lib/resources';
import { cn, formatCurrency, formatDay, formatNumber } from '@/lib/utils';

export default function CountSheetPage() {
  const { ready } = useRequireAuth('stock_counts.manage');
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const [counted, setCounted] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState('');
  const [dirty, setDirty] = useState(false);

  const { data: count, isLoading } = useQuery({ queryKey: ['stock-count', id], queryFn: () => stockCountsApi.get(id), enabled: ready });

  useEffect(() => {
    if (!count) return;
    setCounted(Object.fromEntries(count.lines.map((l) => [l.stockItemId, l.counted === null ? '' : String(Number(l.counted))])));
    setNotes(count.notes ?? '');
    setDirty(false);
  }, [count]);

  const editable = count?.status === 'DRAFT';

  // Live variance from what's typed, before saving.
  const lines = useMemo(
    () =>
      (count?.lines ?? []).map((l) => {
        const raw = counted[l.stockItemId];
        const c = raw === undefined || raw === '' ? null : Number(raw);
        const variance = c === null ? null : c - Number(l.expected);
        return { ...l, c, variance, value: variance === null ? null : variance * Number(l.unitCost) };
      }),
    [count, counted],
  );
  const pager = useClientPagination(lines, 50);
  const done = lines.filter((l) => l.c !== null);
  const withVariance = done.filter((l) => l.variance !== 0);
  const varianceValue = withVariance.reduce((s, l) => s + (l.value ?? 0), 0);

  const payload = () => ({
    notes,
    lines: lines.map((l) => ({ stockItemId: l.stockItemId, counted: l.c })),
  });

  const save = useMutation({
    mutationFn: () => stockCountsApi.update(id, payload()),
    onSuccess: (c) => {
      qc.setQueryData(['stock-count', id], c);
      toast.success('Draft saved');
    },
    onError: (e) => toast.error(apiError(e)),
  });

  const post = useMutation({
    mutationFn: async () => {
      await stockCountsApi.update(id, payload());
      return stockCountsApi.post(id);
    },
    onSuccess: (c) => {
      qc.setQueryData(['stock-count', id], c);
      qc.invalidateQueries({ queryKey: ['stock-counts'] });
      qc.invalidateQueries({ queryKey: ['stock-items'] });
      toast.success('Count posted to the stock ledger');
    },
    onError: (e) => toast.error(apiError(e)),
  });

  const remove = useMutation({
    mutationFn: () => stockCountsApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['stock-counts'] });
      router.replace('/inventory/counts');
    },
    onError: (e) => toast.error(apiError(e)),
  });

  if (!ready) return <AuthLoadingShell />;

  return (
    <AppShell>
      <Link href="/inventory/counts" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700">
        <ArrowLeft size={16} /> Stock counts
      </Link>
      {isLoading || !count ? (
        <LoadingPanel />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div>
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <h1 className="font-display text-2xl font-bold sm:text-3xl">Stock count</h1>
              <span className={editable ? 'badge-warn' : 'badge-ok'}>{editable ? 'Draft' : 'Posted'}</span>
            </div>
            <p className="mb-5 text-muted">
              {formatDay(count.createdAt)} · {count.type === 'DAILY' ? 'Daily' : 'Full'} count · expected qty from the stock ledger when the count started
            </p>
            <div className="card overflow-x-auto">
              {/* Phones: item and Counted only, with the other figures under the name, so no sideways scrolling to type. */}
              <table className="table-shell min-w-0 sm:min-w-[640px]">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th className="hidden text-right sm:table-cell">Expected</th>
                    <th className="w-40 min-w-[150px]">Counted</th>
                    <th className="hidden text-right sm:table-cell">Variance</th>
                    <th className="hidden text-right sm:table-cell">Value</th>
                  </tr>
                </thead>
                <tbody>
                  {pager.pageItems.map((l) => (
                    <tr key={l.id}>
                      <td className="font-semibold">
                        {l.stockItem.name}
                        <span className="num mt-0.5 block text-xs font-normal text-muted sm:hidden">
                          Expected {formatNumber(l.expected, 3)} {l.stockItem.unit}
                          {!!l.variance && (
                            <span className={cn('block font-semibold', l.variance < 0 ? 'text-danger-600' : 'text-ok-600')}>
                              {l.variance > 0 ? '+' : '−'}{formatNumber(Math.abs(l.variance), 3)} {l.stockItem.unit}
                              {l.value !== null && ` (${formatCurrency(l.value)})`}
                            </span>
                          )}
                        </span>
                      </td>
                      <td className="num hidden text-right text-muted sm:table-cell">{formatNumber(l.expected, 3)} {l.stockItem.unit}</td>
                      <td>
                        {editable ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              className="input num text-right"
                              type="number"
                              inputMode="decimal"
                              min={0}
                              step="any"
                              aria-label={`Counted ${l.stockItem.name}`}
                              value={counted[l.stockItemId] ?? ''}
                              onChange={(e) => {
                                setCounted((c) => ({ ...c, [l.stockItemId]: e.target.value }));
                                setDirty(true);
                              }}
                            />
                            <span className="w-6 text-xs text-muted">{l.stockItem.unit}</span>
                          </div>
                        ) : (
                          <span className="num">{l.c === null ? '—' : `${formatNumber(l.c, 3)} ${l.stockItem.unit}`}</span>
                        )}
                      </td>
                      <td className={cn('num hidden text-right font-semibold sm:table-cell', (l.variance ?? 0) < 0 && 'text-danger-600', (l.variance ?? 0) > 0 && 'text-ok-600')}>
                        {l.variance === null ? '—' : `${l.variance > 0 ? '+' : l.variance < 0 ? '−' : ''}${formatNumber(Math.abs(l.variance), 3)} ${l.variance ? l.stockItem.unit : ''}`}
                      </td>
                      <td className={cn('num hidden text-right sm:table-cell', (l.value ?? 0) < 0 && 'text-danger-600')}>
                        {l.value === null ? '—' : formatCurrency(l.value)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <Pagination page={pager.page} pageSize={pager.pageSize} total={pager.total} onPageChange={pager.setPage} onPageSizeChange={pager.setPageSize} />
            </div>
          </div>

          <aside className="space-y-4">
            <div className="card space-y-2 p-5 text-sm">
              <h2 className="mb-2 font-display text-lg font-bold">Summary</h2>
              <div className="flex justify-between"><span>Items counted</span><span className="num font-semibold">{done.length} of {lines.length}</span></div>
              <div className="flex justify-between"><span>Items with variance</span><span className="num font-semibold">{withVariance.length}</span></div>
              <div className="flex justify-between border-t border-line pt-2">
                <span className="font-semibold">Variance value</span>
                <span className={cn('num font-display text-lg font-bold', varianceValue < 0 && 'text-danger-600')}>{formatCurrency(varianceValue)}</span>
              </div>
            </div>
            <div className="card p-5">
              <label className="label" htmlFor="count-notes">Notes</label>
              <textarea
                id="count-notes"
                className="input min-h-[90px]"
                value={notes}
                disabled={!editable}
                onChange={(e) => {
                  setNotes(e.target.value);
                  setDirty(true);
                }}
                placeholder="e.g. 2 cups crushed in delivery"
              />
              {editable && (
                <>
                  <p className="mt-3 text-xs text-muted">Posting writes an adjustment to the stock ledger for each line with a variance. Blank lines are skipped.</p>
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <button className="btn-outline" disabled={!dirty || save.isPending} onClick={() => save.mutate()}>Save draft</button>
                    <button
                      className="btn-accent"
                      disabled={done.length === 0 || post.isPending}
                      onClick={() => confirm(`Post ${withVariance.length} adjustment(s) worth ${formatCurrency(varianceValue)}?`) && post.mutate()}
                    >
                      Post count
                    </button>
                  </div>
                  <button className="mt-2 w-full text-sm text-danger-600 hover:underline min-h-[44px]" onClick={() => confirm('Delete this draft count?') && remove.mutate()}>
                    Delete draft
                  </button>
                </>
              )}
            </div>
          </aside>
        </div>
      )}
    </AppShell>
  );
}
