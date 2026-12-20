'use client';

import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { publicApi } from '@/lib/resources';
import { cn, formatTime } from '@/lib/utils';

/** TV order-status board: "Preparing" and "Ready for pickup", polled every 5 seconds. */
export default function BoardPage() {
  const { data: shop } = useQuery({ queryKey: ['shop'], queryFn: publicApi.shop, staleTime: 5 * 60_000 });
  const { data, isError } = useQuery({ queryKey: ['board'], queryFn: publicApi.board, refetchInterval: 5000 });
  const [clock, setClock] = useState(() => new Date());
  const seenReady = useRef<Set<string> | null>(null);
  const [fresh, setFresh] = useState<Set<string>>(new Set());

  useEffect(() => {
    const t = window.setInterval(() => setClock(new Date()), 15_000);
    return () => window.clearInterval(t);
  }, []);

  // Highlight numbers that just turned ready (not on first load).
  useEffect(() => {
    if (!data) return;
    const now = new Set(data.ready.map((r) => r.number));
    if (seenReady.current) {
      const added = [...now].filter((n) => !seenReady.current!.has(n));
      if (added.length) {
        setFresh(new Set(added));
        const t = window.setTimeout(() => setFresh(new Set()), 20_000);
        seenReady.current = now;
        return () => window.clearTimeout(t);
      }
    }
    seenReady.current = now;
  }, [data]);

  return (
    <main className="flex min-h-screen flex-col bg-roast-950 text-white lg:h-screen lg:overflow-hidden">
      <header className="flex flex-wrap items-center justify-between gap-3 px-5 py-5 sm:px-12 sm:py-7">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <img src="/brand/oro-cafe-logo.jpg" alt="" className="h-10 w-auto shrink-0 rounded-xl bg-white p-1 sm:h-14" />
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-4xl">{shop?.shop_name || 'ORO Cafe Kitchen'}</h1>
        </div>
        <p className="font-display text-2xl font-semibold text-white/70 num sm:text-4xl">{formatTime(clock)}</p>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-5 px-5 pb-6 sm:gap-8 sm:px-12 sm:pb-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Column title="Preparing" orders={data?.preparing ?? []} />
        <Column title="Ready for pickup" orders={data?.ready ?? []} ready fresh={fresh} />
      </div>

      {isError && <p className="bg-danger-600 py-2 text-center text-lg">Reconnecting…</p>}
    </main>
  );
}

function Column({
  title,
  orders,
  ready = false,
  fresh,
}: {
  title: string;
  orders: Array<{ number: string; label: string | null }>;
  ready?: boolean;
  fresh?: Set<string>;
}) {
  return (
    <section className={cn('flex min-h-0 flex-col rounded-3xl p-5 sm:p-8', ready ? 'bg-brand-400 text-roast-950' : 'bg-white/5')}>
      <h2 className={cn('mb-4 font-display text-2xl font-bold sm:mb-6 sm:text-4xl', !ready && 'text-white/70')}>
        {title} <span className="ml-2 text-lg sm:text-2xl font-semibold opacity-60 num">{orders.length}</span>
      </h2>
      {orders.length === 0 ? (
        <p className={cn('text-lg sm:text-2xl', ready ? 'text-roast-950/60' : 'text-white/40')}>{ready ? 'Nothing waiting' : 'No orders in progress'}</p>
      ) : (
        <ul className={cn('grid content-start gap-3 overflow-hidden sm:gap-4', ready ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2')}>
          {orders.slice(0, ready ? 18 : 16).map((o) => (
            <li
              key={o.number}
              className={cn(
                'min-w-0 rounded-2xl px-4 py-3 sm:px-5 sm:py-4',
                ready ? 'bg-roast-950 text-white' : 'bg-white/10',
                fresh?.has(o.number) && 'animate-pulse ring-4 ring-white',
              )}
            >
              <p className={cn('whitespace-nowrap font-display font-bold num', ready ? 'text-xl min-[370px]:text-3xl md:text-4xl lg:text-3xl xl:text-4xl 2xl:text-5xl min-[1800px]:text-6xl' : 'text-xl min-[370px]:text-3xl sm:text-5xl lg:text-2xl xl:text-4xl 2xl:text-5xl')}>{o.number}</p>
              {o.label && <p className="mt-1 truncate text-base text-white/70 sm:text-xl">{o.label}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
