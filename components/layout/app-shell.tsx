'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ChevronDown, ClipboardList, KeyRound, LogOut, Menu, Globe, LayoutList, Monitor, Tablet, X } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { useAuthStore } from '@/store/auth-store';
import { apiError, authApi, ordersApi } from '@/lib/resources';
import { NAV, NavItem, canSee, homeFor, matchNavItem } from '@/lib/nav';
import { cn } from '@/lib/utils';
import { Modal } from '@/components/ui/modal';

const SECTIONS: NavItem['section'][] = ['Front of house', 'Back office', 'Admin'];
const COLLAPSED_KEY = 'jojo-sidebar-collapsed';

export function AppShell({
  children,
  fullBleed = false,
}: {
  children: React.ReactNode;
  /** POS / barista screens use the whole viewport with no page padding. */
  fullBleed?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, clearSession, setSession } = useAuthStore();
  const permissions = user?.permissions ?? [];
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  // Desktop only: shrink the side menu to icons. Remembered in this browser.
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => setCollapsed(localStorage.getItem(COLLAPSED_KEY) === '1'), []);
  const toggleCollapsed = () =>
    setCollapsed((c) => {
      localStorage.setItem(COLLAPSED_KEY, c ? '0' : '1');
      return !c;
    });
  /** Hide labels when collapsed (desktop); the phone drawer always shows them. */
  const hideLabel = collapsed && 'lg:sr-only';
  const userMenuRef = useRef<HTMLDivElement>(null);

  const visibleNav = useMemo(() => NAV.filter((item) => canSee(item, permissions)), [permissions]);
  const active = matchNavItem(pathname);

  // Unpaid orders badge on the user name, only for users with access to the Order screen.
  // Shares its cache with that screen.
  const canManageOrders = permissions.includes('orders.manage');
  const { data: openOrders } = useQuery({
    queryKey: ['orders-open'],
    queryFn: ordersApi.open,
    enabled: canManageOrders,
    refetchInterval: 15_000,
  });
  const openCount = canManageOrders ? (openOrders?.length ?? 0) : 0;
  const openCountLabel = openCount > 99 ? '99+' : openCount;

  useEffect(() => {
    setMobileNavOpen(false);
    setUserMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (active && user && !canSee(active, permissions)) router.replace(homeFor(permissions));
  }, [active, permissions, router, user]);

  useEffect(() => {
    if (!userMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (!userMenuRef.current?.contains(e.target as Node)) setUserMenuOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setUserMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [userMenuOpen]);

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore
    }
    clearSession();
    router.replace('/login');
  };

  return (
    <div className="min-h-screen flex bg-cream">
      {mobileNavOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-64 max-w-[85vw] flex-col bg-roast-950 print:hidden text-white transition-[transform,width] lg:sticky lg:top-0 lg:h-screen lg:translate-x-0',
          collapsed ? 'lg:w-[68px]' : 'lg:w-56',
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
        )}
      >
        <div className={cn('flex items-center gap-2.5 px-5 pt-6 pb-5', collapsed && 'lg:flex-col lg:px-0')}>
          {collapsed && (
            <img src="/brand/oro-cafe-logo.jpg" alt="" className="hidden h-auto w-12 rounded-md bg-white p-0.5 lg:block" />
          )}
          <div className={cn('min-w-0 flex-1', hideLabel)}>
            <img
              src="/brand/oro-cafe-logo.jpg"
              alt="ORO Cafe Kitchen"
              className="block h-auto max-h-16 w-full rounded-lg bg-white object-contain p-1.5"
            />
          </div>
          <button
            type="button"
            aria-label={collapsed ? 'Expand side menu' : 'Collapse side menu'}
            title={collapsed ? 'Expand menu' : 'Collapse menu'}
            aria-expanded={!collapsed}
            className={cn('hidden rounded-md p-2 text-white/60 hover:bg-white/5 hover:text-white lg:block', !collapsed && 'ml-auto')}
            onClick={toggleCollapsed}
          >
            <Menu size={20} aria-hidden />
          </button>
          <button
            type="button"
            aria-label="Close navigation menu"
            className="ml-auto rounded-md p-2 text-white/70 hover:bg-white/5 hover:text-white lg:hidden"
            onClick={() => setMobileNavOpen(false)}
          >
            <X size={18} />
          </button>
        </div>

        <nav aria-label="Main" className={cn('flex-1 overflow-y-auto px-3 pb-4', collapsed && 'lg:px-2.5')}>
          {SECTIONS.map((section, si) => {
            const items = visibleNav.filter((n) => n.section === section);
            if (!items.length) return null;
            return (
              <div key={section} className="mb-4">
                <div className={cn('px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/45', collapsed && 'lg:hidden')}>
                  {section}
                </div>
                {collapsed && si > 0 && <div className="mx-2 mb-3 hidden border-t border-white/10 lg:block" />}
                <div className="space-y-0.5">
                  {items.map((item) => {
                    const Icon = item.icon;
                    const isActive = active?.href === item.href;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        aria-current={isActive ? 'page' : undefined}
                        title={collapsed ? item.label : undefined}
                        className={cn(
                          'flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm transition-colors',
                          collapsed && 'lg:justify-center lg:px-0',
                          isActive
                            ? 'bg-roast-800 font-semibold text-white'
                            : 'text-white/75 hover:bg-white/5 hover:text-white',
                        )}
                      >
                        <Icon size={17} aria-hidden className="shrink-0" />
                        <span className={cn(hideLabel)}>{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}

          <div className="mb-2">
            <div className={cn('px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/45', collapsed && 'lg:hidden')}>
              Customer screens
            </div>
            {collapsed && <div className="mx-2 mb-3 hidden border-t border-white/10 lg:block" />}
            {[
              { href: '/display', label: 'Customer display', icon: Monitor },
              { href: '/board', label: 'Order status board', icon: LayoutList },
              { href: '/kiosk', label: 'Self-order kiosk', icon: Tablet },
              { href: '/online', label: 'Online ordering', icon: Globe },
            ].map((s) => (
              <a
                key={s.href}
                href={s.href}
                target="_blank"
                rel="noreferrer"
                title={collapsed ? `${s.label} (opens in a new tab)` : undefined}
                className={cn(
                  'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-white/75 hover:bg-white/5 hover:text-white',
                  collapsed && 'lg:justify-center lg:px-0 lg:py-2.5',
                )}
              >
                <s.icon size={16} aria-hidden className="shrink-0" />
                <span className={cn(hideLabel)}>{s.label}</span>
              </a>
            ))}
          </div>
        </nav>

        <div className={cn('border-t border-white/10 px-5 py-4', collapsed && 'lg:px-2.5')} ref={userMenuRef}>
          <div className="relative">
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={userMenuOpen}
              title={collapsed ? user?.fullName : undefined}
              onClick={() => setUserMenuOpen((o) => !o)}
              className={cn('flex w-full items-center gap-2 rounded-lg px-1 py-1 text-left hover:bg-white/5', collapsed && 'lg:justify-center')}
            >
              {collapsed && openCount > 0 && (
                <span
                  aria-hidden
                  className="num absolute -right-1 -top-1.5 hidden h-5 min-w-[20px] items-center justify-center rounded-full bg-danger-600 px-1 text-xs font-bold text-white ring-2 ring-roast-950 lg:flex"
                >
                  {openCountLabel}
                </span>
              )}
              {collapsed && (
                <span className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-full bg-roast-800 text-sm font-semibold lg:flex" aria-hidden>
                  {(user?.fullName ?? '?')
                    .split(/\s+/)
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((w) => w[0]?.toUpperCase())
                    .join('')}
                </span>
              )}
              <div className={cn('min-w-0 flex-1', hideLabel)}>
                <div className="truncate text-sm font-semibold">{user?.fullName}</div>
                <div className="truncate text-xs text-white/55">
                  {user?.roles?.map((r) => r.charAt(0) + r.slice(1).toLowerCase()).join(', ') || 'Staff'}
                </div>
              </div>
              {openCount > 0 && (
                <span
                  className={cn(
                    'num flex h-6 min-w-[24px] shrink-0 items-center justify-center rounded-full bg-danger-600 px-1.5 text-xs font-bold text-white',
                    hideLabel,
                  )}
                >
                  {openCountLabel}
                  <span className="sr-only"> open orders</span>
                </span>
              )}
              <ChevronDown
                size={14}
                className={cn('shrink-0 text-white/50 transition-transform', userMenuOpen && 'rotate-180', collapsed && 'lg:hidden')}
              />
            </button>
            {userMenuOpen && (
              <div
                role="menu"
                className={cn(
                  'absolute bottom-full left-0 z-40 mb-2 w-full overflow-hidden rounded-lg border border-line bg-white py-1 text-ink shadow-lg',
                  collapsed && 'lg:w-48',
                )}
              >
                {canManageOrders && (
                  <Link
                    href="/pos?open=1"
                    role="menuitem"
                    className="flex w-full items-center gap-2.5 border-b border-line px-3 py-2.5 text-left text-sm hover:bg-brand-50"
                    onClick={() => {
                      setUserMenuOpen(false);
                      setMobileNavOpen(false);
                    }}
                  >
                    <ClipboardList size={15} className="text-muted" aria-hidden /> Open orders
                    {openCount > 0 && (
                      <span className="num ml-auto flex h-5 min-w-[20px] items-center justify-center rounded-full bg-danger-600 px-1 text-xs font-bold text-white">
                        {openCountLabel}
                      </span>
                    )}
                  </Link>
                )}
                <button
                  type="button"
                  role="menuitem"
                  className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm hover:bg-brand-50"
                  onClick={() => {
                    setUserMenuOpen(false);
                    setChangePasswordOpen(true);
                  }}
                >
                  <KeyRound size={15} className="text-muted" /> Change password
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm hover:bg-brand-50"
                  onClick={() => void handleLogout()}
                >
                  <LogOut size={15} className="text-muted" /> Log out
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-cream/95 px-4 py-2.5 backdrop-blur lg:hidden">
          <button
            type="button"
            aria-label="Open navigation menu"
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-line bg-white"
            onClick={() => setMobileNavOpen(true)}
          >
            <Menu size={18} />
          </button>
          <div className="font-display text-sm font-bold">ORO Cafe Kitchen</div>
          <div className="ml-auto truncate text-sm text-muted">{active?.label}</div>
        </header>
        {fullBleed ? (
          <div className="flex min-h-0 flex-1 flex-col">{children}</div>
        ) : (
          <div className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-8">{children}</div>
        )}
      </main>

      <ChangePasswordModal
        open={changePasswordOpen}
        onClose={() => setChangePasswordOpen(false)}
        onChanged={(access, refresh) => user && setSession(access, refresh, user)}
      />
    </div>
  );
}

function ChangePasswordModal({
  open,
  onClose,
  onChanged,
}: {
  open: boolean;
  onClose: () => void;
  onChanged: (accessToken: string, refreshToken: string) => void;
}) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);

  const close = () => {
    setCurrent('');
    setNext('');
    setConfirm('');
    onClose();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (next.length < 6) return toast.error('New password must be at least 6 characters');
    if (next !== confirm) return toast.error('New password and confirmation do not match');
    if (current === next) return toast.error('New password must be different from the current password');
    setSaving(true);
    try {
      const data = await authApi.changePassword(current, next);
      if (data?.accessToken && data?.refreshToken) onChanged(data.accessToken, data.refreshToken);
      toast.success('Password changed');
      close();
    } catch (err) {
      toast.error(apiError(err, 'Failed to change password'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={close} title="Change password" width="max-w-md">
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label" htmlFor="pw-current">Current password</label>
          <input id="pw-current" className="input" type="password" value={current} onChange={(e) => setCurrent(e.target.value)} required autoFocus autoComplete="current-password" />
        </div>
        <div>
          <label className="label" htmlFor="pw-new">New password</label>
          <input id="pw-new" className="input" type="password" value={next} onChange={(e) => setNext(e.target.value)} required minLength={6} autoComplete="new-password" />
        </div>
        <div>
          <label className="label" htmlFor="pw-confirm">Confirm new password</label>
          <input id="pw-confirm" className="input" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required minLength={6} autoComplete="new-password" />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn-outline" onClick={close} disabled={saving}>Cancel</button>
          <button type="submit" className="btn-accent" disabled={saving}>{saving ? 'Saving…' : 'Update password'}</button>
        </div>
      </form>
    </Modal>
  );
}
