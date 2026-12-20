import { RefreshButton } from './refresh-button';

export function PageHeader({
  title,
  description,
  action,
  onRefresh,
  isRefreshing,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  /** When set, a Refresh button is shown next to the action. */
  onRefresh?: () => Promise<unknown> | unknown;
  isRefreshing?: boolean;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold text-ink">{title}</h1>
        {description && <p className="text-sm text-black/50 mt-1">{description}</p>}
      </div>
      {(action || onRefresh) && (
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:max-w-full">
          {onRefresh && <RefreshButton onRefresh={onRefresh} isRefreshing={isRefreshing} />}
          {action && <div className="min-w-0 max-w-full flex-auto sm:flex-none [&>*]:w-full sm:[&>*]:w-auto">{action}</div>}
        </div>
      )}
    </div>
  );
}
