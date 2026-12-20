'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell, LoadingTableRow } from '@/components/ui/loading-panel';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { useClientPagination } from '@/hooks/use-pagination';
import { apiError, stockCountsApi } from '@/lib/resources';
import { cn, formatCurrency, formatDate } from '@/lib/utils';

export default function StockCountsPage() {
  const { ready } = useRequireAuth('stock_counts.manage');
  const router = useRouter();
  const { data: counts, isLoading, refetch } = useQuery({ queryKey: ['stock-counts'], queryFn: stockCountsApi.list, enabled: ready });
  const draft = counts?.find((c) => c.status === 'DRAFT');
  const pager = useClientPagination(counts);

  const start = useMutation({
    mutationFn: (type: 'DAILY' | 'FULL') => stockCountsApi.create(type),
    onSuccess: (c) => router.push(`/inventory/counts/${c.id}`),
    onError: (e) => toast.error(apiError(e, 'Could not start the count')),
  });

  if (!ready) return <AuthLoadingShell />;

  return (
    <AppShell>
      <PageHeader title="Stock count" description="Count what is on the shelf; posting corrects the ledger." onRefresh={() => refetch()} />

      {draft ? (
        <div className="card mb-6 flex flex-col gap-3 border-warn-200 bg-warn-50 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="font-semibold text-warn-700">A {draft.type.toLowerCase()} count is in progress</div>
            <div className="text-sm text-warn-700">
              Started {formatDate(draft.createdAt)} · {draft.summary.itemsCounted} of {draft.summary.itemsTotal} counted
            </div>
          </div>
          <Link href={`/inventory/counts/${draft.id}`} className="btn-accent">Continue count</Link>
        </div>
      ) : (
        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <StartCard
            title="Daily count"
            body="Closing count of fast-moving items: beans, milk, cups, pastries. Takes a few minutes."
            disabled={start.isPending}
            onStart={() => start.mutate('DAILY')}
          />
          <StartCard
            title="Full count"
            body="Every active stock item. Do this weekly or at month end."
            disabled={start.isPending}
            onStart={() => start.mutate('FULL')}
          />
        </div>
      )}

      <h2 className="mb-3 font-display text-lg font-bold">History</h2>
      <div className="card overflow-x-auto">
        <table className="table-shell">
          <thead>
            <tr>
              <th>Started</th>
              <th>Type</th>
              <th>Status</th>
              <th className="text-right">Items</th>
              <th className="text-right">With variance</th>
              <th className="text-right">Variance value</th>
              <th>By</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <LoadingTableRow colSpan={7} />}
            {counts?.length === 0 && <tr><td colSpan={7} className="py-8 text-center text-muted">No counts yet.</td></tr>}
            {pager.pageItems.map((c) => (
              <tr key={c.id} className="hover:bg-brand-50/60">
                <td>
                  <Link href={`/inventory/counts/${c.id}`} className="font-semibold hover:underline">{formatDate(c.createdAt)}</Link>
                </td>
                <td>{c.type === 'DAILY' ? 'Daily' : 'Full'}</td>
                <td><span className={c.status === 'POSTED' ? 'badge-ok' : 'badge-warn'}>{c.status === 'POSTED' ? 'Posted' : 'Draft'}</span></td>
                <td className="num text-right">{c.summary.itemsCounted}/{c.summary.itemsTotal}</td>
                <td className="num text-right">{c.summary.itemsWithVariance}</td>
                <td className={cn('num text-right font-semibold', c.summary.varianceValue < 0 && 'text-danger-600')}>
                  {formatCurrency(c.summary.varianceValue)}
                </td>
                <td className="text-muted">{c.createdBy?.fullName ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination page={pager.page} pageSize={pager.pageSize} total={pager.total} onPageChange={pager.setPage} onPageSizeChange={pager.setPageSize} />
      </div>
    </AppShell>
  );
}

function StartCard({ title, body, onStart, disabled }: { title: string; body: string; onStart: () => void; disabled: boolean }) {
  return (
    <div className="card flex flex-col gap-3 p-5">
      <div className="font-display text-lg font-bold">{title}</div>
      <p className="flex-1 text-sm text-muted">{body}</p>
      <button type="button" className="btn-accent self-start" disabled={disabled} onClick={onStart}>Start {title.toLowerCase()}</button>
    </div>
  );
}
