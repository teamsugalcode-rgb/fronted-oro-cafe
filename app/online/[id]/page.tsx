'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { PaymentProofUpload, PaymentQr } from '@/components/ordering/scan-to-pay';
import { forgetOnlineOrder, rememberOnlineOrder } from '@/lib/online-orders';
import { publicApi } from '@/lib/resources';
import { cn, formatPrice } from '@/lib/utils';

const UNPAID_MINUTES = 30; // same as the server's ONLINE_UNPAID_MINUTES

/** An online order on the customer's phone: pay for it, then follow it until it's picked up or delivered. */
export default function OnlineOrderStatusPage() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const { data: shop } = useQuery({ queryKey: ['shop'], queryFn: publicApi.shop, staleTime: 60_000 });
  const { data: order, error, isLoading } = useQuery({
    queryKey: ['online-order', id],
    queryFn: () => publicApi.order(id),
    enabled: !!id,
    refetchInterval: (q) => {
      const o = q.state.data;
      return o && (o.paymentStatus === 'VOIDED' || (o.paymentStatus === 'PAID' && o.barStatus === 'SERVED')) ? false : 5000;
    },
    retry: (count, e: any) => e?.response?.status !== 404 && count < 2,
  });
  const notFound = (error as any)?.response?.status === 404;

  useEffect(() => {
    if (id && order) rememberOnlineOrder(id);
    if (id && notFound) forgetOnlineOrder(id);
  }, [id, order, notFound]);

  const shopName = shop?.shop_name || 'ORO Cafe Kitchen';
  const delivery = order?.type === 'DELIVERY';
  const steps = [
    { key: 'PAID', label: 'Paid' },
    { key: 'IN_PROGRESS', label: 'Being made' },
    { key: 'READY', label: delivery ? 'Ready for rider' : 'Ready' },
    { key: 'SERVED', label: delivery ? 'Delivered' : 'Picked up' },
  ];
  const current = !order || order.paymentStatus !== 'PAID' ? -1 : order.barStatus === 'NEW' ? 0 : steps.findIndex((s) => s.key === order.barStatus);
  const payBy = order ? new Date(new Date(order.createdAt).getTime() + UNPAID_MINUTES * 60_000) : null;

  return (
    <main className="flex min-h-screen flex-col bg-cream">
      <header className="bg-roast-950 text-white">
        <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-3 sm:px-6 lg:px-8">
        <img src="/brand/oro-cafe-logo.jpg" alt="" className="h-9 w-auto shrink-0 rounded-lg bg-white p-0.5" />
        <span className="font-display font-bold">{shopName}</span>
        </div>
      </header>

      <div className="mx-auto w-full max-w-xl flex-1 space-y-4 p-4 sm:py-10">
        {isLoading ? (
          <p className="p-8 text-center text-muted">Loading your order…</p>
        ) : notFound || !order ? (
          <div className="card p-6 text-center">
            <p className="text-lg font-semibold">We couldn’t find this order.</p>
            <p className="mt-2 text-sm text-muted">Orders that aren’t paid within {UNPAID_MINUTES} minutes are cancelled.</p>
            <Link href="/online" className="btn-primary mt-5 inline-flex min-h-[48px]">
              Start a new order
            </Link>
          </div>
        ) : (
          <section className="card p-5 sm:p-8">
            <div className="flex items-baseline justify-between">
              <h1 className="font-display text-3xl font-bold num">{order.number}</h1>
              <span className="text-sm text-muted">{delivery ? 'Delivery' : 'Pick up'}</span>
            </div>

            {order.paymentStatus === 'VOIDED' ? (
              <p className="mt-3 rounded-lg bg-danger-50 px-3 py-2 text-sm text-danger-600">This order was cancelled. Please contact the shop.</p>
            ) : order.paymentStatus === 'UNPAID' ? (
              order.paymentProofUploaded ? (
                <div className="mt-4 rounded-lg bg-ok-50 px-3 py-3 text-sm text-ok-700">
                  <p className="font-semibold">We got your payment screenshot.</p>
                  <p>We’re checking your payment of <span className="num">{formatPrice(order.total)}</span>. We’ll start your order right after.</p>
                </div>
              ) : (
                <div className="mt-4 space-y-5 text-center">
                  <div>
                    <p className="text-sm text-muted">Pay now to confirm your order</p>
                    <p className="font-display text-3xl font-bold num">{formatPrice(order.total)}</p>
                    {payBy && (
                      <p className="mt-1 text-xs text-muted">
                        Pay by {payBy.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} or the order is cancelled.
                      </p>
                    )}
                  </div>
                  {shop?.payment_qr_url && (
                    <div>
                      <p className="mb-2 text-sm font-semibold">1. Pay with GCash or Maya</p>
                      <PaymentQr url={shop.payment_qr_url} size="md" />
                      <p className="mt-2 text-xs text-muted">
                        Scan it with your GCash or Maya app. Ordering on the same phone? Screenshot this QR, then open it from your
                        e-wallet app’s QR scanner.
                      </p>
                    </div>
                  )}
                  <div>
                    <p className="mb-2 text-sm font-semibold">2. Upload the screenshot of your payment</p>
                    <PaymentProofUpload order={order} size="md" onUploaded={(o) => qc.setQueryData(['online-order', id], o)} />
                  </div>
                </div>
              )
            ) : (
              <>
                <ol className="mt-5 grid grid-cols-4 gap-2" aria-label="Order progress">
                  {steps.map((s, i) => {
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
                {order.barStatus === 'READY' && (
                  <p className="mt-4 rounded-lg bg-ok-50 px-3 py-2 text-sm font-semibold text-ok-700">
                    {delivery ? 'Your order is ready. Our rider will bring it to you soon.' : `Your order is ready! Show ${order.number} at the counter.`}
                  </p>
                )}
              </>
            )}

            <ul className="mt-4 divide-y divide-line border-t border-line text-sm">
              {order.items.map((i, idx) => (
                <li key={idx} className="flex justify-between gap-3 py-2">
                  <span>
                    {i.quantity}× {i.name}
                    {i.modifiers.length > 0 && <span className="block text-xs text-muted">{i.modifiers.join(' · ')}</span>}
                  </span>
                  <span className="num">{formatPrice(i.lineTotal)}</span>
                </li>
              ))}
              {order.deliveryFee > 0 && (
                <li className="flex justify-between gap-3 py-2">
                  <span>Delivery fee</span>
                  <span className="num">{formatPrice(order.deliveryFee)}</span>
                </li>
              )}
            </ul>
            <div className="flex justify-between border-t border-line pt-2 font-semibold">
              <span>Total</span>
              <span className="num">{formatPrice(order.total)}</span>
            </div>
          </section>
        )}
        {order && (
          <Link href="/online" className="btn-outline flex min-h-[48px] w-full justify-center">
            Order something else
          </Link>
        )}
      </div>
    </main>
  );
}
