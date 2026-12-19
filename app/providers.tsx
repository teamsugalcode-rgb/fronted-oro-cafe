'use client';

import { useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import { AxiosError } from 'axios';
import { api } from '@/lib/api-client';
import { ServerWakeBanner } from '@/components/ui/server-wake-banner';
import { ensureAuthStoreHydrated } from '@/store/auth-store';

function shouldRetryRequest(failureCount: number, error: unknown) {
  if (failureCount >= 3) return false;
  if (!(error instanceof AxiosError)) return failureCount < 1;
  const status = error.response?.status;
  if (status && status >= 400 && status < 500 && status !== 408) return false;
  return true;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: shouldRetryRequest,
            retryDelay: (attempt) => Math.min(2000 * 2 ** attempt, 8000),
            refetchOnWindowFocus: false,
            staleTime: 10_000,
          },
        },
      }),
  );

  useEffect(() => ensureAuthStoreHydrated(), []);

  useEffect(() => {
    void api.get('/health').catch(() => undefined);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <ServerWakeBanner />
      {children}
      <Toaster position="top-right" toastOptions={{ style: { fontSize: '14px' } }} />
    </QueryClientProvider>
  );
}
