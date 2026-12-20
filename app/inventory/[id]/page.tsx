'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, Pencil, Plus, SlidersHorizontal, Trash, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell, LoadingPanel, LoadingTableRow } from '@/components/ui/loading-panel';
import { Pagination } from '@/components/ui/pagination';
import { StockStatus } from '@/components/inventory/stock-status';
import { WasteModal } from '@/components/inventory/waste-modal';
import { AdjustModal, ReceiveModal, StockItemFormModal } from '@/components/inventory/stock-modals';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { usePageState } from '@/hooks/use-pagination';
import { apiError, stockApi } from '@/lib/resources';
import { CATEGORY_LABEL, MOVEMENT_LABEL, cn, formatCurrency, formatDate, formatNumber } from '@/lib/utils';

export default function StockItemPage() {
  const { ready } = useRequireAuth('inventory.manage');
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [modal, setModal] = useState<'receive' | 'waste' | 'adjust' | 'edit' | null>(null);
  const { page, setPage, pageSize, setPageSize } = usePageState();

  const { data: item, isLoading } = useQuery({
    queryKey: ['stock-item', id],
    queryFn: () => stockApi.get(id),
    enabled: ready,
  });
  const { data: ledger, isLoading: ledgerLoading } = useQuery({
    queryKey: ['stock-movements', id, page, pageSize],
    queryFn: () => stockApi.movements({ stockItemId: id, page, pageSize }),
    enabled: ready,
    placeholderData: keepPreviousData,
  });

  const remove = useMutation({
    mutationFn: () => stockApi.remove(id),
    onSuccess: (r: { deactivated: boolean }) => {
      toast.success(r.deactivated ? 'Item archived (it has history)' : 'Item deleted');
      router.replace('/inventory');
    },
    onError: (e) => toast.error(apiError(e)),
  });

  if (!ready) return <AuthLoadingShell />;

  return (
    <AppShell>
      <Link href="/inventory" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700">
        <ArrowLeft size={16} /> Inventory
      </Link>
      {isLoading || !item ? (
        <LoadingPanel />
      ) : (
        <>
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex items-center gap-3">
                <h1 className="font-display text-2xl font-bold sm:text-3xl">{item.name}</h1>
                <StockStatus item={item} />
              </div>
              <p className="mt-1 text-muted">
                {CATEGORY_LABEL[item.category]} · counted in {item.unit}
                {item.countDaily && ' · daily count'}
                {!item.isActive && ' · archived'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button className="btn-outline" onClick={() => setModal('edit')}><Pencil size={15} /> Edit</button>
              <button className="btn-outline" onClick={() => setModal('adjust')}><SlidersHorizontal size={15} /> Adjust</button>
              <button className="btn-outline" onClick={() => setModal('waste')}><Trash size={15} /> Waste</button>
              <button className="btn-accent" onClick={() => setModal('receive')}><Plus size={15} /> Receive</button>
            </div>
          </div>

          <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-4">
            <Tile label="On hand" value={`${formatNumber(item.onHand, 3)} ${item.unit}`} />
            <Tile label="Reorder at" value={Number(item.reorderLevel) ? `${formatNumber(item.reorderLevel)} ${item.unit}` : '—'} />
            <Tile label={`Avg. cost / ${item.unit}`} value={formatCurrency(item.avgCost)} />
            <Tile label="Value" value={formatCurrency(item.value)} />
          </div>

          <h2 className="mb-3 font-display text-lg font-bold">Stock ledger</h2>
          <div className="card overflow-x-auto">
            <table className="table-shell">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Movement</th>
                  <th className="text-right">Quantity</th>
                  <th className="text-right">Cost / unit</th>
                  <th>Details</th>
                  <th>By</th>
                </tr>
              </thead>
              <tbody>
                {ledgerLoading && <LoadingTableRow colSpan={6} />}
                {ledger?.data.length === 0 && (
                  <tr><td colSpan={6} className="py-8 text-center text-muted">No movements yet.</td></tr>
                )}
                {ledger?.data.map((m) => {
                  const q = Number(m.quantity);
                  return (
                    <tr key={m.id}>
                      <td className="whitespace-nowrap text-muted">{formatDate(m.createdAt)}</td>
                      <td>{MOVEMENT_LABEL[m.movementType]}</td>
                      <td className={cn('num text-right font-semibold', q < 0 ? 'text-danger-600' : 'text-ok-600')}>
                        {q > 0 ? '+' : '−'}{formatNumber(Math.abs(q), 3)} {item.unit}
                      </td>
                      <td className="num text-right text-muted">{m.unitCost !== null ? formatCurrency(m.unitCost) : '—'}</td>
                      <td className="text-muted">
                        {m.referenceType === 'ORDER' && m.referenceId ? (
                          <Link href={`/orders/${m.referenceId}`} className="hover:underline">{m.remarks}</Link>
                        ) : m.referenceType === 'STOCK_COUNT' && m.referenceId ? (
                          <Link href={`/inventory/counts/${m.referenceId}`} className="hover:underline">{m.remarks}</Link>
                        ) : (
                          m.remarks ?? '—'
                        )}
                      </td>
                      <td className="text-muted">{m.createdBy?.fullName ?? '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <Pagination page={page} pageSize={pageSize} total={ledger?.total ?? 0} onPageChange={setPage} onPageSizeChange={setPageSize} />
          </div>

          <div className="mt-8">
            <button
              className="btn-outline text-danger-600"
              disabled={remove.isPending}
              onClick={() => confirm(`Remove ${item.name}? Items with history are archived instead.`) && remove.mutate()}
            >
              <Trash2 size={15} /> Remove item
            </button>
          </div>

          <ReceiveModal open={modal === 'receive'} onClose={() => setModal(null)} stockItemId={item.id} />
          <WasteModal open={modal === 'waste'} onClose={() => setModal(null)} stockItemId={item.id} />
          {modal === 'adjust' && <AdjustModal open onClose={() => setModal(null)} item={item} />}
          {modal === 'edit' && <StockItemFormModal open onClose={() => setModal(null)} item={item} />}
        </>
      )}
    </AppShell>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="card p-4">
      <div className="text-sm text-muted">{label}</div>
      <div className="num mt-1 font-display text-xl font-bold">{value}</div>
    </div>
  );
}
