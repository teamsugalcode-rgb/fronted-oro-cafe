'use client';

import { Loader2 } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { cn } from '@/lib/utils';

type LoadingPanelProps = {
  label?: string;
  className?: string;
  /** Compact for inline / card sections */
  compact?: boolean;
};

export function LoadingPanel({
  label = 'Loading…',
  className,
  compact = false,
}: LoadingPanelProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-3 text-black/40',
        compact ? 'py-8' : 'py-16',
        className,
      )}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <Loader2
        className={cn('animate-spin text-brand-600', compact ? 'h-5 w-5' : 'h-6 w-6')}
        aria-hidden
      />
      <p className="text-sm">{label}</p>
    </div>
  );
}

export function LoadingTableRow({
  colSpan,
  label = 'Loading…',
}: {
  colSpan: number;
  label?: string;
}) {
  return (
    <tr>
      <td colSpan={colSpan} className="!p-0">
        <LoadingPanel label={label} compact />
      </td>
    </tr>
  );
}

/** Full-page auth / route gate while session or permission check runs. */
export function AuthLoadingShell({ label = 'Loading…' }: { label?: string }) {
  return (
    <AppShell>
      <LoadingPanel label={label} />
    </AppShell>
  );
}
