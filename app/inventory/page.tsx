'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ClipboardCheck, Plus, Trash } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell, LoadingTableRow } from '@/components/ui/loading-panel';
import { PageHeader } from '@/components/ui/page-header';
import { WasteModal } from '@/components/inventory/waste-modal';
import { ReceiveModal, StockItemFormModal } from '@/components/inventory/stock-modals';
import { StockStatus } from '@/components/inventory/stock-status';
import { Pagination } from '@/components/ui/pagination';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { useClientPagination } from '@/hooks/use-pagination';
import { stockApi } from '@/lib/resources';
import { CATEGORY_LABEL, cn, formatCurrency, formatNumber } from '@/lib/utils';
import type { StockCategory } from '@/types';

export default function InventoryPage() {
  const { ready } = useRequireAuth('inventory.manage');
  const [filter, setFilter] = useState<'all' | 'low' | StockCategory>('all');
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState<'receive' | 'waste' | 'new' | null>(null);

  const { data: items, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['stock-items'],
    queryFn: () => stockApi.list(),
    enabled: ready,
    refetchInterval: 30_000,
  });
  const { data: summary, refetch: refetchSummary } = useQuery({
    queryKey: ['inventory-summary'],
    queryFn: stockApi.summary,
    enabled: ready,
  });

  const categories = useMemo(() => [...new Set((items ?? []).map((i) => i.category))], [items]);
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (items ?? []).filter(
      (i) =>
        (filter === 'all' || (filter === 'low' ? i.isLow || i.isOut || i.expiresSoon : i.category === filter)) &&
        (!q || i.name.toLowerCase().includes(q)),
    );
  }, [items, filter, search]);
  const pager = useClientPagination(rows);

  if (!ready) return <AuthLoadingShell />;

  return (
    <AppShell>
      <PageHeader
        title="Inventory"
        description="Quantities in usage units · updated live from sales"
        onRefresh={() => Promise.all([refetch(), refetchSummary()])}
        isRefreshing={isFetching}
        action={
          <div className="flex flex-wrap gap-2 [&>*]:grow sm:[&>*]:grow-0">
            <button className="btn-outline" onClick={() => setModal('waste')}><Trash size={16} /> Log waste</button>
            <Link className="btn-outline" href="/inventory/counts"><ClipboardCheck size={16} /> Start count</Link>
            <button className="btn-outline" onClick={() => setModal('new')}><Plus size={16} /> New item</button>
            <button className="btn-accent" onClick={() => setModal('receive')}><Plus size={16} /> Receive stock</button>
          </div>
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Kpi label="Stock value" value={formatCurrency(summary?.stockValue ?? 0)} />
        <Kpi label="Below reorder level" value={`${summary?.belowReorder ?? 0} items`} tone={summary?.belowReorder ? 'warn' : undefined} />
        <Kpi label="Waste · last 7 days" value={formatCurrency(summary?.wasteLast7Days ?? 0)} />
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {(['all', 'low', ...categories] as const).map((f) => (
          <button key={f} type="button" aria-pressed={filter === f} className={filter === f ? 'chip-on' : 'chip-off'} onClick={() => { setFilter(f); pager.resetPage(); }}>
            {f === 'all' ? 'All' : f === 'low' ? 'Needs attention' : CATEGORY_LABEL[f as StockCategory]}
          </button>
        ))}
        <input
          type="search"
          className="input w-full sm:ml-auto sm:max-w-xs"
          aria-label="Search items"
          placeholder="Search items"
          value={search}
          onChange={(e) => { setSearch(e.target.value); pager.resetPage(); }}
        />
      </div>

      <div className="card overflow-x-auto">
        <table className="table-shell">
          <thead>
            <tr>
              <th>Item</th>
              <th>Category</th>
              <th className="text-right">On hand</th>
              <th className="text-right">Reorder at</th>
              <th className="text-right">Avg. cost</th>
              <th className="text-right">Value</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <LoadingTableRow colSpan={7} />}
            {!isLoading && rows.length === 0 && (
              <tr><td colSpan={7} className="py-10 text-center text-muted">No items match.</td></tr>
            )}
            {pager.pageItems.map((i) => (
              <tr key={i.id} className="hover:bg-brand-50/60">
                <td>
                  <Link href={`/inventory/${i.id}`} className="font-semibold text-ink hover:text-brand-600 hover:underline">
                    {i.name}
                  </Link>
                </td>
                <td className="text-muted">{CATEGORY_LABEL[i.category]}</td>
                <td className={cn('num text-right font-semibold', (i.isLow || i.isOut) && 'text-warn-700')}>
                  {formatNumber(i.onHand, 3)} {i.unit}
                </td>
                <td className="num text-right text-muted">{Number(i.reorderLevel) ? `${formatNumber(i.reorderLevel)} ${i.unit}` : '—'}</td>
                <td className="num text-right text-muted">
                  {formatCurrency(i.avgCost).replace(/\.00$/, '')}
                  {i.unit !== 'pc' && ` / ${i.unit}`}
                </td>
                <td className="num text-right">{formatCurrency(i.value)}</td>
                <td><StockStatus item={i} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination page={pager.page} pageSize={pager.pageSize} total={pager.total} onPageChange={pager.setPage} onPageSizeChange={pager.setPageSize} />
      </div>

      <ReceiveModal open={modal === 'receive'} onClose={() => setModal(null)} />
      <WasteModal open={modal === 'waste'} onClose={() => setModal(null)} />
      {modal === 'new' && <StockItemFormModal open onClose={() => setModal(null)} />}
    </AppShell>
  );
}

function Kpi({ label, value, tone }: { label: string; value: string; tone?: 'warn' }) {
  return (
    <div className={cn('card p-5', tone === 'warn' && 'border-warn-200 bg-warn-50')}>
      <div className={cn('text-sm', tone === 'warn' ? 'text-warn-700' : 'text-muted')}>{label}</div>
      <div className={cn('num mt-1 font-display text-2xl font-bold', tone === 'warn' && 'text-warn-700')}>{value}</div>
    </div>
  );
}
