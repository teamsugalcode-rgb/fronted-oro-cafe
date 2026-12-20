'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Ban, Printer } from 'lucide-react';
import toast from 'react-hot-toast';
import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell, LoadingPanel } from '@/components/ui/loading-panel';
import { Modal } from '@/components/ui/modal';
import { Receipt } from '@/components/orders/receipt';
import { BarBadge, PaymentBadge } from '@/components/orders/status-badges';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { OnlineCustomer } from '@/components/orders/online-customer';
import { apiError, ordersApi, publicApi } from '@/lib/resources';
import { ORDER_SOURCE_LABEL, PAYMENT_LABEL, formatCurrency, formatDate, formatTime, orderSubtitle } from '@/lib/utils';

export default function OrderDetailPage() {
  const { ready, hasPermission } = useRequireAuth(['orders.manage', 'reports.view']);
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const [voidOpen, setVoidOpen] = useState(false);
  const [reason, setReason] = useState('');

  const { data: order, isLoading } = useQuery({ queryKey: ['order', id], queryFn: () => ordersApi.get(id), enabled: ready });
  const { data: shop } = useQuery({ queryKey: ['shop'], queryFn: publicApi.shop, enabled: ready, staleTime: 300_000 });

  const voidOrder = useMutation({
    mutationFn: () => ordersApi.void(id, reason.trim()),
    onSuccess: (o) => {
      qc.setQueryData(['order', id], o);
      qc.invalidateQueries({ queryKey: ['orders'] });
      qc.invalidateQueries({ queryKey: ['orders-open'] });
      toast.success(`Order ${o.number} voided${o.stockDeducted ? '; stock returned' : ''}`);
      setVoidOpen(false);
    },
    onError: (e) => toast.error(apiError(e)),
  });

  if (!ready) return <AuthLoadingShell />;

  const timeline = order
    ? ([
        ['Created', order.createdAt],
        ['Sent to bar', order.firedAt],
        ['Started', order.startedAt],
        ['Ready', order.readyAt],
        ['Served', order.servedAt],
        ['Paid', order.paidAt],
        ['Voided', order.voidedAt],
      ].filter(([, t]) => t) as Array<[string, string]>)
    : [];

  return (
    <AppShell>
      <Link href="/orders" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700">
        <ArrowLeft size={16} /> Orders
      </Link>
      {isLoading || !order ? (
        <LoadingPanel />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-2xl font-bold sm:text-3xl">Order {order.number}</h1>
                  <PaymentBadge status={order.paymentStatus} />
                  <BarBadge status={order.barStatus} />
                </div>
                <p className="mt-1 text-muted">
                  {orderSubtitle(order)} · {ORDER_SOURCE_LABEL[order.source]} · {formatDate(order.createdAt)}
                </p>
              </div>
              <div className="flex gap-2">
                {order.paymentStatus === 'UNPAID' && hasPermission('orders.manage') && (
                  <Link href={`/pos/pay/${order.id}`} className="btn-accent">Take payment</Link>
                )}
                {order.paymentStatus !== 'VOIDED' && hasPermission('orders.void') && (
                  <button className="btn-outline text-danger-600" onClick={() => setVoidOpen(true)}><Ban size={15} /> Void</button>
                )}
              </div>
            </div>

            <OnlineCustomer order={order} />

            {order.voidReason && (
              <div className="rounded-xl border border-danger-600/20 bg-danger-50 p-4 text-sm text-danger-600">
                Voided {order.voidedAt && formatDate(order.voidedAt)}: {order.voidReason}
              </div>
            )}

            <div className="card divide-y divide-[#F5EDE6]">
              {order.items.map((i) => (
                <div key={i.id} className="flex items-start justify-between gap-3 px-5 py-3.5">
                  <div>
                    <div className="font-semibold">{i.quantity}× {i.name}</div>
                    {(i.modifiers.length > 0 || i.notes) && (
                      <div className="text-sm text-muted">{[...i.modifiers.map((m) => m.name), i.notes].filter(Boolean).join(' · ')}</div>
                    )}
                    {!i.needsBar && <div className="text-xs text-muted">Grab & go</div>}
                  </div>
                  <div className="text-right">
                    <div className="num font-semibold">{formatCurrency(i.lineTotal)}</div>
                    {hasPermission('reports.view') && <div className="num text-xs text-muted">cost {formatCurrency(Number(i.unitCost) * i.quantity)}</div>}
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <div className="card p-5">
                <h2 className="mb-3 font-display text-lg font-bold">Timeline</h2>
                <ol className="space-y-1.5 text-sm">
                  {timeline.map(([label, t]) => (
                    <li key={label} className="flex justify-between"><span>{label}</span><span className="text-muted">{formatTime(t)}</span></li>
                  ))}
                </ol>
              </div>
              <div className="card p-5">
                <h2 className="mb-3 font-display text-lg font-bold">Payment</h2>
                {order.payments?.length ? (
                  order.payments.map((p) => (
                    <dl key={p.id} className="space-y-1.5 text-sm">
                      <div className="flex justify-between"><dt>{PAYMENT_LABEL[p.method]}</dt><dd className="num">{formatCurrency(p.tendered)}</dd></div>
                      {Number(p.change) > 0 && <div className="flex justify-between"><dt>Change</dt><dd className="num">{formatCurrency(p.change)}</dd></div>}
                      {p.reference && <div className="flex justify-between"><dt>Reference</dt><dd>{p.reference}</dd></div>}
                    </dl>
                  ))
                ) : (
                  <p className="text-sm text-muted">Not paid yet.</p>
                )}
                {order.paymentStatus === 'VOIDED' && order.payments?.length ? (
                  <p className="mt-3 text-xs text-danger-600">This order was paid before it was voided. Refund the customer.</p>
                ) : null}
                {order.paymentProofUrl && (
                  <a href={order.paymentProofUrl} target="_blank" rel="noreferrer" className="mt-3 block">
                    <span className="text-xs font-semibold text-muted">Customer payment screenshot (deleted once served)</span>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={order.paymentProofUrl} alt="Customer payment screenshot" className="mt-1 max-h-64 rounded-lg border border-line" />
                  </a>
                )}
              </div>
            </div>
          </div>

          <aside className="space-y-3">
            <div className="card print-area p-4">
              <Receipt order={order} shop={shop} bill={order.paymentStatus === 'UNPAID'} />
            </div>
            <button className="btn-outline w-full" onClick={() => window.print()}><Printer size={16} /> Print {order.paymentStatus === 'UNPAID' ? 'bill' : 'receipt'}</button>
          </aside>
        </div>
      )}

      <Modal open={voidOpen} onClose={() => setVoidOpen(false)} title={`Void order ${order?.number ?? ''}`} width="max-w-md">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); voidOrder.mutate(); }}>
          <p className="text-sm text-muted">
            {order?.paymentStatus === 'PAID' ? 'This order is paid; hand the refund back to the customer. ' : ''}
            Ingredients already used are returned to stock. Voids are recorded in the audit log.
          </p>
          <div>
            <label className="label" htmlFor="void-reason">Reason</label>
            <input id="void-reason" className="input" value={reason} onChange={(e) => setReason(e.target.value)} required minLength={3} maxLength={200} placeholder="e.g. Customer changed their mind" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-outline" onClick={() => setVoidOpen(false)}>Cancel</button>
            <button type="submit" className="btn-danger" disabled={reason.trim().length < 3 || voidOrder.isPending}>Void order</button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
