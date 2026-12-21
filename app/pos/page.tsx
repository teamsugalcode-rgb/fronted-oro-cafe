'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ClipboardList, Minus, Plus, Search, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell, LoadingPanel } from '@/components/ui/loading-panel';
import { Modal } from '@/components/ui/modal';
import { OptionPicker, useOptionState } from '@/components/menu/option-picker';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { apiError, menuApi, ordersApi } from '@/lib/resources';
import { sendToDisplay } from '@/lib/customer-display';
import { CartLine, usePosCart } from '@/store/pos-cart';
import {
  BAR_STATUS_LABEL,
  ORDER_SOURCE_LABEL,
  cn,
  formatCurrency,
  formatPrice,
  formatTime,
  orderSubtitle,
} from '@/lib/utils';
import type { MenuItem, Order, OrderType } from '@/types';

const ORDER_TYPES: Array<{ value: OrderType; label: string }> = [
  { value: 'DINE_IN', label: 'Dine-in' },
  { value: 'TAKEOUT', label: 'Takeout' },
  { value: 'PICKUP', label: 'Pick up' },
  { value: 'DELIVERY', label: 'Delivery' },
];

export default function PosPage() {
  return (
    <Suspense fallback={<AuthLoadingShell />}>
      <PosScreen />
    </Suspense>
  );
}

function PosScreen() {
  const { ready } = useRequireAuth('orders.manage');
  const router = useRouter();
  const qc = useQueryClient();
  const cart = usePosCart();
  const [category, setCategory] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [customizing, setCustomizing] = useState<MenuItem | null>(null);
  // Kept in the URL so the user menu can open this list from any screen (/pos?open=1).
  const openOrdersShown = useSearchParams().get('open') === '1';
  const setOpenOrdersShown = (shown: boolean) => router.replace(shown ? '/pos?open=1' : '/pos', { scroll: false });

  const { data: categories } = useQuery({ queryKey: ['menu-categories'], queryFn: menuApi.categories, enabled: ready });
  const { data: items, isLoading } = useQuery({
    queryKey: ['menu-items'],
    queryFn: () => menuApi.items(),
    enabled: ready,
    refetchInterval: 60_000, // keeps "x left" / sold-out badges fresh
  });
  const { data: openOrders } = useQuery({
    queryKey: ['orders-open'],
    queryFn: ordersApi.open,
    enabled: ready,
    refetchInterval: 15_000,
  });

  const subtotal = cart.lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
  const itemCount = cart.lines.reduce((s, l) => s + l.quantity, 0);

  const visibleItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (items ?? []).filter(
      (i) => (category === 'all' || i.categoryId === category) && (!q || i.name.toLowerCase().includes(q)),
    );
  }, [items, category, search]);

  // Mirror the cart on the customer-facing display.
  useEffect(() => {
    if (!ready) return;
    if (!cart.lines.length) {
      sendToDisplay({ kind: 'idle' });
      return;
    }
    sendToDisplay({
      kind: 'cart',
      number: cart.orderNumber,
      orderType: ORDER_TYPES.find((t) => t.value === cart.type)?.label ?? '',
      lines: cart.lines.map((l) => ({
        name: l.name,
        quantity: l.quantity,
        details: l.modifierNames.join(' · '),
        lineTotal: l.unitPrice * l.quantity,
      })),
      subtotal,
      discount: 0,
      total: subtotal,
    });
  }, [ready, cart.lines, cart.type, cart.orderNumber, subtotal]);

  const addItem = (item: MenuItem) => {
    if (item.stock.soldOut) return;
    if (item.modifierGroups.length) {
      setCustomizing(item);
      return;
    }
    cart.add({
      menuItemId: item.id,
      name: item.name,
      modifierIds: [],
      modifierNames: [],
      unitPrice: Number(item.basePrice),
      quantity: 1,
      needsBar: item.needsBar,
    });
  };

  const payload = () => ({
    type: cart.type,
    customerName: cart.customerName.trim() || null,
    tableNo: cart.type === 'DINE_IN' ? cart.tableNo.trim() || null : null,
    items: cart.lines.map((l) => ({
      menuItemId: l.menuItemId,
      quantity: l.quantity,
      modifierIds: l.modifierIds,
      notes: l.notes,
    })),
  });

  const save = useMutation({
    mutationFn: async (mode: 'charge' | 'hold') => {
      const order = cart.orderId ? await ordersApi.update(cart.orderId, payload()) : await ordersApi.create(payload());
      return { order, mode };
    },
    onSuccess: ({ order, mode }) => {
      qc.invalidateQueries({ queryKey: ['orders-open'] });
      cart.clear();
      if (mode === 'hold') {
        toast.success(`Order ${order.number} held`);
      } else {
        router.push(`/pos/pay/${order.id}`);
      }
    },
    onError: (e) => {
      toast.error(apiError(e, 'Could not save the order'));
      qc.invalidateQueries({ queryKey: ['menu-items'] });
    },
  });

  if (!ready) return <AuthLoadingShell />;

  return (
    <AppShell fullBleed>
      <div className="flex min-h-0 flex-1 flex-col lg:h-screen lg:flex-none lg:flex-row">
        {/* ---------- Menu ---------- */}
        <section aria-label="Menu" className="flex min-w-0 flex-1 flex-col gap-4 p-4 sm:p-6 lg:overflow-hidden">
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex min-h-[48px] min-w-[220px] flex-1 items-center gap-2 rounded-xl border border-line bg-white px-4">
              <Search size={18} className="text-muted" aria-hidden />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search menu"
                aria-label="Search menu"
                className="w-full bg-transparent text-base outline-none"
              />
            </label>
            <div role="group" aria-label="Order type" className="flex w-full rounded-xl border border-line bg-white p-1 sm:w-auto">
              {ORDER_TYPES.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  aria-pressed={cart.type === t.value}
                  onClick={() => cart.setType(t.value)}
                  className={cn(
                    'min-h-[40px] flex-1 whitespace-nowrap rounded-lg px-2 text-sm font-semibold sm:flex-none sm:px-4',
                    cart.type === t.value ? 'bg-brand-500 text-white' : 'text-ink hover:bg-brand-50',
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <button type="button" className="btn-outline relative" onClick={() => setOpenOrdersShown(true)}>
              <ClipboardList size={17} aria-hidden /> Open orders
              {!!openOrders?.length && (
                <span className="absolute -right-2 -top-2 flex h-6 min-w-[24px] items-center justify-center rounded-full bg-danger-600 px-1.5 text-sm font-bold text-white ring-2 ring-white num">
                  {openOrders.length}
                </span>
              )}
            </button>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Categories">
            {[{ id: 'all', name: 'All' }, ...(categories ?? [])].map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={category === c.id}
                onClick={() => setCategory(c.id)}
                className={cn('shrink-0', category === c.id ? 'chip-on' : 'chip-off')}
              >
                {c.name}
              </button>
            ))}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {isLoading ? (
              <LoadingPanel />
            ) : visibleItems.length === 0 ? (
              <p className="py-16 text-center text-sm text-muted">No menu items match.</p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {visibleItems.map((item) => (
                  <MenuButton key={item.id} item={item} onClick={() => addItem(item)} />
                ))}
              </div>
            )}
          </div>

          {/* Phone / tablet: the order sits below the menu, so keep the total and a shortcut in reach. */}
          {itemCount > 0 && (
            <div className="sticky bottom-0 -mx-4 -mb-4 border-t border-line bg-cream/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:-mb-6 sm:px-6 lg:hidden">
              <button
                type="button"
                className="btn-accent min-h-[52px] w-full justify-between text-base"
                onClick={() => document.getElementById('current-order')?.scrollIntoView({ behavior: 'smooth' })}
              >
                <span>View order · {itemCount} {itemCount === 1 ? 'item' : 'items'}</span>
                <span className="num">{formatCurrency(subtotal)}</span>
              </button>
            </div>
          )}
        </section>

        {/* ---------- Current order ---------- */}
        <aside
          id="current-order"
          aria-label="Current order"
          className="flex w-full shrink-0 scroll-mt-16 flex-col border-t border-line bg-white lg:w-[380px] lg:overflow-y-auto lg:border-l lg:border-t-0"
        >
          <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
            <div className="min-w-0">
              <h1 className="font-display text-xl font-bold">{cart.orderNumber ? `Order ${cart.orderNumber}` : 'New order'}</h1>
              <div className="mt-0.5 text-sm text-muted">
                {orderSubtitle({ type: cart.type, tableNo: cart.tableNo || null, customerName: cart.customerName || null })}
              </div>
            </div>
            <button
              type="button"
              aria-label="Clear order"
              disabled={!cart.lines.length && !cart.orderId}
              onClick={() => cart.clear()}
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-line text-muted hover:bg-brand-50 disabled:opacity-40"
            >
              <Trash2 size={18} />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 border-b border-line px-5 py-3">
            <div className={cn(cart.type !== 'DINE_IN' && 'col-span-2')}>
              <label className="label" htmlFor="pos-customer">Customer name</label>
              <input
                id="pos-customer"
                className="input"
                value={cart.customerName}
                onChange={(e) => cart.setCustomer(e.target.value)}
                placeholder="For the pickup call"
                maxLength={60}
              />
            </div>
            {cart.type === 'DINE_IN' && (
              <div>
                <label className="label" htmlFor="pos-table">Table</label>
                <input
                  id="pos-table"
                  className="input"
                  value={cart.tableNo}
                  onChange={(e) => cart.setTable(e.target.value)}
                  placeholder="e.g. 3"
                  maxLength={20}
                />
              </div>
            )}
          </div>

          <div className="min-h-[160px] flex-1 overflow-y-auto px-5 lg:min-h-[96px]">
            {cart.lines.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted">Tap a menu item to start an order.</p>
            ) : (
              <ul>
                {cart.lines.map((l) => (
                  <CartRow key={l.key} line={l} onQty={(q) => cart.setQty(l.key, q)} />
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-1.5 border-t border-line px-5 py-4 text-sm">
            <Row label="Subtotal" value={formatCurrency(subtotal)} />
            <div className="flex items-baseline justify-between pt-1.5">
              <span className="text-base font-bold">Total</span>
              <span className="num font-display text-2xl font-bold">{formatCurrency(subtotal)}</span>
            </div>
            <p className="text-xs text-muted">Senior, PWD and promo discounts are applied at payment.</p>
            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                className="btn-outline"
                disabled={!cart.lines.length || save.isPending}
                onClick={() => save.mutate('hold')}
              >
                Hold
              </button>
              <button type="button" className="btn-outline" disabled={!cart.lines.length} onClick={() => cart.clear()}>
                Clear
              </button>
            </div>
            <button
              type="button"
              className="btn-accent mt-2 w-full min-h-[56px] text-base"
              disabled={!cart.lines.length || save.isPending}
              onClick={() => save.mutate('charge')}
            >
              {save.isPending ? 'Saving…' : `Charge ${formatCurrency(subtotal)}`}
              {itemCount > 0 && !save.isPending && <span className="font-medium text-white/75">· {itemCount} items</span>}
            </button>
          </div>
        </aside>
      </div>

      {customizing && (
        <CustomizeModal
          item={customizing}
          onClose={() => setCustomizing(null)}
          onAdd={(line) => {
            cart.add(line);
            setCustomizing(null);
          }}
        />
      )}

      <OpenOrdersModal
        open={openOrdersShown}
        orders={openOrders ?? []}
        onClose={() => setOpenOrdersShown(false)}
        onLoad={(order) => {
          if (cart.lines.length && !confirm('Replace the order on screen with this one?')) return;
          cart.loadOrder(order);
          setOpenOrdersShown(false);
        }}
        onCharge={(order) => router.push(`/pos/pay/${order.id}`)}
      />
    </AppShell>
  );
}

function Row({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className={cn('flex justify-between', muted && 'text-muted')}>
      <span>{label}</span>
      <span className="num">{value}</span>
    </div>
  );
}

function MenuButton({ item, onClick }: { item: MenuItem; onClick: () => void }) {
  const sizes = item.modifierGroups
    .flatMap((g) => (g.name === 'Size' || g.name === 'Shots' || g.name === 'Temperature' ? g.modifiers.map((m) => m.name) : []))
    .filter((n) => n !== 'Hot');
  const detail =
    item.stock.left !== null
      ? `${item.needsBar ? '' : 'Grab & go · '}${item.stock.left} left`
      : sizes.join(' · ') || item.description || '';

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={item.stock.soldOut}
      className={cn(
        'flex min-h-[112px] flex-col items-start gap-1 rounded-xl border bg-white p-4 text-left transition-colors',
        item.stock.soldOut ? 'border-line bg-cream opacity-70' : 'border-line hover:border-brand-500 hover:bg-brand-50',
      )}
    >
      {item.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.imageUrl} alt="" loading="lazy" className="mb-1 h-20 w-full rounded-lg object-cover" />
      )}
      <span className="flex w-full flex-wrap items-start justify-between gap-x-2 gap-y-1">
        <span className="min-w-0 break-words font-semibold leading-snug">{item.name}</span>
        {item.stock.soldOut ? (
          <span className="badge-danger shrink-0">Sold out</span>
        ) : item.stock.low ? (
          <span className="badge-warn shrink-0">Low</span>
        ) : null}
      </span>
      <span className="line-clamp-1 text-xs text-muted">{detail}</span>
      <span className="num mt-auto font-display text-lg font-bold text-brand-600">{formatPrice(item.basePrice)}</span>
    </button>
  );
}

function CartRow({ line, onQty }: { line: CartLine; onQty: (q: number) => void }) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-[#F5EDE6] py-3 last:border-0">
      <div className="min-w-0 basis-full sm:flex-1 sm:basis-0">
        <div className="font-semibold sm:truncate">{line.name}</div>
        {(line.modifierNames.length > 0 || !line.needsBar) && (
          <div className="truncate text-xs text-muted">
            {[...line.modifierNames, ...(line.needsBar ? [] : ['Grab & go · skips bar'])].join(' · ')}
          </div>
        )}
      </div>
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label={`Decrease ${line.name}`}
          onClick={() => onQty(line.quantity - 1)}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-line hover:bg-brand-50"
        >
          <Minus size={15} />
        </button>
        <span className="num w-7 text-center font-semibold" aria-label={`Quantity ${line.quantity}`}>
          {line.quantity}
        </span>
        <button
          type="button"
          aria-label={`Increase ${line.name}`}
          onClick={() => onQty(line.quantity + 1)}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-line hover:bg-brand-50"
        >
          <Plus size={15} />
        </button>
      </div>
      <span className="num ml-auto min-w-[5rem] text-right font-semibold">{formatPrice(line.unitPrice * line.quantity)}</span>
    </li>
  );
}

function CustomizeModal({
  item,
  onClose,
  onAdd,
}: {
  item: MenuItem;
  onClose: () => void;
  onAdd: (line: Omit<CartLine, 'key'>) => void;
}) {
  const opts = useOptionState(item.modifierGroups, Number(item.basePrice));
  const [qty, setQty] = useState(1);
  const [notes, setNotes] = useState('');

  return (
    <Modal open onClose={onClose} title={`Customize ${item.name}`} width="max-w-xl">
      <OptionPicker groups={item.modifierGroups} selected={opts.selected} onToggle={opts.toggle} />
      <div className="mt-5">
        <label className="label" htmlFor="line-notes">Note for the barista</label>
        <input
          id="line-notes"
          className="input"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="e.g. extra hot"
          maxLength={200}
        />
      </div>
      <div className="mt-6 flex items-center gap-3">
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Decrease quantity"
            onClick={() => setQty((q) => Math.max(1, q - 1))}
            className="flex h-11 w-11 items-center justify-center rounded-lg border border-line hover:bg-brand-50"
          >
            <Minus size={16} />
          </button>
          <span className="num w-8 text-center text-lg font-bold">{qty}</span>
          <button
            type="button"
            aria-label="Increase quantity"
            onClick={() => setQty((q) => Math.min(99, q + 1))}
            className="flex h-11 w-11 items-center justify-center rounded-lg border border-line hover:bg-brand-50"
          >
            <Plus size={16} />
          </button>
        </div>
        <button
          type="button"
          className="btn-accent flex-1 min-h-[52px]"
          disabled={opts.missing.length > 0}
          onClick={() =>
            onAdd({
              menuItemId: item.id,
              name: item.name,
              modifierIds: opts.selected,
              modifierNames: opts.names,
              unitPrice: opts.unitPrice,
              quantity: qty,
              notes: notes.trim() || undefined,
              needsBar: item.needsBar,
            })
          }
        >
          {opts.missing.length ? `Choose ${opts.missing[0].name}` : `Add to order · ${formatPrice(opts.unitPrice * qty)}`}
        </button>
      </div>
    </Modal>
  );
}

function OpenOrdersModal({
  open,
  orders,
  onClose,
  onLoad,
  onCharge,
}: {
  open: boolean;
  orders: Order[];
  onClose: () => void;
  onLoad: (o: Order) => void;
  onCharge: (o: Order) => void;
}) {
  const qc = useQueryClient();
  const discard = useMutation({
    mutationFn: (id: string) => ordersApi.remove(id),
    onSuccess: () => {
      toast.success('Held order discarded');
      qc.invalidateQueries({ queryKey: ['orders-open'] });
    },
    onError: (e) => toast.error(apiError(e)),
  });

  return (
    <Modal open={open} onClose={onClose} title="Open orders" width="max-w-2xl">
      {orders.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted">No unpaid orders.</p>
      ) : (
        <ul className="divide-y divide-line">
          {orders.map((o) => {
            const held = o.barStatus === 'NOT_SENT';
            return (
              <li key={o.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 basis-full sm:flex-1 sm:basis-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="whitespace-nowrap font-display font-bold">{o.number}</span>
                    <span className="badge-muted">{ORDER_SOURCE_LABEL[o.source]}</span>
                    <span className={held ? 'badge-warn' : 'badge-ok'}>
                      {held ? (o.source === 'KIOSK' || o.source === 'ONLINE' ? 'Waiting to pay' : 'Held') : `At bar · ${BAR_STATUS_LABEL[o.barStatus]}`}
                    </span>
                    {o.paymentProofUrl && <span className="badge-ok">Screenshot sent</span>}
                  </div>
                  <div className="mt-0.5 text-sm text-muted sm:truncate">
                    {orderSubtitle(o)} · {o.items.reduce((s, i) => s + i.quantity, 0)} items · {formatTime(o.createdAt)}
                    {o.customerPhone && <> · <a href={`tel:${o.customerPhone}`} className="text-brand-600">{o.customerPhone}</a></>}
                  </div>
                </div>
                <span className="num font-semibold">{formatCurrency(o.total)}</span>
                <div className="ml-auto flex gap-2 sm:ml-0">
                  {held && (
                    <button type="button" className="btn-outline btn-sm" onClick={() => onLoad(o)}>
                      Edit
                    </button>
                  )}
                  <button type="button" className="btn-accent btn-sm" onClick={() => onCharge(o)}>
                    Charge
                  </button>
                  {held && (
                    <button
                      type="button"
                      aria-label={`Discard ${o.number}`}
                      className="btn-outline btn-sm text-danger-600"
                      disabled={discard.isPending}
                      onClick={() => confirm(`Discard held order ${o.number}?`) && discard.mutate(o.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
}
