'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth-store';
import { authApi } from '@/lib/resources';
import { homeFor } from '@/lib/nav';

/** Redirects to /login when signed out, or to the user's home screen when they lack ALL of the given permissions. */
export function useRequireAuth(requiredPermission?: string | string[]) {
  const required = requiredPermission === undefined ? [] : ([] as string[]).concat(requiredPermission);
  const requiredKey = required.join(',');
  const router = useRouter();
  const { accessToken, user, setUser, clearSession, hasPermission, _hasHydrated } = useAuthStore();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (!_hasHydrated) return;

    let cancelled = false;

    const run = async () => {
      if (!accessToken) {
        router.replace('/login');
        return;
      }

      try {
        const profile = await authApi.me();
        if (cancelled) return;
        setUser({
          id: profile.id,
          username: profile.username,
          email: profile.email,
          fullName: profile.fullName,
          roles: profile.roles ?? [],
          permissions: profile.permissions ?? [],
        });

        if (required.length && !required.some((p) => (profile.permissions ?? []).includes(p))) {
          router.replace(homeFor(profile.permissions ?? []));
          return;
        }

        setChecked(true);
      } catch {
        if (cancelled) return;
        clearSession();
        router.replace('/login');
      }
    };

    void run();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken, requiredKey, _hasHydrated]);

  return {
    ready: checked,
    user,
    hasPermission,
  };
}
