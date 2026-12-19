'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, Banknote, Coffee, Minus, Plus, QrCode, ShoppingBag, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { OptionPicker, useOptionState } from '@/components/menu/option-picker';
import { getKioskKey } from '@/lib/kiosk-key';
import { apiError, publicApi } from '@/lib/resources';
import { cn, formatPrice } from '@/lib/utils';
import type { OrderType, PublicMenu, PublicOrder } from '@/types';

type MenuEntry = PublicMenu['items'][number];

export type CartLine = {
  key: string;
  menuItemId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  modifierIds: string[];
  details: string;
};

/** How a kiosk customer will pay: at the counter, or by scanning the shop's e-wallet QR. */
export type PayChoice = 'counter' | 'scan';

/** Ordering from home: pick up or delivery, with the shop's delivery terms. */
export type OnlineCheckout = { type: 'PICKUP' | 'DELIVERY'; deliveryFee: number; minOrder: number };

/** Philippine mobile number, after removing spaces and dashes. Same rule as the server. */
const PH_MOBILE = /^(\+?63|0)9\d{9}$/;

/**
 * Menu → options → cart → place order, for customers (kiosk and table QR).
 * `size="lg"` is the 1080×1920 kiosk; `size="md"` is a phone.
 */
export function CustomerOrdering({
  source,
  orderType,
  tableToken,
  size,
  onBack,
  onPlaced,
  scanToPay = false,
  requireScan = false,
  online,
  wide = false,
}: {
  source: 'KIOSK' | 'QR' | 'ONLINE';
  orderType: OrderType;
  /** Ordering from home (source ONLINE): asks for contact details and adds the delivery fee. */
  online?: OnlineCheckout;
  /** Fill wide screens: more columns, a cart sidebar on desktop, centred dialogs. Phone size stays the same. */
  wide?: boolean;
  /** Table QR orders: the token from the table's QR code. */
  tableToken?: string;
  size: 'md' | 'lg';
  onBack?: () => void;
  onPlaced: (order: PublicOrder, pay: PayChoice) => void;
  /** Offer "Scan to pay" next to "Pay at the counter" (kiosk, when the shop has a payment QR). */
  scanToPay?: boolean;
  /** Scan to pay is the only option (pick up orders). Needs scanToPay. */
  requireScan?: boolean;
}) {
  const lg = size === 'lg';
  const { data: menu, isLoading, isError, refetch } = useQuery({
    queryKey: ['public-menu'],
    queryFn: publicApi.menu,
    refetchInterval: 60_000,
  });
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [picking, setPicking] = useState<MenuEntry | null>(null);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [name, setName] = useState('');
  // With scan to pay on, the customer must pick a method so the option is never missed.
  const [pay, setPay] = useState<PayChoice | null>(null);
  const scanOnly = scanToPay && requireScan;
  const payChoice: PayChoice | null = !scanToPay ? 'counter' : scanOnly ? 'scan' : pay;

  const categories = useMemo(
    () => (menu?.categories ?? []).filter((c) => menu?.items.some((i) => i.categoryId === c.id)),
    [menu],
  );
  const activeCategory = categoryId ?? categories[0]?.id ?? null;
  const items = (menu?.items ?? []).filter((i) => i.categoryId === activeCategory);
  const count = cart.reduce((s, l) => s + l.quantity, 0);
  const total = cart.reduce((s, l) => s + l.quantity * l.unitPrice, 0);

  // Ordering from home: who and where. `website` is a spam trap hidden from people.
  const [contact, setContact] = useState({ phone: '', address: '', note: '', website: '' });
  const delivery = online?.type === 'DELIVERY';
  const deliveryFee = delivery ? online.deliveryFee : 0;
  const belowMinimum = delivery && online.minOrder > 0 && total < online.minOrder;
  const phoneOk = PH_MOBILE.test(contact.phone.replace(/[\s\-().]/g, ''));
  const onlineMissing = !online
    ? null
    : name.trim().length < 2
      ? 'Enter your name'
      : !phoneOk
        ? 'Enter your mobile number'
        : delivery && contact.address.trim().length < 5
          ? 'Enter your delivery address'
          : belowMinimum
            ? `Minimum order is ${formatPrice(online.minOrder)}`
            : null;

  const place = useMutation({
    mutationFn: () => {
      const items = cart.map((l) => ({ menuItemId: l.menuItemId, quantity: l.quantity, modifierIds: l.modifierIds }));
      if (online) {
        return publicApi.placeOnlineOrder({
          type: online.type,
          customerName: name.trim(),
          customerPhone: contact.phone.trim(),
          deliveryAddress: delivery ? contact.address.trim() : undefined,
          notes: contact.note.trim() || undefined,
          items,
          website: contact.website || undefined,
        });
      }
      return publicApi.placeOrder(
        { source: source as 'KIOSK' | 'QR', type: orderType, tableToken, customerName: name.trim() || null, items },
        source === 'KIOSK' ? getKioskKey() : null,
      );
    },
    onSuccess: (order) => {
      setCart([]);
      setReviewOpen(false);
      setName('');
      setContact({ phone: '', address: '', note: '', website: '' });
      onPlaced(order, payChoice ?? 'counter');
    },
    onError: (e) => {
      toast.error(apiError(e, online ? 'Could not place the order. Please try again.' : 'Could not place the order. Please ask our staff.'));
      refetch();
    },
  });

  const add = (line: Omit<CartLine, 'key'>) => {
    const key = `${line.menuItemId}|${[...line.modifierIds].sort().join(',')}`;
    setCart((cur) => {
      const existing = cur.find((l) => l.key === key);
      if (existing) return cur.map((l) => (l.key === key ? { ...l, quantity: l.quantity + line.quantity } : l));
      return [...cur, { ...line, key }];
    });
  };
  const setQty = (key: string, q: number) =>
    setCart((cur) => (q <= 0 ? cur.filter((l) => l.key !== key) : cur.map((l) => (l.key === key ? { ...l, quantity: q } : l))));

  // The cart and checkout: in a sheet, or beside the menu on wide desktop screens.
  const reviewBody = (
    <>
      <ul className="divide-y divide-line">
        {cart.map((l) => (
          <li key={l.key} className={cn('flex items-center gap-4', lg ? 'py-6' : 'py-3')}>
            <div className="min-w-0 flex-1">
              <p className={cn('font-semibold', lg ? 'text-2xl' : 'text-base')}>{l.name}</p>
              {l.details && <p className={cn('text-muted', lg ? 'text-lg' : 'text-sm')}>{l.details}</p>}
              <p className={cn('num', lg ? 'mt-1 text-xl' : 'text-sm')}>{formatPrice(l.unitPrice * l.quantity)}</p>
            </div>
            <Stepper size={size} value={l.quantity} onChange={(q) => setQty(l.key, q)} label={l.name} />
          </li>
        ))}
      </ul>
      {cart.length === 0 && <p className="py-8 text-center text-muted">Your order is empty.</p>}

      {source === 'KIOSK' && cart.length > 0 && (
        <label className={cn('mt-4 block font-semibold', lg ? 'text-2xl' : 'text-sm')}>
          Name for your order <span className="font-normal text-muted">(optional)</span>
          <input
            className={cn('input mt-2', lg && 'min-h-[72px] text-2xl')}
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="So we can call you"
          />
        </label>
      )}

      {online && cart.length > 0 && (
        <div className="mt-5 space-y-3">
          <label className="block text-sm font-semibold">
            Your name
            <input
              className="input mt-1"
              autoComplete="name"
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label className="block text-sm font-semibold">
            Mobile number
            <input
              className="input mt-1"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              maxLength={20}
              placeholder="0917 123 4567"
              value={contact.phone}
              onChange={(e) => setContact({ ...contact, phone: e.target.value })}
              aria-invalid={contact.phone.length > 0 && !phoneOk}
            />
            <span className="mt-1 block text-xs font-normal text-muted">
              {delivery ? 'Our rider will call this number.' : 'We’ll call this number if there’s a problem with your order.'}
            </span>
          </label>
          {delivery && (
            <label className="block text-sm font-semibold">
              Delivery address
              <textarea
                className="input mt-1"
                rows={3}
                autoComplete="street-address"
                maxLength={300}
                placeholder="House no., street, barangay, landmark"
                value={contact.address}
                onChange={(e) => setContact({ ...contact, address: e.target.value })}
              />
            </label>
          )}
          <label className="block text-sm font-semibold">
            Note <span className="font-normal text-muted">(optional)</span>
            <input
              className="input mt-1"
              maxLength={200}
              placeholder={delivery ? 'e.g. Gate is blue, call when outside' : 'e.g. Pick up at 3 pm'}
              value={contact.note}
              onChange={(e) => setContact({ ...contact, note: e.target.value })}
            />
          </label>
          {/* Spam trap: hidden from people and screen readers; bots that fill every field get rejected. */}
          <input
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            className="absolute -left-[9999px] h-px w-px opacity-0"
            value={contact.website}
            onChange={(e) => setContact({ ...contact, website: e.target.value })}
          />
        </div>
      )}

      {scanOnly && cart.length > 0 && (
        <div className={cn('mt-6 flex items-start gap-3 rounded-2xl bg-brand-50 p-4', lg && 'mt-8 p-6')}>
          <QrCode className={cn('shrink-0 text-brand-600', lg ? 'h-9 w-9' : 'h-5 w-5')} aria-hidden />
          <p className={lg ? 'text-xl' : 'text-sm'}>
            <span className="font-semibold">{online ? 'Online orders are paid first.' : 'Pick up orders are paid by scanning.'}</span>{' '}
            Pay with GCash or Maya, then send us a screenshot of your payment.
            {online && ' We start making your order once we’ve checked it.'}
          </p>
        </div>
      )}

      {scanToPay && !scanOnly && cart.length > 0 && (
        <fieldset className={cn('mt-6', lg && 'mt-8')}>
          <legend className={cn('mb-2 font-semibold', lg ? 'text-2xl' : 'text-sm')}>How will you pay?</legend>
          <div className={cn('grid grid-cols-2', lg ? 'gap-4' : 'gap-2')}>
            {(
              [
                ['counter', 'Pay at the counter', Banknote],
                ['scan', 'Scan to pay', QrCode],
              ] as const
            ).map(([value, label, Icon]) => (
              <button
                key={value}
                type="button"
                aria-pressed={pay === value}
                onClick={() => setPay(value)}
                className={cn(
                  'flex items-center justify-center gap-3 rounded-2xl border-2 font-semibold transition',
                  pay === value ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-line bg-white',
                  lg ? 'min-h-[88px] text-2xl' : 'min-h-[52px] text-sm',
                )}
              >
                <Icon className={lg ? 'h-8 w-8' : 'h-5 w-5'} aria-hidden />
                {label}
              </button>
            ))}
          </div>
          {pay === 'scan' && (
            <p className={cn('mt-2 text-muted', lg ? 'text-lg' : 'text-sm')}>
              Pay with GCash or Maya, then send us a screenshot of your payment.
            </p>
          )}
        </fieldset>
      )}

      <div className={cn('mt-6 border-t border-line pt-5', lg && 'mt-8 pt-8')}>
        {delivery && (
          <div className="mb-2 space-y-1 text-sm">
            <div className="flex justify-between">
              <span>Items</span>
              <span className="num">{formatPrice(total)}</span>
            </div>
            <div className="flex justify-between">
              <span>Delivery fee</span>
              <span className="num">{deliveryFee ? formatPrice(deliveryFee) : 'Free'}</span>
            </div>
          </div>
        )}
        <div className={cn('mb-1 flex items-baseline justify-between', lg ? 'text-3xl' : 'text-lg')}>
          <span className="font-semibold">Total</span>
          <span className="font-display font-bold num">{formatPrice(total + deliveryFee)}</span>
        </div>
        <p className={cn('mb-5 text-muted', lg ? 'text-lg' : 'text-sm')}>{payChoice === 'scan' ? 'You’ll scan to pay next.' : payChoice === 'counter' ? 'You’ll pay at the counter.' : ''}</p>
        {belowMinimum && (
          <p className="mb-3 rounded-lg bg-warn-50 px-3 py-2 text-sm text-warn-700">
            Add {formatPrice(online!.minOrder - total)} more for delivery (minimum order {formatPrice(online!.minOrder)}).
          </p>
        )}
        <button
          type="button"
          disabled={cart.length === 0 || place.isPending || !payChoice || !!onlineMissing}
          onClick={() => place.mutate()}
          className={cn('btn-accent w-full', lg ? 'min-h-[96px] rounded-2xl text-3xl' : 'min-h-[52px] text-base')}
        >
          {place.isPending
            ? 'Placing order…'
            : onlineMissing
              ? onlineMissing
              : !payChoice
              ? 'Choose how to pay'
              : payChoice === 'scan'
                ? 'Place order & pay'
                : 'Place order'}
        </button>
        {online && (
          <p className="mt-3 text-center text-xs text-muted">Unpaid orders are cancelled after 30 minutes.</p>
        )}
      </div>
    </>
  );

  if (isLoading) {
    return <p className={cn('flex flex-1 items-center justify-center text-muted', lg ? 'text-3xl' : 'text-base')}>Loading menu…</p>;
  }
  if (isError || !menu) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
        <p className={lg ? 'text-3xl' : 'text-lg'}>We couldn’t load the menu.</p>
        <button className="btn-primary" onClick={() => refetch()}>
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Category tabs */}
      <nav
        aria-label="Menu categories"
        className={cn('sticky top-0 z-10 flex gap-2 overflow-x-auto border-b border-line bg-cream/95 backdrop-blur', lg ? 'gap-3 px-10 py-5' : wide ? 'px-4 py-3 sm:px-6 lg:px-[max(2rem,calc((100vw-80rem)/2+2rem))]' : 'px-4 py-3')}
      >
        {onBack && (
          <button type="button" onClick={onBack} aria-label="Start over" className={cn('chip-off shrink-0', lg && 'min-h-[64px] px-6 text-xl')}>
            <ArrowLeft className={lg ? 'h-6 w-6' : 'h-4 w-4'} aria-hidden />
          </button>
        )}
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={c.id === activeCategory}
            onClick={() => setCategoryId(c.id)}
            className={cn(c.id === activeCategory ? 'chip-on' : 'chip-off', 'shrink-0', lg && 'min-h-[64px] px-7 text-xl')}
          >
            {c.name}
          </button>
        ))}
      </nav>

      {/* Items, plus the order beside them on wide desktop screens */}
      <div className={wide ? 'mx-auto flex w-full max-w-7xl flex-1 items-start lg:gap-6 lg:px-8' : 'contents'}>
      <ul
        className={cn(
          'grid flex-1 content-start overflow-auto',
          lg
            ? 'grid-cols-3 gap-5 p-10 pb-48'
            : wide
              ? 'grid-cols-2 gap-3 p-4 pb-28 sm:grid-cols-3 sm:gap-4 sm:p-6 sm:pb-28 md:grid-cols-4 lg:grid-cols-3 lg:px-0 lg:pb-8 xl:grid-cols-4'
              : 'grid-cols-2 gap-3 p-4 pb-28',
        )}
      >
        {items.map((i) => (
          <li key={i.id}>
            <button
              type="button"
              disabled={i.soldOut}
              onClick={() => {
                if (i.modifierGroups.length === 0) {
                  add({ menuItemId: i.id, name: i.name, quantity: 1, unitPrice: i.basePrice, modifierIds: [], details: '' });
                  toast.success(`${i.name} added`, { duration: 1200 });
                } else setPicking(i);
              }}
              className={cn(
                'card flex h-full w-full flex-col overflow-hidden text-left transition active:scale-[0.98] disabled:opacity-50',
                !i.soldOut && 'hover:ring-2 hover:ring-brand-400',
              )}
            >
              <span className={cn('flex w-full items-center justify-center overflow-hidden bg-brand-100 text-brand-600', lg ? 'h-44' : wide ? 'h-24 sm:h-32 xl:h-36' : 'h-24')}>
                {i.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={i.imageUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
                ) : (
                  <Coffee className={lg ? 'h-16 w-16' : 'h-9 w-9'} aria-hidden />
                )}
              </span>
              <span className={cn('flex flex-1 flex-col', lg ? 'p-5' : 'p-3')}>
                <span className={cn('font-semibold leading-tight', lg ? 'text-2xl' : 'text-sm')}>{i.name}</span>
                {lg && i.description && <span className="mt-1 line-clamp-2 text-base text-muted">{i.description}</span>}
                {wide && !lg && i.description && (
                  <span className="mt-1 hidden text-xs text-muted sm:line-clamp-2">{i.description}</span>
                )}
                <span className={cn('mt-auto flex items-center justify-between pt-2', lg ? 'text-2xl' : 'text-sm')}>
                  <span className="font-bold num">{formatPrice(i.basePrice)}</span>
                  {i.soldOut ? (
                    <span className="badge-danger">Sold out</span>
                  ) : i.left !== null && i.left <= 5 ? (
                    <span className="badge-warn">{i.left} left</span>
                  ) : null}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {wide && (
        <aside
          aria-label="Your order"
          className="sticky top-20 my-6 hidden max-h-[calc(100vh-6.5rem)] w-[380px] shrink-0 overflow-auto rounded-3xl bg-white p-6 shadow-sm ring-1 ring-line lg:block"
        >
          <h2 className="mb-3 flex items-center gap-2 font-display text-xl font-bold">
            <ShoppingBag className="h-5 w-5 text-brand-600" aria-hidden />
            Your order
          </h2>
          {cart.length === 0 ? <p className="py-10 text-center text-sm text-muted">Tap an item to add it to your order.</p> : reviewBody}
        </aside>
      )}
      </div>

      {/* Cart bar (hidden on desktop when the order is shown beside the menu) */}
      {count > 0 && (
        <div
          className={cn(
            'fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white shadow-[0_-8px_24px_rgba(0,0,0,0.08)]',
            lg ? 'p-8' : 'p-3',
            wide && 'sm:px-6 lg:hidden',
          )}
        >
          <button
            type="button"
            className={cn(
              'btn-primary w-full justify-between',
              lg ? 'min-h-[96px] rounded-2xl px-10 text-3xl' : 'min-h-[52px] text-base',
              wide && 'mx-auto flex max-w-xl',
            )}
            onClick={() => setReviewOpen(true)}
          >
            <span className="flex items-center gap-3">
              <ShoppingBag className={lg ? 'h-9 w-9' : 'h-5 w-5'} aria-hidden />
              View order · {count} item{count === 1 ? '' : 's'}
            </span>
            <span className="font-bold num">{formatPrice(total)}</span>
          </button>
        </div>
      )}

      {picking && (
        <ItemSheet
          key={picking.id}
          item={picking}
          size={size}
          wide={wide}
          onClose={() => setPicking(null)}
          onAdd={(line) => {
            add(line);
            setPicking(null);
          }}
        />
      )}

      {reviewOpen && (
        <Sheet size={size} wide={wide} className={wide ? 'lg:hidden' : undefined} title="Your order" onClose={() => setReviewOpen(false)}>
          {reviewBody}
        </Sheet>
      )}
    </div>
  );
}

function ItemSheet({
  item,
  size,
  wide = false,
  onClose,
  onAdd,
}: {
  item: MenuEntry;
  size: 'md' | 'lg';
  wide?: boolean;
  onClose: () => void;
  onAdd: (line: Omit<CartLine, 'key'>) => void;
}) {
  const lg = size === 'lg';
  const opts = useOptionState(item.modifierGroups, item.basePrice);
  const [qty, setQty] = useState(1);
  return (
    <Sheet size={size} wide={wide} title={item.name} onClose={onClose}>
      {item.description && <p className={cn('mb-5 text-muted', lg ? 'text-xl' : 'text-sm')}>{item.description}</p>}
      <OptionPicker groups={item.modifierGroups} selected={opts.selected} onToggle={opts.toggle} size={size} />
      <div className={cn('mt-8 flex items-center gap-4', lg && 'mt-10 gap-6')}>
        <Stepper size={size} value={qty} min={1} onChange={setQty} label={item.name} />
        <button
          type="button"
          disabled={opts.missing.length > 0}
          onClick={() =>
            onAdd({
              menuItemId: item.id,
              name: item.name,
              quantity: qty,
              unitPrice: opts.unitPrice,
              modifierIds: opts.selected,
              details: opts.names.join(' · '),
            })
          }
          className={cn('btn-primary flex-1 justify-between', lg ? 'min-h-[96px] rounded-2xl px-8 text-3xl' : 'min-h-[52px] text-base')}
        >
          <span>{opts.missing.length ? `Choose ${opts.missing[0].name.toLowerCase()}` : 'Add to order'}</span>
          <span className="num">{formatPrice(opts.unitPrice * qty)}</span>
        </button>
      </div>
    </Sheet>
  );
}

function Stepper({
  value,
  onChange,
  size,
  min = 0,
  label,
}: {
  value: number;
  onChange: (n: number) => void;
  size: 'md' | 'lg';
  min?: number;
  label: string;
}) {
  const lg = size === 'lg';
  const btn = cn('flex items-center justify-center rounded-full border border-line bg-white', lg ? 'h-16 w-16' : 'h-10 w-10');
  return (
    <div className="flex shrink-0 items-center gap-3">
      <button type="button" className={btn} aria-label={`Fewer ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)}>
        {value === 1 && min === 0 ? <Trash2 className={lg ? 'h-7 w-7' : 'h-4 w-4'} aria-hidden /> : <Minus className={lg ? 'h-7 w-7' : 'h-4 w-4'} aria-hidden />}
      </button>
      <span className={cn('w-8 text-center font-semibold num', lg ? 'text-3xl' : 'text-base')} aria-live="polite">
        {value}
      </span>
      <button type="button" className={btn} aria-label={`More ${label}`} disabled={value >= 20} onClick={() => onChange(value + 1)}>
        <Plus className={lg ? 'h-7 w-7' : 'h-4 w-4'} aria-hidden />
      </button>
    </div>
  );
}

function Sheet({
  title,
  size,
  wide = false,
  className,
  onClose,
  children,
}: {
  title: string;
  size: 'md' | 'lg';
  /** On tablets and up, a centred dialog instead of a sheet from the bottom. */
  wide?: boolean;
  className?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const lg = size === 'lg';
  return (
    <div className={cn('fixed inset-0 z-40 flex items-end justify-center bg-black/50', wide && 'sm:items-center sm:p-6', className)} onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn('max-h-[90vh] w-full overflow-auto rounded-t-3xl bg-white', lg ? 'p-10' : 'max-w-lg p-5', wide && 'sm:rounded-3xl sm:p-6')}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={cn('mb-5 flex items-start justify-between gap-4', lg && 'mb-8')}>
          <h2 className={cn('font-display font-bold', lg ? 'text-4xl' : 'text-xl')}>{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className={cn('rounded-full bg-cream p-2', lg && 'p-4')}>
            <X className={lg ? 'h-8 w-8' : 'h-5 w-5'} aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
