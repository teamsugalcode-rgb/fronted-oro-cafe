'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, ArrowRight } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell, LoadingPanel } from '@/components/ui/loading-panel';
import { PageHeader } from '@/components/ui/page-header';
import { BarList, ColumnChart } from '@/components/charts/bar-chart';
import { StockStatus } from '@/components/inventory/stock-status';
import { BarBadge, PaymentBadge } from '@/components/orders/status-badges';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { dashboardApi } from '@/lib/resources';
import { PAYMENT_LABEL, formatCurrency, formatNumber, formatQty, formatTime, orderSubtitle } from '@/lib/utils';
import { hourSeries } from '@/lib/charts';

export default function DashboardPage() {
  const { ready } = useRequireAuth('reports.view');
  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['dashboard'],
    queryFn: dashboardApi.summary,
    enabled: ready,
    refetchInterval: 60_000,
  });

  if (!ready) return <AuthLoadingShell />;

  const t = data?.today;

  return (
    <AppShell>
      <PageHeader title="Dashboard" description="Today at a glance (shop time)." onRefresh={refetch} isRefreshing={isFetching} />
      {isLoading || !data || !t ? (
        <LoadingPanel />
      ) : (
        <div className="space-y-6">
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Today's totals">
            <Kpi label="Net sales" value={formatCurrency(t.net)} sub={`${formatNumber(t.orders)} paid orders`} />
            <Kpi label="Average ticket" value={formatCurrency(t.avgTicket)} sub={`${formatNumber(t.itemsSold)} items sold`} />
            <Kpi
              label="Gross profit"
              value={formatCurrency(t.grossProfit)}
              sub={`${formatNumber(t.marginPct, 1)}% margin`}
            />
            <Kpi
              label="Live orders"
              value={formatNumber(data.openOrders + data.queue.new + data.queue.inProgress)}
              sub={`${data.openOrders} unpaid · ${data.queue.new + data.queue.inProgress} at the bar · ${data.queue.ready} ready`}
            />
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <section className="card p-5 lg:col-span-2">
              <h2 className="font-semibold">Sales by hour</h2>
              <p className="mb-4 text-xs text-muted">Net sales of paid orders, by hour paid</p>
              <ColumnChart
                data={hourSeries(t.byHour).map((h) => ({
                  key: String(h.hour),
                  label: hourLabel(h.hour),
                  value: h.net,
                  detail: `${h.orders} order${h.orders === 1 ? '' : 's'}`,
                }))}
                format={formatCurrency}
                caption="Net sales by hour today"
              />
            </section>
            <section className="card p-5">
              <h2 className="mb-4 font-semibold">Payments</h2>
              <BarList
                data={t.byPayment.map((p) => ({
                  key: p.method,
                  label: PAYMENT_LABEL[p.method],
                  value: p.amount,
                  detail: `${p.count}×`,
                }))}
                format={formatCurrency}
                emptyText="No payments yet"
              />
              {t.discounts > 0 && (
                <p className="mt-4 border-t border-line pt-3 text-sm text-muted">
                  Discounts given <span className="float-right num text-ink">{formatCurrency(t.discounts)}</span>
                </p>
              )}
              {t.voids > 0 && (
                <p className="mt-2 text-sm text-muted">
                  Voids ({t.voids}) <span className="float-right num text-ink">{formatCurrency(t.voidedValue)}</span>
                </p>
              )}
            </section>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <section className="card p-5">
              <h2 className="mb-4 font-semibold">Top sellers today</h2>
              <BarList
                data={t.topItems.map((i) => ({ key: i.menuItemId, label: i.name, value: i.quantity, detail: formatCurrency(i.revenue) }))}
                format={(n) => `${formatNumber(n)} sold`}
                emptyText="Nothing sold yet"
              />
            </section>

            <section className="card p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-semibold">Low stock</h2>
                <Link href="/inventory" className="text-sm font-semibold text-brand-600 hover:underline">
                  Inventory
                </Link>
              </div>
              {data.lowStock.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted">Everything is above its reorder level.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {data.lowStock.map((s) => (
                    <li key={s.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                      <Link href={`/inventory/${s.id}`} className="min-w-0 truncate font-medium hover:underline">
                        {s.name}
                      </Link>
                      <span className="flex shrink-0 items-center gap-2">
                        <span className="num text-muted">{formatQty(s.onHand, s.unit)}</span>
                        <StockStatus item={s} />
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="card p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-semibold">Recent orders</h2>
                <Link href="/orders" className="text-sm font-semibold text-brand-600 hover:underline">
                  All orders
                </Link>
              </div>
              {data.recentOrders.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted">No orders yet today.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {data.recentOrders.map((o) => (
                    <li key={o.id}>
                      <Link href={`/orders/${o.id}`} className="flex items-center justify-between gap-3 py-2 text-sm hover:bg-cream">
                        <span className="min-w-0">
                          <span className="font-semibold">{o.number}</span>
                          <span className="ml-2 text-muted">{formatTime(o.createdAt)}</span>
                          <span className="block truncate text-xs text-muted">{orderSubtitle(o)}</span>
                        </span>
                        <span className="flex shrink-0 flex-col items-end gap-1">
                          <span className="num">{formatCurrency(o.total)}</span>
                          <span className="flex gap-1">
                            <PaymentBadge status={o.paymentStatus} />
                            {o.paymentStatus !== 'VOIDED' && <BarBadge status={o.barStatus} />}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {data.queue.new + data.queue.inProgress > 8 && (
            <p className="flex items-center gap-2 rounded-lg bg-warn-50 px-4 py-3 text-sm text-warn-700">
              <AlertTriangle className="h-4 w-4" aria-hidden /> The bar has a long queue.
              <Link href="/barista" className="ml-auto inline-flex items-center gap-1 font-semibold">
                Open barista queue <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </p>
          )}
        </div>
      )}
    </AppShell>
  );
}

function Kpi({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="card p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-1 break-words font-display text-base font-bold num min-[370px]:text-xl sm:text-2xl lg:text-xl xl:text-2xl">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-muted">{sub}</p>}
    </div>
  );
}

function hourLabel(h: number) {
  const suffix = h < 12 ? 'a' : 'p';
  const hr = h % 12 === 0 ? 12 : h % 12;
  return `${hr}${suffix}`;
}
