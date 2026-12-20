'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash } from 'lucide-react';
import toast from 'react-hot-toast';
import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell, LoadingPanel } from '@/components/ui/loading-panel';
import { WasteModal } from '@/components/inventory/waste-modal';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { apiError, ordersApi } from '@/lib/resources';
import { ORDER_TYPE_LABEL, cn, formatDuration, minutesSince } from '@/lib/utils';
import type { BarStatus, Order } from '@/types';

type Column = { key: 'new' | 'inProgress' | 'ready'; title: string; next: Exclude<BarStatus, 'NOT_SENT'>; action: string };

const COLUMNS: Column[] = [
  { key: 'new', title: 'New', next: 'IN_PROGRESS', action: 'Start' },
  { key: 'inProgress', title: 'In progress', next: 'READY', action: 'Mark ready' },
  { key: 'ready', title: 'Ready for pickup', next: 'SERVED', action: 'Served' },
];
const PREV: Record<string, Exclude<BarStatus, 'NOT_SENT'> | undefined> = { IN_PROGRESS: 'NEW', READY: 'IN_PROGRESS' };

export default function BaristaPage() {
  const { ready, user } = useRequireAuth('bar.manage');
  const qc = useQueryClient();
  const [now, setNow] = useState(Date.now());
  const [wasteOpen, setWasteOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['bar-queue'],
    queryFn: ordersApi.queue,
    enabled: ready,
    refetchInterval: 5000,
  });

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, []);

  const move = useMutation({
    mutationFn: ({ id, status }: { id: string; status: Exclude<BarStatus, 'NOT_SENT'> }) => ordersApi.barStatus(id, status),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['bar-queue'] }),
    onError: (e) => {
      toast.error(apiError(e));
      qc.invalidateQueries({ queryKey: ['bar-queue'] });
    },
  });

  if (!ready) return <AuthLoadingShell />;

  return (
    <AppShell fullBleed>
      <div className="flex min-h-0 flex-1 flex-col gap-5 p-4 sm:p-6 lg:h-screen">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold sm:text-3xl">Barista queue</h1>
            <p className="text-sm text-muted">Bar station · {user?.fullName}</p>
          </div>
          <div className="flex items-center gap-3">
            <Stat label="Avg. wait" value={formatDuration(data?.stats.avgWaitSeconds ?? 0)} />
            <Stat label="Served today" value={String(data?.stats.servedToday ?? 0)} />
            <button type="button" className="btn-outline" onClick={() => setWasteOpen(true)}>
              <Trash size={16} /> Log waste
            </button>
          </div>
        </div>

        {isLoading || !data ? (
          <LoadingPanel />
        ) : (
          <div className="grid grid-cols-1 min-h-0 flex-1 gap-4 md:grid-cols-3">
            {COLUMNS.map((col) => {
              const orders = data[col.key];
              return (
                <section key={col.key} aria-label={col.title} className="flex min-h-0 flex-col rounded-2xl bg-brand-100/60 p-3">
                  <h2 className="mb-3 flex items-center gap-2 px-1 font-semibold">
                    {col.title}
                    <span className="rounded-full bg-white px-2 py-0.5 text-xs font-bold">{orders.length}</span>
                  </h2>
                  <div className="min-h-0 flex-1 space-y-3 overflow-y-auto">
                    {orders.length === 0 && <p className="px-1 py-6 text-center text-sm text-muted">Nothing here.</p>}
                    {orders.map((o) => (
                      <Ticket
                        key={o.id}
                        order={o}
                        now={now}
                        column={col}
                        busy={move.isPending && move.variables?.id === o.id}
                        onNext={() => move.mutate({ id: o.id, status: col.next })}
                        onUndo={PREV[o.barStatus] ? () => move.mutate({ id: o.id, status: PREV[o.barStatus]! }) : undefined}
                      />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>
      <WasteModal open={wasteOpen} onClose={() => setWasteOpen(false)} />
    </AppShell>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line bg-white px-4 py-2">
      <div className="text-xs text-muted">{label}</div>
      <div className="num font-display text-lg font-bold">{value}</div>
    </div>
  );
}

function Ticket({
  order,
  now,
  column,
  busy,
  onNext,
  onUndo,
}: {
  order: Order;
  now: number;
  column: Column;
  busy: boolean;
  onNext: () => void;
  onUndo?: () => void;
}) {
  const since = column.key === 'ready' ? order.readyAt : order.firedAt;
  const mins = minutesSince(since, now);
  const late = column.key !== 'ready' && mins >= 8;
  const where = order.tableNo ? `${ORDER_TYPE_LABEL[order.type]} T${order.tableNo}` : ORDER_TYPE_LABEL[order.type];

  return (
    <article
      className={cn(
        'rounded-xl border bg-white p-4',
        late ? 'border-warn-600' : column.key === 'ready' ? 'border-ok-200' : 'border-line',
      )}
    >
      <header className="mb-2 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <span className="font-display text-lg font-bold">{order.number}</span>
          <span className="text-sm text-muted"> · {where}</span>
          {order.customerName && <div className="truncate text-sm font-medium">{order.customerName}</div>}
        </div>
        <span className={cn('badge shrink-0', late ? 'bg-warn-50 text-warn-700' : column.key === 'ready' ? 'bg-ok-50 text-ok-700' : 'bg-brand-100 text-ink')}>
          {column.key === 'ready' ? 'Ready ' : ''}
          {mins} min
        </span>
      </header>
      <ul className="space-y-1.5">
        {order.items.map((i) => (
          <li key={i.id}>
            <span className="font-semibold">{i.quantity}× {i.name}</span>
            {(i.modifiers.length > 0 || i.notes) && (
              <div className="text-sm text-muted">
                {i.modifiers.map((m) => m.name).join(' · ')}
                {i.notes && <span className="font-semibold text-warn-700">{i.modifiers.length ? ' · ' : ''}{i.notes}</span>}
              </div>
            )}
          </li>
        ))}
      </ul>
      {order.paymentStatus === 'UNPAID' && <div className="mt-2 badge-warn">Unpaid · table tab</div>}
      <div className="mt-3 flex gap-2">
        {onUndo && (
          <button type="button" className="btn-outline btn-sm" disabled={busy} onClick={onUndo} aria-label={`Move ${order.number} back`}>
            Back
          </button>
        )}
        <button
          type="button"
          className={cn('flex-1', column.key === 'ready' ? 'btn-outline' : 'btn-accent')}
          disabled={busy}
          onClick={onNext}
        >
          {column.action}
        </button>
      </div>
    </article>
  );
}
