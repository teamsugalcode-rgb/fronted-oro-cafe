// Decimal columns arrive from the API as strings; wrap with Number() before math.
export type Dec = string | number;

export interface Paginated<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface PageParams {
  page: number;
  pageSize: number;
}

// ---------- Security ----------
export interface Permission {
  id: string;
  code: string;
  description?: string | null;
}

export interface RolePermission {
  id: string;
  roleId: string;
  permissionId: string;
  permission?: Permission;
}

export interface Role {
  id: string;
  name: string;
  description?: string | null;
  rolePermissions?: RolePermission[];
}

export interface User {
  id: string;
  username: string;
  email: string;
  fullName: string;
  isActive: boolean;
  userRoles?: Array<{ role: Role }>;
}

// ---------- Inventory ----------
export const STOCK_CATEGORIES = ['COFFEE', 'DAIRY', 'SYRUPS', 'PREP', 'PACKAGING', 'PASTRIES', 'RETAIL', 'OTHER'] as const;
export type StockCategory = (typeof STOCK_CATEGORIES)[number];

export interface StockItem {
  id: string;
  name: string;
  category: StockCategory;
  unit: string;
  onHand: Dec;
  reorderLevel: Dec;
  avgCost: Dec;
  countDaily: boolean;
  expiresAt: string | null;
  isActive: boolean;
  isLow: boolean;
  isOut: boolean;
  expiresSoon: boolean;
  value: number;
}

export type MovementType = 'RECEIVE' | 'SALE' | 'VOID_RETURN' | 'WASTE' | 'COUNT_ADJUSTMENT' | 'ADJUSTMENT';

export interface StockMovement {
  id: string;
  stockItemId: string;
  movementType: MovementType;
  quantity: Dec;
  unitCost: Dec | null;
  referenceType: string | null;
  referenceId: string | null;
  remarks: string | null;
  createdAt: string;
  stockItem?: { id: string; name: string; unit: string };
  createdBy?: { id: string; fullName: string } | null;
}

export interface StockItemDetail extends StockItem {
  movements: StockMovement[];
}

export interface InventorySummary {
  stockValue: number;
  belowReorder: number;
  wasteLast7Days: number;
  itemCount: number;
}

export interface StockCountLine {
  id: string;
  stockItemId: string;
  expected: Dec;
  counted: Dec | null;
  unitCost: Dec;
  variance: number | null;
  varianceValue: number | null;
  stockItem: { id: string; name: string; unit: string; category: StockCategory };
}

export interface StockCount {
  id: string;
  type: 'DAILY' | 'FULL';
  status: 'DRAFT' | 'POSTED';
  notes: string | null;
  createdAt: string;
  postedAt: string | null;
  createdBy: { id: string; fullName: string } | null;
  lines: StockCountLine[];
  lineCount?: number;
  summary: { itemsTotal: number; itemsCounted: number; itemsWithVariance: number; varianceValue: number };
}

// ---------- Menu ----------
export interface MenuCategory {
  id: string;
  name: string;
  sortOrder: number;
  _count?: { items: number };
}

export interface ModifierStockRule {
  id: string;
  modifierId: string;
  type: 'DELTA' | 'SWAP';
  stockItemId: string;
  quantity: Dec;
  onlyIfUsed: boolean;
  swapFromItemId: string | null;
  stockItem: { id: string; name: string; unit: string; avgCost: Dec };
  swapFrom: { id: string; name: string; unit: string; avgCost: Dec } | null;
}

export interface Modifier {
  id: string;
  groupId: string;
  name: string;
  priceDelta: Dec;
  isDefault: boolean;
  sortOrder: number;
  isActive: boolean;
  stockRules: ModifierStockRule[];
}

export interface ModifierGroup {
  id: string;
  name: string;
  selection: 'SINGLE' | 'MULTIPLE';
  required: boolean;
  sortOrder: number;
  modifiers: Modifier[];
  _count?: { menuItems: number };
}

export type StockTracking = 'RECIPE' | 'DIRECT' | 'NONE';

export interface RecipeLine {
  id: string;
  stockItemId: string;
  quantity: Dec;
  stockItem: StockItem;
}

export interface MenuItem {
  id: string;
  name: string;
  description: string | null;
  categoryId: string;
  category: MenuCategory;
  basePrice: Dec;
  stockTracking: StockTracking;
  directStockItemId: string | null;
  directStockItem: StockItem | null;
  needsBar: boolean;
  isAvailable: boolean;
  isActive: boolean;
  sortOrder: number;
  imageUrl: string | null;
  recipeImageUrl: string | null;
  recipeLines: RecipeLine[];
  modifierGroups: ModifierGroup[];
  stock: { left: number | null; soldOut: boolean; low: boolean };
  costing: { baseCost: number; basePrice: number; foodCostPct: number; grossMargin: number };
}

// ---------- Orders ----------
export type OrderType = 'DINE_IN' | 'TAKEOUT' | 'PICKUP' | 'DELIVERY';
export type OrderSource = 'POS' | 'KIOSK' | 'QR' | 'ONLINE';
export type PaymentStatus = 'UNPAID' | 'PAID' | 'VOIDED';
export type BarStatus = 'NOT_SENT' | 'NEW' | 'IN_PROGRESS' | 'READY' | 'SERVED';
export type DiscountType = 'NONE' | 'SENIOR' | 'PWD' | 'PROMO';
export type PaymentMethod = 'CASH' | 'CARD' | 'GCASH' | 'MAYA';

export interface ModifierSnapshot {
  modifierId: string;
  groupId: string;
  group: string;
  name: string;
  priceDelta: number;
}

export interface OrderItem {
  id: string;
  menuItemId: string;
  name: string;
  quantity: number;
  unitPrice: Dec;
  lineTotal: Dec;
  unitCost: Dec;
  modifiers: ModifierSnapshot[];
  notes: string | null;
  needsBar: boolean;
}

export interface Payment {
  id: string;
  method: PaymentMethod;
  amount: Dec;
  tendered: Dec;
  change: Dec;
  reference: string | null;
  createdAt: string;
}

export interface Order {
  id: string;
  seq: number;
  number: string;
  type: OrderType;
  source: OrderSource;
  tableNo: string | null;
  customerName: string | null;
  /** Online orders: the customer's mobile number (09XXXXXXXXX). */
  customerPhone: string | null;
  /** Online delivery orders. */
  deliveryAddress: string | null;
  /** Already in total. 0 when not delivered. */
  deliveryFee: Dec;
  paymentStatus: PaymentStatus;
  barStatus: BarStatus;
  subtotal: Dec;
  discountType: DiscountType;
  discountAmount: Dec;
  total: Dec;
  costTotal: Dec;
  stockDeducted: boolean;
  notes: string | null;
  firedAt: string | null;
  startedAt: string | null;
  readyAt: string | null;
  servedAt: string | null;
  paidAt: string | null;
  voidedAt: string | null;
  voidReason: string | null;
  /** Customer's e-wallet screenshot (scan to pay). Deleted once the order is served. */
  paymentProofUrl: string | null;
  createdAt: string;
  items: OrderItem[];
  payments?: Payment[];
  createdBy?: { id: string; fullName: string } | null;
}

export interface BarQueue {
  new: Order[];
  inProgress: Order[];
  ready: Order[];
  stats: { servedToday: number; avgWaitSeconds: number };
}

export interface OrderLineInput {
  menuItemId: string;
  quantity: number;
  modifierIds?: string[];
  notes?: string;
}

// ---------- Reports ----------
export interface SalesReport {
  range: { from: string; to: string };
  totals: {
    orders: number;
    itemsSold: number;
    gross: number;
    discounts: number;
    /** Online delivery fees collected (already in net). */
    deliveryFees?: number;
    net: number;
    cost: number;
    grossProfit: number;
    marginPct: number;
    foodCostPct: number;
    avgProfitPerOrder: number;
    avgTicket: number;
    voids: number;
    voidedValue: number;
  };
  byDay: Array<{ date: string; orders: number; net: number; cost: number; profit: number }>;
  byHour: Array<{ hour: number; orders: number; net: number }>;
  byPayment: Array<{ method: PaymentMethod; count: number; amount: number }>;
  bySource: Array<{ source: OrderSource; orders: number; net: number }>;
  byType: Array<{ type: OrderType; orders: number; net: number }>;
  topItems: Array<{
    menuItemId: string;
    name: string;
    category: string;
    quantity: number;
    revenue: number;
    /** Sales after discounts: what profit is measured on. */
    netSales: number;
    cost: number;
    profit: number;
  }>;
  byCategory: Array<{ category: string; quantity: number; revenue: number; netSales: number; cost: number; profit: number }>;
}

export interface InventoryReport {
  byType: Array<{ type: MovementType; entries: number; value: number }>;
  usage: Array<{ stockItemId: string; name: string; unit: string; used: number; value: number }>;
  waste: Array<{
    id: string;
    createdAt: string;
    stockItem: { id: string; name: string; unit: string };
    quantity: number;
    value: number;
    reason: string | null;
    by: string | null;
  }>;
}

export interface DashboardSummary {
  today: SalesReport['totals'] & {
    byHour: SalesReport['byHour'];
    byPayment: SalesReport['byPayment'];
    topItems: SalesReport['topItems'];
  };
  openOrders: number;
  queue: { new: number; inProgress: number; ready: number };
  lowStock: StockItem[];
  recentOrders: Order[];
}

// ---------- Public (customer screens) ----------
export interface PublicMenu {
  categories: Array<{ id: string; name: string }>;
  items: Array<{
    id: string;
    name: string;
    description: string | null;
    imageUrl: string | null;
    categoryId: string;
    basePrice: number;
    soldOut: boolean;
    left: number | null;
    modifierGroups: Array<{
      id: string;
      name: string;
      selection: 'SINGLE' | 'MULTIPLE';
      required: boolean;
      modifiers: Array<{ id: string; name: string; priceDelta: number; isDefault: boolean }>;
    }>;
  }>;
}

export interface PublicOrder {
  id: string;
  number: string;
  type: OrderType;
  source: OrderSource;
  tableNo: string | null;
  paymentStatus: PaymentStatus;
  barStatus: BarStatus;
  paymentProofUploaded: boolean;
  subtotal: number;
  deliveryFee: number;
  total: number;
  createdAt: string;
  items: Array<{ name: string; quantity: number; unitPrice: number; lineTotal: number; modifiers: string[] }>;
}

/** A table and the token in its QR code (/order/<token>). */
export interface DiningTable {
  id: string;
  label: string;
  token: string;
  createdAt: string;
  rotatedAt: string;
}

/** A tablet paired as the self-order kiosk. Its key is only shown when it is created. */
export interface KioskDevice {
  id: string;
  name: string;
  keyPrefix: string;
  createdAt: string;
  lastSeenAt: string | null;
}

export interface ShopInfo {
  shop_name: string;
  shop_tagline: string;
  shop_address: string;
  shop_tin: string;
  receipt_footer: string;
  kiosk_enabled: string;
  qr_ordering_enabled: string;
  /** Shop's GCash / Maya QR image; empty when scan to pay is off. */
  payment_qr_url: string;
  /** Order from home at /online: 'true' or 'false'. */
  online_ordering_enabled: string;
  delivery_enabled: string;
  /** Pesos, as text. */
  delivery_fee: string;
  delivery_min_order: string;
  delivery_area: string;
}
