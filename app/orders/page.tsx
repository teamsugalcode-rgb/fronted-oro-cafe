'use client';

import { useState } from 'react';
import Link from 'next/link';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell, LoadingTableRow } from '@/components/ui/loading-panel';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { DateRange } from '@/components/ui/date-range';
import { BarBadge, PaymentBadge } from '@/components/orders/status-badges';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { usePageState } from '@/hooks/use-pagination';
import { ordersApi } from '@/lib/resources';
import { ORDER_SOURCE_LABEL, formatCurrency, formatTime, formatDay, orderSubtitle, shopToday } from '@/lib/utils';
import type { OrderSource, PaymentStatus } from '@/types';

export default function OrdersPage() {
  const { ready } = useRequireAuth(['orders.manage', 'reports.view']);
  const [from, setFrom] = useState(shopToday());
  const [to, setTo] = useState(shopToday());
  const [status, setStatus] = useState<PaymentStatus | ''>('');
  const [source, setSource] = useState<OrderSource | ''>('');
  const [search, setSearch] = useState('');
  const { page, setPage, pageSize, setPageSize, resetPage } = usePageState();

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['orders', from, to, status, source, search, page, pageSize],
    queryFn: () =>
      ordersApi.page({
        page,
        pageSize,
        from,
        to,
        paymentStatus: status || undefined,
        source: source || undefined,
        search: search.trim() || undefined,
      }),
    enabled: ready,
    placeholderData: keepPreviousData,
  });

  if (!ready) return <AuthLoadingShell />;

  return (
    <AppShell>
      <PageHeader title="Orders" description="Every order rung up at the counter, kiosk or table QR." onRefresh={() => refetch()} isRefreshing={isFetching} />

      <div className="card mb-4 flex flex-col gap-3 p-4 lg:flex-row lg:items-end lg:justify-between">
        <DateRange from={from} to={to} onChange={(f, t) => { setFrom(f); setTo(t); resetPage(); }} />
        <div className="flex flex-wrap gap-2">
          <select className="input w-auto" aria-label="Payment status" value={status} onChange={(e) => { setStatus(e.target.value as PaymentStatus | ''); resetPage(); }}>
            <option value="">All statuses</option>
            <option value="PAID">Paid</option>
            <option value="UNPAID">Unpaid</option>
            <option value="VOIDED">Voided</option>
          </select>
          <select className="input w-auto" aria-label="Source" value={source} onChange={(e) => { setSource(e.target.value as OrderSource | ''); resetPage(); }}>
            <option value="">All sources</option>
            <option value="POS">Counter</option>
            <option value="KIOSK">Kiosk</option>
            <option value="QR">Table QR</option>
          </select>
          <input type="search" className="input w-full sm:w-44" aria-label="Order number or name" placeholder="# or name" value={search} onChange={(e) => { setSearch(e.target.value); resetPage(); }} />
        </div>
      </div>

      <div className="card overflow-x-auto">
        <table className="table-shell">
          <thead>
            <tr>
              <th>Order</th>
              <th>Time</th>
              <th>Customer</th>
              <th>Source</th>
              <th className="text-right">Items</th>
              <th className="text-right">Total</th>
              <th>Payment</th>
              <th>Bar</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <LoadingTableRow colSpan={8} />}
            {data?.data.length === 0 && <tr><td colSpan={8} className="py-10 text-center text-muted">No orders in this range.</td></tr>}
            {data?.data.map((o) => (
              <tr key={o.id} className="hover:bg-brand-50/60">
                <td><Link href={`/orders/${o.id}`} className="font-display font-bold hover:underline">{o.number}</Link></td>
                <td className="whitespace-nowrap text-muted">{from !== to && `${formatDay(o.createdAt)} · `}{formatTime(o.createdAt)}</td>
                <td>{orderSubtitle(o)}</td>
                <td className="text-muted">{ORDER_SOURCE_LABEL[o.source]}</td>
                <td className="num text-right">{o.items.reduce((s, i) => s + i.quantity, 0)}</td>
                <td className="num text-right font-semibold">{formatCurrency(o.total)}</td>
                <td><PaymentBadge status={o.paymentStatus} /></td>
                <td><BarBadge status={o.barStatus} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination page={page} pageSize={pageSize} total={data?.total ?? 0} onPageChange={setPage} onPageSizeChange={setPageSize} />
      </div>
    </AppShell>
  );
}
