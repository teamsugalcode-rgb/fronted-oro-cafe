'use client';

import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Order, OrderType } from '@/types';

export interface CartLine {
  key: string;
  menuItemId: string;
  name: string;
  modifierIds: string[];
  modifierNames: string[];
  unitPrice: number;
  quantity: number;
  notes?: string;
  needsBar: boolean;
}

interface CartState {
  /** Set when a held order was loaded back into the cart. */
  orderId: string | null;
  orderNumber: string | null;
  type: OrderType;
  customerName: string;
  tableNo: string;
  lines: CartLine[];
  add: (line: Omit<CartLine, 'key'>) => void;
  setQty: (key: string, quantity: number) => void;
  remove: (key: string) => void;
  setType: (type: OrderType) => void;
  setCustomer: (name: string) => void;
  setTable: (table: string) => void;
  loadOrder: (order: Order) => void;
  clear: () => void;
}

const lineKey = (menuItemId: string, modifierIds: string[], notes?: string) =>
  [menuItemId, [...modifierIds].sort().join('+'), notes ?? ''].join('|');

const EMPTY = { orderId: null, orderNumber: null, type: 'TAKEOUT' as OrderType, customerName: '', tableNo: '', lines: [] };

export const usePosCart = create<CartState>()(
  persist(
    (set) => ({
      ...EMPTY,
      add: (line) =>
        set((s) => {
          const key = lineKey(line.menuItemId, line.modifierIds, line.notes);
          const existing = s.lines.find((l) => l.key === key);
          if (existing) {
            return {
              lines: s.lines.map((l) => (l.key === key ? { ...l, quantity: Math.min(99, l.quantity + line.quantity) } : l)),
            };
          }
          return { lines: [...s.lines, { ...line, key }] };
        }),
      setQty: (key, quantity) =>
        set((s) => ({
          lines:
            quantity <= 0
              ? s.lines.filter((l) => l.key !== key)
              : s.lines.map((l) => (l.key === key ? { ...l, quantity: Math.min(99, quantity) } : l)),
        })),
      remove: (key) => set((s) => ({ lines: s.lines.filter((l) => l.key !== key) })),
      setType: (type) => set({ type }),
      setCustomer: (customerName) => set({ customerName }),
      setTable: (tableNo) => set({ tableNo }),
      loadOrder: (order) =>
        set({
          orderId: order.id,
          orderNumber: order.number,
          type: order.type,
          customerName: order.customerName ?? '',
          tableNo: order.tableNo ?? '',
          lines: order.items.map((i) => {
            const modifierIds = i.modifiers.map((m) => m.modifierId);
            return {
              key: lineKey(i.menuItemId, modifierIds, i.notes ?? undefined),
              menuItemId: i.menuItemId,
              name: i.name,
              modifierIds,
              modifierNames: i.modifiers.map((m) => m.name),
              unitPrice: Number(i.unitPrice),
              quantity: i.quantity,
              notes: i.notes ?? undefined,
              needsBar: i.needsBar,
            };
          }),
        }),
      clear: () => set({ ...EMPTY }),
    }),
    { name: 'jojo-pos-cart', storage: createJSONStorage(() => sessionStorage) },
  ),
);
