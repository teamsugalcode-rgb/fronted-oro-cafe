'use client';

import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';

type RefreshButtonProps = {
  /** Called on click; the icon spins until the returned promise settles. */
  onRefresh: () => Promise<unknown> | unknown;
  /** Also spin while a background refetch is running. */
  isRefreshing?: boolean;
  label?: string;
  className?: string;
};

export function RefreshButton({ onRefresh, isRefreshing, label = 'Refresh', className }: RefreshButtonProps) {
  const [busy, setBusy] = useState(false);
  const spinning = busy || !!isRefreshing;

  const handleClick = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={busy}
      className={cn('btn-outline', className)}
      title={label}
    >
      <RefreshCw size={16} className={cn(spinning && 'animate-spin')} />
      {label}
    </button>
  );
}
