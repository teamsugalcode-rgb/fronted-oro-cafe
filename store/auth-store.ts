'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  fullName: string;
  roles: string[];
  permissions: string[];
}

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  user: AuthUser | null;
  _hasHydrated: boolean;
  setHasHydrated: (value: boolean) => void;
  setSession: (accessToken: string, refreshToken: string, user: AuthUser) => void;
  setAccessToken: (accessToken: string) => void;
  setUser: (user: AuthUser) => void;
  clearSession: () => void;
  hasRole: (role: string) => boolean;
  hasPermission: (permission: string) => boolean;
  hasAnyPermission: (...permissions: string[]) => boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      accessToken: null,
      refreshToken: null,
      user: null,
      _hasHydrated: false,
      setHasHydrated: (value) => set({ _hasHydrated: value }),
      setSession: (accessToken, refreshToken, user) =>
        set({
          accessToken,
          refreshToken,
          user: {
            ...user,
            roles: user.roles ?? [],
            permissions: user.permissions ?? [],
          },
        }),
      setAccessToken: (accessToken) => set({ accessToken }),
      setUser: (user) =>
        set({
          user: {
            ...user,
            roles: user.roles ?? [],
            permissions: user.permissions ?? [],
          },
        }),
      clearSession: () => set({ accessToken: null, refreshToken: null, user: null }),
      hasRole: (role: string) => !!get().user?.roles?.includes(role),
      hasPermission: (permission: string) => !!get().user?.permissions?.includes(permission),
      hasAnyPermission: (...permissions: string[]) => {
        const userPerms = get().user?.permissions ?? [];
        return permissions.some((p) => userPerms.includes(p));
      },
    }),
    {
      name: 'jojo-auth',
      partialize: (state) => ({
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        user: state.user,
      }),
      onRehydrateStorage: () => (state, error) => {
        if (error) {
          console.error('Auth store rehydration failed', error);
        }
        // Prefer action when available; fall back for early finish timing.
        if (state) {
          state.setHasHydrated(true);
        } else {
          useAuthStore.setState({ _hasHydrated: true });
        }
      },
    },
  ),
);

/** Call once from a client provider so hydration is marked even if the persist callback raced. */
export function ensureAuthStoreHydrated() {
  const mark = () => {
    if (!useAuthStore.getState()._hasHydrated) {
      useAuthStore.getState().setHasHydrated(true);
    }
  };

  const unsub = useAuthStore.persist.onFinishHydration(mark);
  if (useAuthStore.persist.hasHydrated()) {
    mark();
  }
  return unsub;
}
