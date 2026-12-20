'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Printer } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell, LoadingPanel } from '@/components/ui/loading-panel';
import { PageHeader } from '@/components/ui/page-header';
import { DateRange } from '@/components/ui/date-range';
import { BarList, ColumnChart } from '@/components/charts/bar-chart';
import { Pagination } from '@/components/ui/pagination';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { useClientPagination } from '@/hooks/use-pagination';
import type { InventoryReport, SalesReport } from '@/types';
import { reportsApi } from '@/lib/resources';
import { daySeries, hourSeries } from '@/lib/charts';
import {
  MOVEMENT_LABEL,
  ORDER_SOURCE_LABEL,
  ORDER_TYPE_LABEL,
  PAYMENT_LABEL,
  cn,
  formatCurrency,
  formatDate,
  formatDay,
  formatNumber,
  formatQty,
  shopToday,
} from '@/lib/utils';

type Tab = 'sales' | 'items' | 'inventory';

export default function ReportsPage() {
  const { ready } = useRequireAuth('reports.view');
  const [from, setFrom] = useState(shopToday(-6));
  const [to, setTo] = useState(shopToday());
  const [tab, setTab] = useState<Tab>('sales');

  const sales = useQuery({
    queryKey: ['report-sales', from, to],
    queryFn: () => reportsApi.sales(from, to),
    enabled: ready && tab !== 'inventory',
  });
  const inventory = useQuery({
    queryKey: ['report-inventory', from, to],
    queryFn: () => reportsApi.inventory(from, to),
    enabled: ready && tab === 'inventory',
  });

  if (!ready) return <AuthLoadingShell />;

  const s = sales.data;
  const inv = inventory.data;
  const active = tab === 'inventory' ? inventory : sales;

  return (
    <AppShell>
      <PageHeader
        title="Reports"
        description="Sales, best sellers and stock usage for any date range."
        onRefresh={active.refetch}
        isRefreshing={active.isFetching}
        action={
          <button type="button" className="btn-outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4" aria-hidden /> Print
          </button>
        }
      />

      <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between print:hidden">
        <DateRange
          from={from}
          to={to}
          onChange={(f, t) => {
            setFrom(f);
            setTo(t);
          }}
        />
        <div role="tablist" className="flex gap-1 rounded-lg bg-white p-1 shadow-sm ring-1 ring-line">
          {(
            [
              ['sales', 'Sales'],
              ['items', 'Items'],
              ['inventory', 'Inventory'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              role="tab"
              aria-selected={tab === key}
              className={cn('rounded-md px-4 py-2 text-sm font-semibold', tab === key ? 'bg-roast-900 text-white' : 'text-muted hover:text-ink')}
              onClick={() => setTab(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <p className="mb-4 hidden text-sm print:block">
        {formatDay(from)} – {formatDay(to)}
      </p>

      {active.isLoading ? (
        <LoadingPanel />
      ) : tab === 'sales' && s ? (
        <div className="space-y-6">
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi label="Net sales" value={formatCurrency(s.totals.net)} sub={`${formatNumber(s.totals.orders)} orders`} />
            <Kpi label="Average ticket" value={formatCurrency(s.totals.avgTicket)} sub={`${formatNumber(s.totals.itemsSold)} items`} />
            <Kpi
              label="Gross profit"
              value={formatCurrency(s.totals.grossProfit)}
              sub={`${formatNumber(s.totals.marginPct, 1)}% margin · ${formatCurrency(s.totals.avgProfitPerOrder)} per order`}
            />
            <Kpi label="Food cost" value={`${formatNumber(s.totals.foodCostPct, 1)}%`} sub={`${formatCurrency(s.totals.cost)} ingredients & packaging`} />
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <section className="card p-5 lg:col-span-2">
              <h2 className="font-semibold">Gross profit by day</h2>
              <p className="mb-4 text-xs text-muted">Sales after discounts, minus ingredient and packaging cost</p>
              <ColumnChart
                data={daySeries(s.byDay, from, to).map((d) => ({
                  key: d.date,
                  label: formatDay(d.date).replace(/^\w+,?\s/, ''),
                  value: d.profit,
                  detail: d.net > 0 ? `${formatNumber((d.profit / d.net) * 100, 1)}% margin` : 'no sales',
                }))}
                format={formatCurrency}
                caption="Gross profit by day"
              />
            </section>
            <section className="card p-5">
              <h2 className="mb-3 font-semibold">Profit summary</h2>
              <dl className="text-sm">
                <Row label="Net sales" value={s.totals.net} strong />
                <Row label="Less ingredients & packaging" value={-s.totals.cost} />
                <Row label="Gross profit" value={s.totals.grossProfit} strong />
              </dl>
              <p className="mt-3 text-xs text-muted">
                Margin {formatNumber(s.totals.marginPct, 1)}%. Rent, wages and other overhead aren’t tracked here, so this is profit before
                expenses.
              </p>
            </section>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="card p-5">
              <h2 className="font-semibold">Net sales by day</h2>
              <p className="mb-4 text-xs text-muted">Paid orders only</p>
              <ColumnChart
                data={daySeries(s.byDay, from, to).map((d) => ({
                  key: d.date,
                  label: formatDay(d.date).replace(/^\w+,?\s/, ''),
                  value: d.net,
                  detail: `${d.orders} order${d.orders === 1 ? '' : 's'}`,
                }))}
                format={formatCurrency}
                caption="Net sales by day"
              />
            </section>
            <section className="card p-5">
              <h2 className="font-semibold">Busiest hours</h2>
              <p className="mb-4 text-xs text-muted">Net sales by hour paid, whole range</p>
              <ColumnChart
                data={hourSeries(s.byHour).map((h) => ({
                  key: String(h.hour),
                  label: `${h.hour % 12 === 0 ? 12 : h.hour % 12}${h.hour < 12 ? 'a' : 'p'}`,
                  value: h.net,
                  detail: `${h.orders} order${h.orders === 1 ? '' : 's'}`,
                }))}
                format={formatCurrency}
                caption="Net sales by hour"
              />
            </section>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <section className="card p-5">
              <h2 className="mb-4 font-semibold">Payment methods</h2>
              <BarList
                data={s.byPayment.map((p) => ({ key: p.method, label: PAYMENT_LABEL[p.method], value: p.amount, detail: `${p.count}×` }))}
                format={formatCurrency}
              />
            </section>
            <section className="card p-5">
              <h2 className="mb-4 font-semibold">Order channel</h2>
              <BarList
                data={s.bySource.map((p) => ({ key: p.source, label: ORDER_SOURCE_LABEL[p.source], value: p.net, detail: `${p.orders} orders` }))}
                format={formatCurrency}
              />
            </section>
            <section className="card p-5">
              <h2 className="mb-4 font-semibold">Order type</h2>
              <BarList
                data={s.byType.map((p) => ({ key: p.type, label: ORDER_TYPE_LABEL[p.type], value: p.net, detail: `${p.orders} orders` }))}
                format={formatCurrency}
              />
            </section>
          </div>

          <section className="card p-5">
            <h2 className="mb-3 font-semibold">Sales summary</h2>
            <dl className="grid grid-cols-1 gap-x-8 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
              <Row label="Gross sales" value={s.totals.gross} />
              <Row label="Less discounts" value={s.totals.discounts} />
              {!!s.totals.deliveryFees && <Row label="Delivery fees (in net sales)" value={s.totals.deliveryFees} />}
              <Row label="Net sales" value={s.totals.net} strong />
              <Row label={`Voided orders (${s.totals.voids})`} value={s.totals.voidedValue} />
            </dl>
          </section>
        </div>
      ) : tab === 'items' && s ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <TopItemsTable items={s.topItems} />
          <div className="space-y-6">
            <section className="card p-5">
              <h2 className="mb-4 font-semibold">Gross profit by category</h2>
              <BarList
                data={[...s.byCategory]
                  .sort((a, b) => b.profit - a.profit)
                  .map((c) => ({
                    key: c.category,
                    label: c.category,
                    value: c.profit,
                    detail: c.netSales ? `${formatNumber((c.profit / c.netSales) * 100, 1)}%` : undefined,
                  }))}
                format={formatCurrency}
              />
            </section>
            <section className="card p-5">
              <h2 className="mb-4 font-semibold">Revenue by category</h2>
              <BarList
                data={s.byCategory.map((c) => ({ key: c.category, label: c.category, value: c.revenue, detail: `${formatNumber(c.quantity)} sold` }))}
                format={formatCurrency}
              />
            </section>
          </div>
          <p className="text-xs text-muted lg:col-span-3">
            Revenue is at menu price. Profit and margin use sales after discounts; each order’s discount is shared across its items.
          </p>
        </div>
      ) : tab === 'inventory' && inv ? (
        <div className="space-y-6">
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            {inv.byType.length === 0 && <p className="col-span-full text-sm text-muted">No stock movements in this range.</p>}
            {inv.byType.map((b) => (
              <Kpi key={b.type} label={MOVEMENT_LABEL[b.type]} value={formatCurrency(b.value)} sub={`${b.entries} entries`} />
            ))}
          </section>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <UsageTable usage={inv.usage} />
            <WasteTable waste={inv.waste} />
          </div>
        </div>
      ) : (
        <p className="py-16 text-center text-sm text-muted">Could not load the report.</p>
      )}
    </AppShell>
  );
}

/** Pager for report tables. Hidden when printing; pick 100 rows per page to print more. */
function ReportPager({
  pager,
}: {
  pager: { page: number; pageSize: number; total: number; setPage: (p: number) => void; setPageSize: (s: number) => void };
}) {
  return (
    <Pagination
      className="print:hidden"
      page={pager.page}
      pageSize={pager.pageSize}
      total={pager.total}
      onPageChange={pager.setPage}
      onPageSizeChange={pager.setPageSize}
    />
  );
}

function TopItemsTable({ items }: { items: SalesReport['topItems'] }) {
  const pager = useClientPagination(items);
  return (
    <section className="card overflow-x-auto lg:col-span-2">
      <table className="table-shell min-w-[560px]">
        <thead>
          <tr>
            <th>Item</th>
            <th className="text-right">Sold</th>
            <th className="text-right">Revenue</th>
            <th className="text-right">Cost</th>
            <th className="text-right">Profit</th>
            <th className="text-right">Margin</th>
          </tr>
        </thead>
        <tbody>
          {items.length === 0 && (
            <tr>
              <td colSpan={6} className="py-10 text-center text-muted">
                No items sold in this range.
              </td>
            </tr>
          )}
          {pager.pageItems.map((i) => {
            const margin = i.netSales ? (i.profit / i.netSales) * 100 : 0;
            return (
              <tr key={i.menuItemId}>
                <td>
                  <span className="font-medium">{i.name}</span>
                  <span className="block text-xs text-muted">{i.category}</span>
                </td>
                <td className="text-right num">{formatNumber(i.quantity)}</td>
                <td className="text-right num">{formatCurrency(i.revenue)}</td>
                <td className="text-right num text-muted">{formatCurrency(i.cost)}</td>
                <td className={cn('text-right num font-medium', i.profit < 0 && 'text-danger-600')}>{formatCurrency(i.profit)}</td>
                <td className="text-right num">{formatNumber(margin, 1)}%</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <ReportPager pager={pager} />
    </section>
  );
}

function UsageTable({ usage }: { usage: InventoryReport['usage'] }) {
  const pager = useClientPagination(usage, 10);
  return (
    <section className="card overflow-x-auto">
      <h2 className="px-4 py-3 font-semibold">Ingredient usage (sales)</h2>
      <table className="table-shell min-w-[340px]">
        <thead>
          <tr>
            <th>Item</th>
            <th className="text-right">Used</th>
            <th className="text-right">Cost</th>
          </tr>
        </thead>
        <tbody>
          {usage.length === 0 && (
            <tr>
              <td colSpan={3} className="py-8 text-center text-muted">
                Nothing used.
              </td>
            </tr>
          )}
          {pager.pageItems.map((u) => (
            <tr key={u.stockItemId}>
              <td className="font-medium">{u.name}</td>
              <td className="text-right num whitespace-nowrap">{formatQty(u.used, u.unit)}</td>
              <td className="text-right num">{formatCurrency(u.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <ReportPager pager={pager} />
    </section>
  );
}

function WasteTable({ waste }: { waste: InventoryReport['waste'] }) {
  const pager = useClientPagination(waste, 10);
  return (
    <section className="card overflow-x-auto">
      <h2 className="px-4 py-3 font-semibold">Waste log</h2>
      <table className="table-shell min-w-[480px]">
        <thead>
          <tr>
            <th>When</th>
            <th>Item</th>
            <th className="text-right">Qty</th>
            <th className="text-right">Value</th>
          </tr>
        </thead>
        <tbody>
          {waste.length === 0 && (
            <tr>
              <td colSpan={4} className="py-8 text-center text-muted">
                No waste recorded.
              </td>
            </tr>
          )}
          {pager.pageItems.map((w) => (
            <tr key={w.id}>
              <td className="whitespace-nowrap text-muted">{formatDate(w.createdAt)}</td>
              <td>
                <span className="font-medium">{w.stockItem.name}</span>
                <span className="block text-xs text-muted">
                  {w.reason || '—'}
                  {w.by ? ` · ${w.by}` : ''}
                </span>
              </td>
              <td className="text-right num whitespace-nowrap">{formatQty(Math.abs(w.quantity), w.stockItem.unit)}</td>
              <td className="text-right num">{formatCurrency(w.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <ReportPager pager={pager} />
    </section>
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

function Row({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div className="flex justify-between border-b border-line py-1.5">
      <dt className={cn('text-muted', strong && 'font-semibold text-ink')}>{label}</dt>
      <dd className={cn('num', strong && 'font-semibold')}>{formatCurrency(value)}</dd>
    </div>
  );
}
