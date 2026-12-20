'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Bike, PackageCheck } from 'lucide-react';
import { CustomerOrdering } from '@/components/ordering/customer-ordering';
import { recentOnlineOrders, rememberOnlineOrder } from '@/lib/online-orders';
import { publicApi } from '@/lib/resources';
import { cn, formatPrice } from '@/lib/utils';

const money = (v?: string) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/**
 * Order from home on the customer's phone: pick up or delivery. Paid first by scan to pay;
 * the bar makes it once a cashier has checked the payment screenshot.
 */
export default function OnlineOrderPage() {
  const router = useRouter();
  const { data: shop, isLoading } = useQuery({ queryKey: ['shop'], queryFn: publicApi.shop, staleTime: 60_000 });
  const [type, setType] = useState<'PICKUP' | 'DELIVERY' | null>(null);
  const [recent, setRecent] = useState<string[]>([]);
  useEffect(() => setRecent(recentOnlineOrders()), []);

  const shopName = shop?.shop_name || 'ORO Cafe Kitchen';
  const open = shop?.online_ordering_enabled === 'true' && !!shop?.payment_qr_url;
  const deliveryOn = shop?.delivery_enabled !== 'false';
  const deliveryFee = money(shop?.delivery_fee);
  const minOrder = money(shop?.delivery_min_order);

  return (
    <main className="flex min-h-screen flex-col bg-cream">
      <header className="bg-roast-950 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-2">
          <img src="/brand/oro-cafe-logo.jpg" alt="" className="h-9 w-auto shrink-0 rounded-lg bg-white p-0.5" />
          <span className="truncate font-display font-bold">{shopName}</span>
        </div>
        {type && (
          <button type="button" onClick={() => setType(null)} className="shrink-0 rounded-full bg-white/10 px-3 py-1 text-sm">
            {type === 'DELIVERY' ? 'Delivery' : 'Pick up'} · Change
          </button>
        )}
        </div>
      </header>

      {recent.length > 0 && !type && (
        <Link href={`/online/${recent[recent.length - 1]}`} className="block bg-brand-100 text-sm font-semibold text-brand-600">
          <span className="mx-auto block max-w-7xl px-4 py-3 sm:px-6 lg:px-8">Track your order →</span>
        </Link>
      )}

      {isLoading ? (
        <p className="p-8 text-center text-muted">Loading…</p>
      ) : !open ? (
        <div className="mx-auto max-w-xl p-8 text-center sm:py-20">
          <h1 className="font-display text-2xl font-bold sm:text-3xl">Online ordering is closed right now</h1>
          <p className="mt-3 text-muted">Please visit us at the shop{shop?.shop_address ? `: ${shop.shop_address}` : '.'}</p>
        </div>
      ) : !type ? (
        <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col p-5 sm:px-6 sm:py-16">
          <h1 className="font-display text-3xl font-bold sm:text-center sm:text-4xl">Order online</h1>
          <p className="mt-2 text-muted sm:text-center">Order and pay with GCash or Maya. We start making it once we’ve checked your payment.</p>
          <div className={cn('mt-6 grid grid-cols-1 gap-3 sm:mt-10 sm:gap-5', deliveryOn && 'sm:grid-cols-2')}>
            <button type="button" onClick={() => setType('PICKUP')} className="card flex items-center gap-4 p-5 text-left transition hover:ring-2 hover:ring-brand-400 active:scale-[0.99] sm:flex-col sm:items-center sm:p-8 sm:text-center">
              <PackageCheck className="h-10 w-10 shrink-0 text-brand-600 sm:h-14 sm:w-14" aria-hidden />
              <span>
                <span className="block font-display text-xl font-bold">Pick up</span>
                <span className="text-sm text-muted">Collect it at the counter when it’s ready.</span>
              </span>
            </button>
            {deliveryOn && (
              <button type="button" onClick={() => setType('DELIVERY')} className="card flex items-center gap-4 p-5 text-left transition hover:ring-2 hover:ring-brand-400 active:scale-[0.99] sm:flex-col sm:items-center sm:p-8 sm:text-center">
                <Bike className="h-10 w-10 shrink-0 text-brand-600 sm:h-14 sm:w-14" aria-hidden />
                <span>
                  <span className="block font-display text-xl font-bold">Delivery</span>
                  <span className="text-sm text-muted">
                    {deliveryFee ? `${formatPrice(deliveryFee)} delivery fee` : 'Free delivery'}
                    {minOrder > 0 && ` · minimum order ${formatPrice(minOrder)}`}
                  </span>
                  {shop?.delivery_area && <span className="mt-0.5 block text-sm text-muted">{shop.delivery_area}</span>}
                </span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <CustomerOrdering
          source="ONLINE"
          orderType={type}
          size="md"
          wide
          onBack={() => setType(null)}
          scanToPay
          requireScan
          online={{ type, deliveryFee: type === 'DELIVERY' ? deliveryFee : 0, minOrder: type === 'DELIVERY' ? minOrder : 0 }}
          onPlaced={(o) => {
            rememberOnlineOrder(o.id);
            router.push(`/online/${o.id}`);
          }}
        />
      )}
    </main>
  );
}
