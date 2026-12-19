import { api } from './api-client';
import type {
  BarQueue,
  BarStatus,
  DashboardSummary,
  DiningTable,
  DiscountType,
  KioskDevice,
  InventoryReport,
  InventorySummary,
  MenuCategory,
  MenuItem,
  ModifierGroup,
  MovementType,
  Order,
  OrderLineInput,
  OrderSource,
  OrderType,
  PageParams,
  Paginated,
  PaymentMethod,
  PaymentStatus,
  Permission,
  PublicMenu,
  PublicOrder,
  Role,
  SalesReport,
  ShopInfo,
  StockCategory,
  StockCount,
  StockItem,
  StockItemDetail,
  StockMovement,
  StockTracking,
  User,
} from '@/types';

/**
 * Normalises a list response into a page. A backend that returns the full array
 * ignores page/pageSize, so in that case the page is sliced here instead.
 */
function toPage<T>(body: Paginated<T> | T[], { page, pageSize }: PageParams): Paginated<T> {
  if (Array.isArray(body)) {
    const start = (page - 1) * pageSize;
    return { data: body.slice(start, start + pageSize), total: body.length, page, pageSize };
  }
  return body;
}

/** Pulls a readable message out of an API error. */
export function apiError(e: any, fallback = 'Something went wrong'): string {
  const m = e?.response?.data?.message;
  if (Array.isArray(m)) return m[0];
  return m || fallback;
}

// ---------- Auth ----------
export const authApi = {
  login: (emailOrUsername: string, password: string) =>
    api.post('/auth/login', { emailOrUsername, password }).then((r) => r.data),
  me: () => api.post('/auth/me').then((r) => r.data),
  logout: () => api.post('/auth/logout').then((r) => r.data),
  changePassword: (currentPassword: string, newPassword: string) =>
    api.post('/auth/change-password', { currentPassword, newPassword }).then((r) => r.data),
};

// ---------- Dashboard & reports ----------
export const dashboardApi = {
  summary: (): Promise<DashboardSummary> => api.get('/dashboard/summary').then((r) => r.data),
};

export const reportsApi = {
  sales: (from?: string, to?: string): Promise<SalesReport> =>
    api.get('/reports/sales', { params: { from, to } }).then((r) => r.data),
  inventory: (from?: string, to?: string): Promise<InventoryReport> =>
    api.get('/reports/inventory', { params: { from, to } }).then((r) => r.data),
};

// ---------- Inventory ----------
export type StockItemInput = {
  name: string;
  category: StockCategory;
  unit: string;
  reorderLevel?: number;
  avgCost?: number;
  openingQty?: number;
  countDaily?: boolean;
  expiresAt?: string | null;
  isActive?: boolean;
};

export const stockApi = {
  list: (params?: { search?: string; category?: StockCategory; low?: boolean; includeInactive?: boolean }): Promise<StockItem[]> =>
    api.get('/stock-items', { params }).then((r) => r.data),
  summary: (): Promise<InventorySummary> => api.get('/stock-items/summary').then((r) => r.data),
  get: (id: string): Promise<StockItemDetail> => api.get(`/stock-items/${id}`).then((r) => r.data),
  create: (data: StockItemInput) => api.post('/stock-items', data).then((r) => r.data),
  update: (id: string, data: Partial<StockItemInput>) => api.patch(`/stock-items/${id}`, data).then((r) => r.data),
  remove: (id: string) => api.delete(`/stock-items/${id}`).then((r) => r.data),
  receive: (data: { stockItemId: string; quantity: number; totalCost: number; supplier?: string; remarks?: string; expiresAt?: string }) =>
    api.post('/stock-items/receive', data).then((r) => r.data),
  waste: (data: { stockItemId: string; quantity: number; reason: string }) =>
    api.post('/stock-items/waste', data).then((r) => r.data),
  adjust: (data: { stockItemId: string; quantity: number; remarks: string }) =>
    api.post('/stock-items/adjust', data).then((r) => r.data),
  movements: (
    params: PageParams & { stockItemId?: string; movementType?: MovementType; from?: string; to?: string },
  ): Promise<Paginated<StockMovement>> =>
    api.get('/stock-items/movements', { params }).then((r) => toPage(r.data, params)),
};

export const stockCountsApi = {
  list: (): Promise<StockCount[]> => api.get('/stock-counts').then((r) => r.data),
  get: (id: string): Promise<StockCount> => api.get(`/stock-counts/${id}`).then((r) => r.data),
  create: (type: 'DAILY' | 'FULL'): Promise<StockCount> => api.post('/stock-counts', { type }).then((r) => r.data),
  update: (id: string, data: { notes?: string; lines?: Array<{ stockItemId: string; counted: number | null }> }): Promise<StockCount> =>
    api.patch(`/stock-counts/${id}`, data).then((r) => r.data),
  post: (id: string): Promise<StockCount> => api.post(`/stock-counts/${id}/post`).then((r) => r.data),
  remove: (id: string) => api.delete(`/stock-counts/${id}`).then((r) => r.data),
};

// ---------- Menu ----------
export type MenuItemInput = {
  name: string;
  description?: string;
  categoryId: string;
  basePrice: number;
  stockTracking?: StockTracking;
  directStockItemId?: string | null;
  needsBar?: boolean;
  isAvailable?: boolean;
  isActive?: boolean;
  sortOrder?: number;
  modifierGroupIds?: string[];
};

export const menuApi = {
  categories: (): Promise<MenuCategory[]> => api.get('/menu/categories').then((r) => r.data),
  createCategory: (data: { name: string; sortOrder?: number }) => api.post('/menu/categories', data).then((r) => r.data),
  updateCategory: (id: string, data: { name?: string; sortOrder?: number }) =>
    api.patch(`/menu/categories/${id}`, data).then((r) => r.data),
  removeCategory: (id: string) => api.delete(`/menu/categories/${id}`).then((r) => r.data),

  items: (params?: { categoryId?: string; search?: string; includeInactive?: boolean }): Promise<MenuItem[]> =>
    api.get('/menu/items', { params }).then((r) => r.data),
  item: (id: string): Promise<MenuItem> => api.get(`/menu/items/${id}`).then((r) => r.data),
  createItem: (data: MenuItemInput): Promise<MenuItem> => api.post('/menu/items', data).then((r) => r.data),
  updateItem: (id: string, data: Partial<MenuItemInput>): Promise<MenuItem> =>
    api.patch(`/menu/items/${id}`, data).then((r) => r.data),
  setRecipe: (id: string, lines: Array<{ stockItemId: string; quantity: number }>): Promise<MenuItem> =>
    api.put(`/menu/items/${id}/recipe`, { lines }).then((r) => r.data),
  removeItem: (id: string) => api.delete(`/menu/items/${id}`).then((r) => r.data),
  /** kind: menu photo or recipe photo. The server saves it as a resized WebP. */
  uploadImage: (id: string, kind: MenuImageKind, file: File): Promise<{ item: MenuItem; resized: boolean; bytes: number }> => {
    const body = new FormData();
    body.append('file', file);
    return api.post(`/menu/items/${id}/image/${kind}`, body, { timeout: 300_000 }).then((r) => r.data);
  },
  removeImage: (id: string, kind: MenuImageKind): Promise<MenuItem> =>
    api.delete(`/menu/items/${id}/image/${kind}`).then((r) => r.data),
};

export type MenuImageKind = 'menu' | 'recipe';

export type ModifierRuleInput =
  | { type: 'DELTA'; stockItemId: string; quantity: number; onlyIfUsed?: boolean }
  | { type: 'SWAP'; stockItemId: string; swapFromItemId: string };

export const modifiersApi = {
  groups: (): Promise<ModifierGroup[]> => api.get('/modifiers/groups').then((r) => r.data),
  createGroup: (data: { name: string; selection?: 'SINGLE' | 'MULTIPLE'; required?: boolean; sortOrder?: number }) =>
    api.post('/modifiers/groups', data).then((r) => r.data),
  updateGroup: (id: string, data: { name?: string; selection?: 'SINGLE' | 'MULTIPLE'; required?: boolean; sortOrder?: number }) =>
    api.patch(`/modifiers/groups/${id}`, data).then((r) => r.data),
  removeGroup: (id: string) => api.delete(`/modifiers/groups/${id}`).then((r) => r.data),
  create: (data: { groupId: string; name: string; priceDelta?: number; isDefault?: boolean }) =>
    api.post('/modifiers', data).then((r) => r.data),
  update: (id: string, data: { name?: string; priceDelta?: number; isDefault?: boolean; isActive?: boolean; sortOrder?: number }) =>
    api.patch(`/modifiers/${id}`, data).then((r) => r.data),
  remove: (id: string) => api.delete(`/modifiers/${id}`).then((r) => r.data),
  setRules: (id: string, rules: ModifierRuleInput[]) => api.put(`/modifiers/${id}/rules`, { rules }).then((r) => r.data),
};

// ---------- Orders ----------
export type OrderInput = {
  type: OrderType;
  tableNo?: string | null;
  customerName?: string | null;
  notes?: string | null;
  items: OrderLineInput[];
};

export type OnlineOrderInput = {
  type: 'PICKUP' | 'DELIVERY';
  customerName: string;
  customerPhone: string;
  deliveryAddress?: string;
  notes?: string;
  items: Array<{ menuItemId: string; quantity: number; modifierIds?: string[] }>;
  /** Spam trap: always empty from real customers. */
  website?: string;
};

export const ordersApi = {
  page: (
    params: PageParams & { from?: string; to?: string; paymentStatus?: PaymentStatus; source?: OrderSource; search?: string },
  ): Promise<Paginated<Order>> => api.get('/orders', { params }).then((r) => toPage(r.data, params)),
  open: (): Promise<Order[]> => api.get('/orders/open').then((r) => r.data),
  queue: (): Promise<BarQueue> => api.get('/orders/queue').then((r) => r.data),
  get: (id: string): Promise<Order> => api.get(`/orders/${id}`).then((r) => r.data),
  create: (data: OrderInput): Promise<Order> => api.post('/orders', data).then((r) => r.data),
  update: (id: string, data: Partial<OrderInput>): Promise<Order> => api.patch(`/orders/${id}`, data).then((r) => r.data),
  discount: (id: string, data: { discountType: DiscountType; promoPercent?: number; promoAmount?: number }): Promise<Order> =>
    api.post(`/orders/${id}/discount`, data).then((r) => r.data),
  pay: (id: string, data: { method: PaymentMethod; tendered?: number; reference?: string }): Promise<Order> =>
    api.post(`/orders/${id}/pay`, data).then((r) => r.data),
  barStatus: (id: string, status: Exclude<BarStatus, 'NOT_SENT'>): Promise<Order> =>
    api.post(`/orders/${id}/bar-status`, { status }).then((r) => r.data),
  void: (id: string, reason: string): Promise<Order> => api.post(`/orders/${id}/void`, { reason }).then((r) => r.data),
  remove: (id: string) => api.delete(`/orders/${id}`).then((r) => r.data),
};

// ---------- Public (customer screens, no login) ----------
export const publicApi = {
  shop: (): Promise<ShopInfo> => api.get('/public/shop').then((r) => r.data),
  menu: (): Promise<PublicMenu> => api.get('/public/menu').then((r) => r.data),
  /** Kiosk orders send the paired device key; table orders send the token from the table's QR code. */
  placeOrder: (
    data: Omit<OrderInput, 'tableNo'> & { source: 'KIOSK' | 'QR'; tableToken?: string },
    kioskKey?: string | null,
  ): Promise<PublicOrder> =>
    api.post('/public/orders', data, { headers: kioskKey ? { 'X-Kiosk-Key': kioskKey } : undefined }).then((r) => r.data),
  /** Order from home. Prepaid by scan to pay; the bar makes it once a cashier confirms the payment. */
  placeOnlineOrder: (data: OnlineOrderInput): Promise<PublicOrder> =>
    api.post('/public/online-orders', data).then((r) => r.data),
  /** The table a QR token belongs to. 404 when the code is unknown or was replaced. */
  table: (token: string): Promise<{ label: string }> =>
    api.get(`/public/tables/${encodeURIComponent(token)}`).then((r) => r.data),
  /** Whether this browser holds a valid kiosk key. */
  kiosk: (key: string | null): Promise<{ paired: boolean; name: string | null }> =>
    api.get('/public/kiosk', { headers: key ? { 'X-Kiosk-Key': key } : undefined }).then((r) => r.data),
  order: (id: string): Promise<PublicOrder> => api.get(`/public/orders/${id}`).then((r) => r.data),
  /** Scan to pay: the customer's payment screenshot. The server saves it as a resized WebP. */
  uploadPaymentProof: (id: string, file: File): Promise<PublicOrder & { resized: boolean; bytes: number }> => {
    const body = new FormData();
    body.append('file', file);
    return api.post(`/public/orders/${id}/payment-proof`, body, { timeout: 300_000 }).then((r) => r.data);
  },
  board: (): Promise<{
    preparing: Array<{ number: string; label: string | null; type: OrderType }>;
    ready: Array<{ number: string; label: string | null; type: OrderType }>;
  }> => api.get('/public/board').then((r) => r.data),
};

// ---------- Users & Roles ----------
export const usersApi = {
  list: (): Promise<User[]> => api.get('/users').then((r) => r.data),
  page: (params: PageParams): Promise<Paginated<User>> => api.get('/users', { params }).then((r) => toPage(r.data, params)),
  create: (data: { username: string; email: string; password: string; fullName: string; roleIds?: string[] }) =>
    api.post('/users', data).then((r) => r.data),
  update: (id: string, data: Partial<User> & { roleIds?: string[]; password?: string }) =>
    api.patch(`/users/${id}`, data).then((r) => r.data),
  remove: (id: string) => api.delete(`/users/${id}`).then((r) => r.data),
};

export const rolesApi = {
  list: (): Promise<Role[]> => api.get('/roles').then((r) => r.data),
  permissions: (): Promise<Permission[]> => api.get('/roles/permissions').then((r) => r.data),
  create: (data: { name: string; description?: string; permissionIds?: string[] }) =>
    api.post('/roles', data).then((r) => r.data),
  update: (id: string, data: { name: string; description?: string | null; permissionIds?: string[] }) =>
    api.patch(`/roles/${id}`, data).then((r) => r.data),
};

// ---------- Settings & audit ----------
export const settingsApi = {
  list: (): Promise<Array<{ id: string | null; key: string; value: string }>> => api.get('/settings').then((r) => r.data),
  upsert: (key: string, value: string) => api.put('/settings', { key, value }).then((r) => r.data),
  uploadPaymentQr: (file: File): Promise<{ url: string; resized: boolean; bytes: number }> => {
    const body = new FormData();
    body.append('file', file);
    return api.post('/settings/payment-qr', body, { timeout: 300_000 }).then((r) => r.data);
  },
  removePaymentQr: (): Promise<{ url: string }> => api.delete('/settings/payment-qr').then((r) => r.data),
};

// ---------- Table QR codes & kiosk devices (settings.manage) ----------
export const tablesApi = {
  list: (): Promise<DiningTable[]> => api.get('/tables').then((r) => r.data),
  /** Tables 1..count: adds missing ones, removes numbered tables above count. */
  setCount: (count: number): Promise<DiningTable[]> => api.put('/tables', { count }).then((r) => r.data),
  /** New QR code for one table, or all of them when id is left out. Old printed codes stop working. */
  rotate: (id?: string): Promise<DiningTable[]> =>
    api.post(id ? `/tables/${id}/rotate` : '/tables/rotate').then((r) => r.data),
};

export const kioskDevicesApi = {
  list: (): Promise<KioskDevice[]> => api.get('/kiosk-devices').then((r) => r.data),
  /** The key comes back this once. */
  create: (name: string): Promise<{ device: KioskDevice; key: string }> =>
    api.post('/kiosk-devices', { name }).then((r) => r.data),
  remove: (id: string) => api.delete(`/kiosk-devices/${id}`).then((r) => r.data),
};

export const auditLogApi = {
  list: (entityType?: string) => api.get('/audit-log', { params: { entityType } }).then((r) => r.data),
  page: <T = unknown>(params: PageParams & { entityType?: string }): Promise<Paginated<T>> =>
    api.get('/audit-log', { params }).then((r) => toPage<T>(r.data, params)),
};
