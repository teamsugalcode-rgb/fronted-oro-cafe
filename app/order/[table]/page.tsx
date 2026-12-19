'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, QrCode } from 'lucide-react';
import { CustomerOrdering } from '@/components/ordering/customer-ordering';
import { PaymentProofUpload, PaymentQr } from '@/components/ordering/scan-to-pay';
import { publicApi } from '@/lib/resources';
import { cn, formatPrice } from '@/lib/utils';
import type { PublicOrder } from '@/types';

const storageKey = (token: string) => `jojo-table-orders-${token}`;

/**
 * Table QR ordering on the guest's phone: /order/<table token>. The token is printed in the table's QR
 * code; the server looks up the table number from it, so a typed-in table number is not accepted.
 */
export default function TableOrderPage() {
  const params = useParams<{ table: string }>();
  const token = decodeURIComponent(params.table ?? '').slice(0, 64);
  const { data: shop, isLoading } = useQuery({ queryKey: ['shop'], queryFn: publicApi.shop, staleTime: 60_000 });
  const tableQuery = useQuery({
    queryKey: ['public-table', token],
    queryFn: () => publicApi.table(token),
    enabled: !!token,
    staleTime: 5 * 60_000,
    retry: (count, e: any) => e?.response?.status !== 404 && count < 2,
  });
  const table = tableQuery.data?.label ?? '';
  const badCode = !token || (tableQuery.error as any)?.response?.status === 404;
  const [orderIds, setOrderIds] = useState<string[]>([]);
  const [view, setView] = useState<'menu' | 'status'>('menu');

  // Orders placed from this phone today, so a refresh still shows their status.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey(token)) || '{}');
      const today = new Date().toDateString();
      if (saved.day === today && Array.isArray(saved.ids) && saved.ids.length) {
        setOrderIds(saved.ids);
        setView('status');
      }
    } catch {
      // ignore
    }
  }, [token]);

  const remember = (ids: string[]) => {
    setOrderIds(ids);
    try {
      localStorage.setItem(storageKey(token), JSON.stringify({ day: new Date().toDateString(), ids }));
    } catch {
      // storage disabled: status still shows until refresh
    }
  };

  const shopName = shop?.shop_name || 'ORO Cafe Kitchen';

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col bg-cream">
      <header className="flex items-center justify-between bg-roast-950 px-4 py-3 text-white">
        <div className="flex items-center gap-2">
          <img src="/brand/oro-cafe-logo.jpg" alt="" className="h-9 w-auto shrink-0 rounded-lg bg-white p-0.5" />
          <span className="font-display font-bold">{shopName}</span>
        </div>
        {table && <span className="rounded-full bg-white/10 px-3 py-1 text-sm">Table {table}</span>}
      </header>

      {!isLoading && shop?.qr_ordering_enabled === 'false' ? (
        <p className="p-8 text-center text-lg">Table ordering is unavailable right now. Please order at the counter.</p>
      ) : badCode ? (
        <p className="p-8 text-center text-lg">
          This QR code is out of date. Please scan the QR code on your table, or ask our staff for help.
        </p>
      ) : tableQuery.isError ? (
        <div className="p-8 text-center">
          <p className="text-lg">We couldn’t load your table. Please check your connection.</p>
          <button type="button" className="btn-outline mt-4 min-h-[48px]" onClick={() => tableQuery.refetch()}>
            Try again
          </button>
        </div>
      ) : !table ? (
        <p className="p-8 text-center text-muted">Loading…</p>
      ) : view === 'status' && orderIds.length ? (
        <div className="flex-1 space-y-4 p-4">
          {[...orderIds].reverse().map((id) => (
            <OrderStatus
              key={id}
              id={id}
              paymentQr={shop?.payment_qr_url || ''}
              onMissing={() => remember(orderIds.filter((x) => x !== id))}
            />
          ))}
          <button type="button" className="btn-outline w-full min-h-[52px]" onClick={() => setView('menu')}>
            Order something else
          </button>
        </div>
      ) : (
        <>
          {orderIds.length > 0 && (
            <button type="button" className="bg-brand-100 px-4 py-2 text-left text-sm font-semibold text-brand-600" onClick={() => setView('status')}>
              View your order status →
            </button>
          )}
          <CustomerOrdering
            source="QR"
            orderType="DINE_IN"
            tableToken={token}
            size="md"
            onPlaced={(o) => {
              remember([...orderIds, o.id].slice(-5));
              setView('status');
              window.scrollTo({ top: 0 });
            }}
          />
        </>
      )}
    </main>
  );
}

const STEPS = [
  { key: 'NEW', label: 'Received' },
  { key: 'IN_PROGRESS', label: 'Being made' },
  { key: 'READY', label: 'Ready' },
  { key: 'SERVED', label: 'Served' },
] as const;

function OrderStatus({ id, paymentQr, onMissing }: { id: string; paymentQr: string; onMissing: () => void }) {
  const qc = useQueryClient();
  const [scanOpen, setScanOpen] = useState(false);
  const { data, error } = useQuery({
    queryKey: ['public-order', id],
    queryFn: () => publicApi.order(id),
    // Keep watching until it is both served and paid, so the payment confirmation shows up too.
    refetchInterval: (q) => {
      const o = q.state.data;
      return o && (o.paymentStatus === 'VOIDED' || (o.barStatus === 'SERVED' && o.paymentStatus === 'PAID')) ? false : 5000;
    },
    retry: 1,
  });

  useEffect(() => {
    if ((error as any)?.response?.status === 404) onMissing();
  }, [error, onMissing]);

  if (!data) return <div className="card p-5 text-sm text-muted">Loading your order…</div>;

  const voided = data.paymentStatus === 'VOIDED';
  const current = STEPS.findIndex((s) => s.key === data.barStatus);

  return (
    <section className="card p-5">
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-3xl font-bold num">{data.number}</h2>
        <span className="text-sm text-muted">Table {data.tableNo}</span>
      </div>

      {voided ? (
        <p className="mt-3 rounded-lg bg-danger-50 px-3 py-2 text-sm text-danger-600">This order was cancelled. Please ask our staff.</p>
      ) : (
        <>
          <ol className="mt-5 grid grid-cols-4 gap-2" aria-label="Order progress">
            {STEPS.map((s, i) => {
              const done = i <= current;
              return (
                <li key={s.key} className="flex flex-col items-center text-center" aria-current={i === current ? 'step' : undefined}>
                  <span
                    className={cn(
                      'flex h-9 w-9 items-center justify-center rounded-full border-2',
                      done ? 'border-brand-500 bg-brand-500 text-white' : 'border-line bg-white text-muted',
                    )}
                  >
                    {done ? <Check className="h-5 w-5" aria-hidden /> : <span className="text-sm">{i + 1}</span>}
                  </span>
                  <span className={cn('mt-1.5 text-xs', done ? 'font-semibold text-ink' : 'text-muted')}>{s.label}</span>
                </li>
              );
            })}
          </ol>
          {data.barStatus === 'READY' && (
            <p className="mt-4 rounded-lg bg-ok-50 px-3 py-2 text-sm font-semibold text-ok-700">Your order is ready! We’ll bring it to your table.</p>
          )}
          {data.paymentStatus === 'UNPAID' &&
            (data.paymentProofUploaded ? (
              <div className="mt-4 rounded-lg bg-ok-50 px-3 py-2 text-sm text-ok-700">
                <p className="font-semibold">We got your payment screenshot.</p>
                <p>Our staff will confirm your payment of <span className="num">{formatPrice(data.total)}</span> shortly.</p>
              </div>
            ) : (
              <p className="mt-4 rounded-lg bg-warn-50 px-3 py-2 text-sm text-warn-700">
                Please pay <span className="font-semibold num">{formatPrice(data.total)}</span> at the counter
                {paymentQr ? ' or scan to pay below' : ''}. Mention table {data.tableNo} and order {data.number}.
              </p>
            ))}
          {data.paymentStatus === 'PAID' && (
            <p className="mt-4 rounded-lg bg-ok-50 px-3 py-2 text-sm font-semibold text-ok-700">Paid. Thank you!</p>
          )}
          {data.paymentStatus === 'UNPAID' && paymentQr && (
            <div className="mt-3">
              {!scanOpen && !data.paymentProofUploaded ? (
                <button type="button" className="btn-accent min-h-[52px] w-full" onClick={() => setScanOpen(true)}>
                  <QrCode className="h-5 w-5" aria-hidden /> Scan to pay with GCash or Maya
                </button>
              ) : (
                <div className="space-y-4 rounded-xl border border-line p-4 text-center">
                  {!data.paymentProofUploaded && (
                    <div>
                      <p className="mb-2 text-sm font-semibold">1. Pay {formatPrice(data.total)} with GCash or Maya</p>
                      <PaymentQr url={paymentQr} size="md" />
                      <p className="mt-2 text-xs text-muted">
                        On this phone: screenshot or save this QR, then open it from your e-wallet app’s QR scanner.
                      </p>
                    </div>
                  )}
                  <div>
                    {!data.paymentProofUploaded && <p className="mb-2 text-sm font-semibold">2. Upload the screenshot of your payment</p>}
                    <PaymentProofUpload
                      order={data}
                      size="md"
                      onUploaded={(o) => {
                        qc.setQueryData(['public-order', id], o);
                        setScanOpen(false);
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}

      <ul className="mt-4 divide-y divide-line border-t border-line text-sm">
        {data.items.map((i, idx) => (
          <li key={idx} className="flex justify-between gap-3 py-2">
            <span>
              {i.quantity}× {i.name}
              {i.modifiers.length > 0 && <span className="block text-xs text-muted">{i.modifiers.join(' · ')}</span>}
            </span>
            <span className="num">{formatPrice(i.lineTotal)}</span>
          </li>
        ))}
      </ul>
      <div className="flex justify-between border-t border-line pt-2 font-semibold">
        <span>Total</span>
        <span className="num">{formatPrice(data.total)}</span>
      </div>
    </section>
  );
}
