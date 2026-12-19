'use client';

import Link from 'next/link';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell, LoadingTableRow } from '@/components/ui/loading-panel';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { usePageState } from '@/hooks/use-pagination';
import { auditLogApi } from '@/lib/resources';
import { formatDate } from '@/lib/utils';

type AuditEntry = {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  user: { id: string; fullName: string; username: string } | null;
};

export default function AuditLogPage() {
  const { ready } = useRequireAuth('audit_logs.view');
  const { page, setPage, pageSize, setPageSize } = usePageState();
  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['audit-log', page, pageSize],
    queryFn: () => auditLogApi.page<AuditEntry>({ page, pageSize }),
    enabled: ready,
    placeholderData: keepPreviousData,
  });
  const rows = data?.data;

  if (!ready) return <AuthLoadingShell />;

  return (
    <AppShell>
      <PageHeader
        title="Audit log"
        description="Voids and discounts, with who did them and why."
        onRefresh={refetch}
        isRefreshing={isFetching}
      />
      <div className="card overflow-x-auto">
        <table className="table-shell">
          <thead>
            <tr>
              <th>When</th>
              <th>Who</th>
              <th>Action</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <LoadingTableRow colSpan={4} />}
            {!isLoading && !rows?.length && (
              <tr>
                <td colSpan={4} className="py-10 text-center text-muted">
                  No entries.
                </td>
              </tr>
            )}
            {rows?.map((e) => (
              <tr key={e.id}>
                <td className="whitespace-nowrap text-muted">{formatDate(e.createdAt)}</td>
                <td>{e.user?.fullName ?? 'System'}</td>
                <td className="whitespace-nowrap">
                  <span className="badge-muted">{e.action}</span>{' '}
                  {e.entityType === 'Order' && e.entityId ? (
                    <Link href={`/orders/${e.entityId}`} className="font-medium text-brand-600 hover:underline">
                      Order
                    </Link>
                  ) : (
                    <span className="font-medium">{e.entityType}</span>
                  )}
                </td>
                <td className="min-w-[220px] max-w-md break-words text-xs text-muted">
                  {e.metadata
                    ? Object.entries(e.metadata)
                        .filter(([, v]) => v !== null && v !== undefined && v !== '')
                        .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`)
                        .join(' · ')
                    : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination page={page} pageSize={pageSize} total={data?.total ?? 0} onPageChange={setPage} onPageSizeChange={setPageSize} />
      </div>
    </AppShell>
  );
}
