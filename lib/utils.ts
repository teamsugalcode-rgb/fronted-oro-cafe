import { clsx, type ClassValue } from 'clsx';
import type { BarStatus, MovementType, OrderSource, OrderType, PaymentMethod, StockCategory } from '@/types';

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

const pesoFmt = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });
const pesoWholeFmt = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/** ₱585.00 */
export function formatCurrency(value: number | string | null | undefined) {
  const n = typeof value === 'string' ? parseFloat(value) : value;
  return pesoFmt.format(n || 0);
}

/** ₱150 (menu prices: no trailing .00) */
export function formatPrice(value: number | string | null | undefined) {
  const n = typeof value === 'string' ? parseFloat(value) : value;
  return pesoWholeFmt.format(n || 0);
}

/** +₱30 / −₱5, for option price deltas. Empty when zero. */
export function formatDelta(value: number | string) {
  const n = Number(value);
  if (!n) return '';
  return `${n > 0 ? '+' : '−'}${formatPrice(Math.abs(n))}`;
}

export function formatNumber(value: number | string | null | undefined, fractionDigits = 2) {
  const n = typeof value === 'string' ? parseFloat(value) : value;
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: fractionDigits,
  }).format(n || 0);
}

/** 1,850 g */
export function formatQty(value: number | string, unit: string) {
  return `${formatNumber(value, 3)} ${unit}`;
}

export function formatDate(value: string | Date) {
  const d = typeof value === 'string' ? new Date(value) : value;
  return new Intl.DateTimeFormat('en-PH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Manila',
  }).format(d);
}

export function formatDay(value: string | Date) {
  const d = typeof value === 'string' ? new Date(value.length === 10 ? `${value}T00:00:00+08:00` : value) : value;
  return new Intl.DateTimeFormat('en-PH', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'Asia/Manila' }).format(d);
}

export function formatTime(value: string | Date) {
  const d = typeof value === 'string' ? new Date(value) : value;
  return new Intl.DateTimeFormat('en-PH', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Manila' }).format(d);
}

/** Minutes since a timestamp, for queue tickets. */
export function minutesSince(value: string | null | undefined, now = Date.now()) {
  if (!value) return 0;
  return Math.max(0, Math.floor((now - new Date(value).getTime()) / 60000));
}

export function formatDuration(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m ? `${m}m ${s}s` : `${s}s`;
}

/** 'YYYY-MM-DD' in shop time (Asia/Manila). */
export function shopToday(offsetDays = 0) {
  const d = new Date(Date.now() + 8 * 3600_000 + offsetDays * 86400_000);
  return d.toISOString().slice(0, 10);
}

export const ORDER_TYPE_LABEL: Record<OrderType, string> = {
  DINE_IN: 'Dine-in',
  TAKEOUT: 'Takeout',
  PICKUP: 'Pick up',
  DELIVERY: 'Delivery',
};

export const ORDER_SOURCE_LABEL: Record<OrderSource, string> = {
  POS: 'Counter',
  KIOSK: 'Kiosk',
  QR: 'Table QR',
  ONLINE: 'Online',
};

export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  CASH: 'Cash',
  CARD: 'Card',
  GCASH: 'GCash',
  MAYA: 'Maya',
};

export const BAR_STATUS_LABEL: Record<BarStatus, string> = {
  NOT_SENT: 'Not sent',
  NEW: 'New',
  IN_PROGRESS: 'In progress',
  READY: 'Ready',
  SERVED: 'Served',
};

export const MOVEMENT_LABEL: Record<MovementType, string> = {
  RECEIVE: 'Received',
  SALE: 'Sold',
  VOID_RETURN: 'Void return',
  WASTE: 'Waste',
  COUNT_ADJUSTMENT: 'Count variance',
  ADJUSTMENT: 'Adjustment',
};

export const CATEGORY_LABEL: Record<StockCategory, string> = {
  COFFEE: 'Coffee',
  DAIRY: 'Dairy',
  SYRUPS: 'Syrups',
  PREP: 'Prep',
  PACKAGING: 'Packaging',
  PASTRIES: 'Pastries',
  RETAIL: 'Retail',
  OTHER: 'Other',
};

/** "Takeout · Ana" / "Dine-in · Table 3" */
export function orderSubtitle(o: { type: OrderType; tableNo: string | null; customerName: string | null; source?: OrderSource }) {
  const who = o.tableNo ? `Table ${o.tableNo}` : o.customerName || (o.source === 'KIOSK' ? 'Kiosk' : 'Walk-in customer');
  return `${ORDER_TYPE_LABEL[o.type]} · ${who}`;
}
