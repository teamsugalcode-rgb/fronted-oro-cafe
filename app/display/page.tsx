'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2 } from 'lucide-react';
import { publicApi } from '@/lib/resources';
import { DISPLAY_CHANNEL, type DisplayMessage } from '@/lib/customer-display';
import { formatCurrency } from '@/lib/utils';

/**
 * Customer-facing display. Open it on the second monitor of the POS machine
 * (same browser); it mirrors the cart and payment over a BroadcastChannel.
 */
export default function CustomerDisplayPage() {
  const { data: shop } = useQuery({ queryKey: ['shop'], queryFn: publicApi.shop, staleTime: 5 * 60_000 });
  const [msg, setMsg] = useState<DisplayMessage>({ kind: 'idle' });

  useEffect(() => {
    try {
      const last = localStorage.getItem(DISPLAY_CHANNEL);
      if (last) setMsg(JSON.parse(last));
    } catch {
      // ignore bad stored state
    }
    if (!('BroadcastChannel' in window)) return;
    const ch = new BroadcastChannel(DISPLAY_CHANNEL);
    ch.onmessage = (e) => setMsg(e.data as DisplayMessage);
    return () => ch.close();
  }, []);

  // After a sale, go back to the welcome screen.
  useEffect(() => {
    if (msg.kind !== 'paid') return;
    const t = window.setTimeout(() => setMsg({ kind: 'idle' }), 12_000);
    return () => window.clearTimeout(t);
  }, [msg]);

  const shopName = shop?.shop_name || 'ORO Cafe Kitchen';

  if (msg.kind === 'idle' || (msg.kind === 'cart' && msg.lines.length === 0)) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-roast-950 p-6 text-center text-white sm:p-10">
        <img src="/brand/oro-cafe-logo.jpg" alt="" className="mb-8 h-40 w-auto rounded-3xl bg-white p-4 sm:h-52" />
        <h1 className="font-display text-4xl font-bold tracking-tight sm:text-6xl">{shopName}</h1>
        {shop?.shop_tagline && <p className="mt-4 text-2xl text-white/70">{shop.shop_tagline}</p>}
        <p className="mt-16 text-xl text-white/50">Welcome! Your order will appear here.</p>
      </main>
    );
  }

  if (msg.kind === 'paid') {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-roast-950 p-6 text-center text-white sm:p-10">
        <CheckCircle2 className="h-24 w-24 text-ok-200" aria-hidden />
        <h1 className="mt-6 font-display text-4xl font-bold sm:text-6xl">Thank you!</h1>
        <p className="mt-4 text-2xl text-white/70">Order {msg.number}</p>
        {msg.change > 0 && (
          <p className="mt-10 text-3xl">
            Your change <span className="font-display font-bold text-brand-400 num">{formatCurrency(msg.change)}</span>
          </p>
        )}
        <p className="mt-10 text-xl text-white/60">Watch the board for your number.</p>
      </main>
    );
  }

  const paying = msg.kind === 'payment';

  return (
    <main className="grid min-h-screen grid-cols-1 bg-cream lg:grid-cols-[minmax(0,1fr)_440px]">
      <section className="flex min-h-0 flex-col p-5 sm:p-8 lg:p-12">
        <header className="mb-6 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 sm:mb-8">
          <h1 className="font-display text-2xl font-bold sm:text-3xl">{shopName}</h1>
          <p className="text-lg text-muted">
            {msg.number ? `Order ${msg.number} · ` : ''}
            {msg.orderType}
          </p>
        </header>
        <ul className="flex-1 divide-y divide-line overflow-auto">
          {msg.lines.map((l, i) => (
            <li key={i} className="flex items-start justify-between gap-4 py-3 sm:gap-6 sm:py-4">
              <div className="min-w-0">
                <p className="text-lg font-semibold sm:text-2xl">
                  <span className="mr-3 text-muted num">{l.quantity}×</span>
                  {l.name}
                </p>
                {l.details && <p className="mt-1 text-sm text-muted sm:text-lg">{l.details}</p>}
              </div>
              <p className="shrink-0 text-lg num sm:text-2xl">{formatCurrency(l.lineTotal)}</p>
            </li>
          ))}
        </ul>
      </section>

      <aside className="flex flex-col justify-between bg-roast-950 p-5 text-white sm:p-8 lg:p-10">
        <dl className="space-y-3 text-base sm:text-xl">
          <div className="flex justify-between">
            <dt className="text-white/60">Subtotal</dt>
            <dd className="num">{formatCurrency(msg.subtotal)}</dd>
          </div>
          {msg.discount > 0 && (
            <div className="flex justify-between">
              <dt className="text-white/60">{paying && msg.discountLabel ? msg.discountLabel : 'Discount'}</dt>
              <dd className="num">−{formatCurrency(msg.discount)}</dd>
            </div>
          )}
          <div className="flex items-baseline justify-between border-t border-white/15 pt-5">
            <dt className="text-2xl font-semibold">Total</dt>
            <dd className="font-display text-4xl font-bold text-brand-400 num sm:text-5xl">{formatCurrency(msg.total)}</dd>
          </div>
        </dl>

        {paying && (
          <div className="mt-10 rounded-2xl bg-white/5 p-6">
            <p className="text-lg text-white/60">Paying by</p>
            <p className="font-display text-3xl font-bold">{msg.method}</p>
            {msg.method === 'Cash' && msg.tendered != null && msg.tendered > 0 && (
              <dl className="mt-4 space-y-2 text-xl">
                <div className="flex justify-between">
                  <dt className="text-white/60">Cash received</dt>
                  <dd className="num">{formatCurrency(msg.tendered)}</dd>
                </div>
                {msg.change != null && msg.change >= 0 && (
                  <div className="flex justify-between">
                    <dt className="text-white/60">Change</dt>
                    <dd className="font-semibold num">{formatCurrency(msg.change)}</dd>
                  </div>
                )}
              </dl>
            )}
            {(msg.method === 'GCash' || msg.method === 'Maya') && (
              <p className="mt-4 text-lg text-white/70">Scan the shop’s {msg.method} QR at the counter, then show the cashier your confirmation.</p>
            )}
          </div>
        )}
      </aside>
    </main>
  );
}
