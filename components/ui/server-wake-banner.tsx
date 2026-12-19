'use client';

import { Loader2 } from 'lucide-react';
import { useServerWaking } from '@/hooks/use-server-waking';

export function ServerWakeBanner() {
  const waking = useServerWaking();

  if (!waking) return null;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex justify-center px-4 pt-4"
      role="status"
      aria-live="polite"
    >
      <div className="pointer-events-auto flex items-center justify-center rounded-full border border-brand-200 bg-white p-2.5 shadow-lg">
        <Loader2 className="h-5 w-5 animate-spin text-brand-600" aria-hidden />
        <span className="sr-only">Loading</span>
      </div>
    </div>
  );
}
