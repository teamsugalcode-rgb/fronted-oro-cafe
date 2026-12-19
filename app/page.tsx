'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { LoadingPanel } from '@/components/ui/loading-panel';
import { useAuthStore } from '@/store/auth-store';
import { homeFor } from '@/lib/nav';

export default function RootPage() {
  const router = useRouter();
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const hasHydrated = useAuthStore((s) => s._hasHydrated);

  useEffect(() => {
    if (!hasHydrated) return;
    router.replace(accessToken ? homeFor(user?.permissions ?? []) : '/login');
  }, [accessToken, hasHydrated, router, user]);

  // Safety net: never stay blank if persist hydration stalls.
  useEffect(() => {
    const t = window.setTimeout(() => {
      if (!useAuthStore.getState()._hasHydrated) {
        useAuthStore.getState().setHasHydrated(true);
      }
    }, 500);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center bg-cream">
      <LoadingPanel />
    </div>
  );
}
