import {
  BarChart3,
  ClipboardCheck,
  ClipboardList,
  Coffee,
  LayoutDashboard,
  ListChecks,
  Package,
  Receipt,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Store,
  Users,
} from 'lucide-react';

export type NavItem = {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  /** Any one of these grants access. */
  permissions?: string[];
  section: 'Front of house' | 'Back office' | 'Admin';
};

export const NAV: NavItem[] = [
  { href: '/pos', label: 'Order', icon: Store, permissions: ['orders.manage'], section: 'Front of house' },
  { href: '/barista', label: 'Barista queue', icon: Coffee, permissions: ['bar.manage'], section: 'Front of house' },
  { href: '/orders', label: 'Orders', icon: Receipt, permissions: ['orders.manage', 'reports.view'], section: 'Front of house' },
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, permissions: ['reports.view'], section: 'Back office' },
  { href: '/inventory', label: 'Inventory', icon: Package, permissions: ['inventory.manage'], section: 'Back office' },
  { href: '/inventory/counts', label: 'Stock count', icon: ClipboardCheck, permissions: ['stock_counts.manage'], section: 'Back office' },
  { href: '/menu', label: 'Menu & recipes', icon: ClipboardList, permissions: ['menu.manage'], section: 'Back office' },
  { href: '/menu/options', label: 'Menu options', icon: SlidersHorizontal, permissions: ['menu.manage'], section: 'Back office' },
  { href: '/reports', label: 'Reports', icon: BarChart3, permissions: ['reports.view'], section: 'Back office' },
  { href: '/users', label: 'Staff', icon: Users, permissions: ['users.manage'], section: 'Admin' },
  { href: '/roles/permissions', label: 'Roles', icon: ShieldCheck, permissions: ['roles.manage'], section: 'Admin' },
  { href: '/settings', label: 'Settings', icon: Settings, permissions: ['settings.manage'], section: 'Admin' },
  { href: '/audit-log', label: 'Audit log', icon: ListChecks, permissions: ['audit_logs.view'], section: 'Admin' },
];

export function canSee(item: NavItem, permissions: string[]) {
  return !item.permissions || item.permissions.some((p) => permissions.includes(p));
}

/** Longest nav entry matching the path (so /inventory/counts beats /inventory). */
export function matchNavItem(pathname: string | null): NavItem | undefined {
  if (!pathname) return undefined;
  return NAV.filter((item) => pathname === item.href || pathname.startsWith(item.href + '/')).sort(
    (a, b) => b.href.length - a.href.length,
  )[0];
}

/** Where a user lands after login: the first screen they are allowed to use. */
export function homeFor(permissions: string[]): string {
  if (permissions.includes('reports.view')) return '/dashboard';
  return NAV.find((n) => canSee(n, permissions))?.href ?? '/no-access';
}
