'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { apiError, authApi } from '@/lib/resources';
import { useAuthStore } from '@/store/auth-store';
import { homeFor } from '@/lib/nav';

export default function LoginPage() {
  const router = useRouter();
  const setSession = useAuthStore((s) => s.setSession);
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const hasHydrated = useAuthStore((s) => s._hasHydrated);
  const [emailOrUsername, setEmailOrUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (hasHydrated && accessToken) router.replace(homeFor(user?.permissions ?? []));
  }, [hasHydrated, accessToken, router, user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const data = await authApi.login(emailOrUsername, password);
      const permissions = data.user.permissions ?? [];
      setSession(data.accessToken, data.refreshToken, { ...data.user, roles: data.user.roles ?? [], permissions });
      router.push(homeFor(permissions));
    } catch (err) {
      toast.error(apiError(err, 'Login failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2">
      <div className="hidden lg:flex flex-col justify-between bg-roast-950 p-12 text-white">
        <div>
          <img src="/brand/oro-cafe-logo.jpg" alt="ORO Cafe Kitchen" className="h-40 w-auto rounded-3xl bg-white p-4" />
        </div>
        <div>
          <p className="font-display text-4xl font-bold leading-tight">Orders, bar and back office in one place.</p>
          <p className="mt-4 max-w-md text-white/65">
            Ring up orders at the counter, send them to the bar, and keep beans, milk and cups counted as you sell.
          </p>
        </div>
        <p className="text-sm text-white/45">Staff sign-in</p>
      </div>

      <div className="flex items-center justify-center bg-cream px-4 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden flex flex-col items-center gap-3 text-center">
            <img src="/brand/oro-cafe-logo.jpg" alt="" className="h-28 w-auto rounded-2xl border border-line bg-white p-2" />
            <span className="font-display text-lg font-bold">ORO Cafe Kitchen</span>
          </div>
          <h1 className="font-display text-2xl font-bold">Sign in</h1>
          <p className="mt-1 text-sm text-muted">Use your staff username or email.</p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="label" htmlFor="login-user">Username or email</label>
              <input
                id="login-user"
                className="input"
                value={emailOrUsername}
                onChange={(e) => setEmailOrUsername(e.target.value)}
                autoComplete="username"
                required
                autoFocus
              />
            </div>
            <div>
              <label className="label" htmlFor="login-pass">Password</label>
              <input
                id="login-pass"
                className="input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
            </div>
            <button type="submit" disabled={loading} className="btn-accent w-full">
              {loading ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
