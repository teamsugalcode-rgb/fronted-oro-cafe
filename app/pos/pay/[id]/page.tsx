'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Delete, ImageIcon, Printer } from 'lucide-react';
import toast from 'react-hot-toast';
import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell, LoadingPanel } from '@/components/ui/loading-panel';
import { Modal } from '@/components/ui/modal';
import { Receipt } from '@/components/orders/receipt';
import { OnlineCustomer } from '@/components/orders/online-customer';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { apiError, ordersApi, publicApi } from '@/lib/resources';
import { sendToDisplay } from '@/lib/customer-display';
import { ORDER_TYPE_LABEL, PAYMENT_LABEL, cn, formatCurrency, formatPrice, orderSubtitle } from '@/lib/utils';
import type { DiscountType, Order, PaymentMethod } from '@/types';

const METHODS: PaymentMethod[] = ['CASH', 'CARD', 'GCASH', 'MAYA'];
const DISCOUNT_LABEL: Record<DiscountType, string | null> = {
  NONE: null,
  SENIOR: 'Senior citizen 20%',
  PWD: 'PWD 20%',
  PROMO: 'Promo',
};

/** Exact, then the next round notes a customer is likely to hand over. */
function quickCash(due: number): number[] {
  const set = new Set<number>([due]);
  for (const step of [50, 100, 500, 1000]) set.add(Math.ceil(due / step) * step);
  [1000, 2000].forEach((n) => n >= due && set.add(n));
  return [...set].sort((a, b) => a - b).slice(0, 4);
}

export default function PaymentPage() {
  const { ready } = useRequireAuth('orders.manage');
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [cash, setCash] = useState(''); // digits typed on the keypad, in pesos
  const [reference, setReference] = useState('');
  const [promoOpen, setPromoOpen] = useState(false);
  const [billOpen, setBillOpen] = useState(false);
  const [paid, setPaid] = useState<Order | null>(null);
  const [proofOpen, setProofOpen] = useState(false);

  const { data: order, isLoading } = useQuery({
    queryKey: ['order', id],
    queryFn: () => ordersApi.get(id),
    enabled: ready && !!id,
  });
  const { data: shop } = useQuery({ queryKey: ['shop'], queryFn: publicApi.shop, enabled: ready, staleTime: 300_000 });

  // A customer who scanned to pay sent an e-wallet screenshot: start on GCash.
  const hasProof = !!order?.paymentProofUrl;
  useEffect(() => {
    if (hasProof) setMethod('GCASH');
  }, [hasProof]);

  const due = Number(order?.total ?? 0);
  const tendered = method === 'CASH' ? (cash === '' ? null : Number(cash)) : due;
  const change = tendered !== null ? tendered - due : null;
  const short = method === 'CASH' && tendered !== null && tendered < due;
  const quick = useMemo(() => quickCash(due), [due]);

  useEffect(() => {
    if (!order || order.paymentStatus !== 'UNPAID') return;
    sendToDisplay({
      kind: 'payment',
      number: order.number,
      orderType: ORDER_TYPE_LABEL[order.type],
      lines: order.items.map((i) => ({
        name: i.name,
        quantity: i.quantity,
        details: i.modifiers.map((m) => m.name).join(' · '),
        lineTotal: Number(i.lineTotal),
      })),
      subtotal: Number(order.subtotal),
      discount: Number(order.discountAmount),
      discountLabel: DISCOUNT_LABEL[order.discountType],
      total: due,
      method: PAYMENT_LABEL[method],
      tendered,
      change: change !== null && change >= 0 ? change : null,
    });
  }, [order, method, tendered, change, due]);

  const discount = useMutation({
    mutationFn: (d: { discountType: DiscountType; promoPercent?: number; promoAmount?: number }) => ordersApi.discount(id, d),
    onSuccess: (o) => {
      qc.setQueryData(['order', id], o);
      setCash('');
    },
    onError: (e) => toast.error(apiError(e, 'Could not apply discount')),
  });

  const pay = useMutation({
    mutationFn: () =>
      ordersApi.pay(id, {
        method,
        tendered: method === 'CASH' ? (tendered ?? due) : due,
        reference: reference.trim() || undefined,
      }),
    onSuccess: (o) => {
      setPaid(o);
      qc.invalidateQueries({ queryKey: ['orders-open'] });
      qc.invalidateQueries({ queryKey: ['menu-items'] });
      const p = o.payments?.[o.payments.length - 1];
      sendToDisplay({ kind: 'paid', number: o.number, total: Number(o.total), change: Number(p?.change ?? 0) });
    },
    onError: (e) => toast.error(apiError(e, 'Payment failed')),
  });

  const press = (key: string) => {
    if (method !== 'CASH') return;
    setCash((c) => {
      if (key === 'back') return c.slice(0, -1);
      const next = (c === '0' ? '' : c) + key;
      return next.length > 7 ? c : next;
    });
  };

  const finish = () => {
    sendToDisplay({ kind: 'idle' });
    router.push('/pos');
  };

  if (!ready) return <AuthLoadingShell />;

  return (
    <AppShell fullBleed>
      {isLoading || !order ? (
        <LoadingPanel />
      ) : order.paymentStatus !== 'UNPAID' && !paid ? (
        <div className="m-auto max-w-sm p-6 text-center">
          <p className="font-display text-xl font-bold">Order {order.number} is {order.paymentStatus.toLowerCase()}.</p>
          <Link href={`/orders/${order.id}`} className="btn-outline mt-4">View order</Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 min-h-0 flex-1 lg:h-screen lg:grid-cols-[minmax(0,1fr)_400px] xl:grid-cols-[minmax(0,1fr)_520px]">
          {/* ---------- Summary ---------- */}
          <section aria-label="Order summary" className="flex min-h-0 flex-col gap-5 p-5 sm:p-8 lg:overflow-y-auto">
            <div>
              <Link href="/pos" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-700">
                <ArrowLeft size={16} /> Back to order
              </Link>
              <h1 className="mt-3 font-display text-3xl font-bold">Order {order.number}</h1>
              <div className="mt-1 text-muted">
                {orderSubtitle(order)} · {order.items.reduce((s, i) => s + i.quantity, 0)} items
              </div>
            </div>

            <OnlineCustomer order={order} />

            <div className="card divide-y divide-[#F5EDE6]">
              {order.items.map((i) => (
                <div key={i.id} className="flex items-start justify-between gap-3 px-5 py-3.5">
                  <div className="min-w-0">
                    <div className="font-semibold">{i.quantity}× {i.name}</div>
                    {(i.modifiers.length > 0 || i.notes) && (
                      <div className="text-sm text-muted">
                        {[...i.modifiers.map((m) => m.name), i.notes].filter(Boolean).join(' · ')}
                      </div>
                    )}
                  </div>
                  <span className="num font-semibold">{formatCurrency(i.lineTotal)}</span>
                </div>
              ))}
            </div>

            <div>
              <div className="mb-2 text-sm font-semibold">Discount</div>
              <div className="flex flex-wrap gap-2">
                {(['SENIOR', 'PWD'] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={order.discountType === d}
                    disabled={discount.isPending}
                    onClick={() => discount.mutate({ discountType: order.discountType === d ? 'NONE' : d })}
                    className={order.discountType === d ? 'chip-on' : 'chip-off'}
                  >
                    {d === 'SENIOR' ? 'Senior 20%' : 'PWD 20%'}
                  </button>
                ))}
                <button
                  type="button"
                  aria-pressed={order.discountType === 'PROMO'}
                  disabled={discount.isPending}
                  onClick={() =>
                    order.discountType === 'PROMO' ? discount.mutate({ discountType: 'NONE' }) : setPromoOpen(true)
                  }
                  className={order.discountType === 'PROMO' ? 'chip-on' : 'chip-off'}
                >
                  Promo
                </button>
              </div>
              {(order.discountType === 'SENIOR' || order.discountType === 'PWD') && (
                <p className="mt-2 text-xs text-muted">
                  20% off the subtotal. Record the ID number on the bill.
                </p>
              )}
            </div>

            <div className="card space-y-2 p-5 text-sm">
              <Line label="Subtotal" value={formatCurrency(order.subtotal)} />
              {order.discountType !== 'NONE' && (
                <Line label={DISCOUNT_LABEL[order.discountType]!} value={`−${formatCurrency(order.discountAmount)}`} />
              )}
              {Number(order.deliveryFee) > 0 && <Line label="Delivery fee" value={formatCurrency(order.deliveryFee)} />}
              <div className="flex items-baseline justify-between border-t border-line pt-3">
                <span className="text-base font-bold">Amount due</span>
                <span className="num font-display text-3xl font-bold">{formatCurrency(due)}</span>
              </div>
            </div>
          </section>

          {/* ---------- Take payment ---------- */}
          <section aria-label="Take payment" className="flex flex-col gap-4 border-t border-line bg-white p-5 sm:p-8 lg:border-l lg:border-t-0 lg:overflow-y-auto">
            <h2 className="font-display text-xl font-bold">Payment method</h2>
            <div role="group" aria-label="Payment method" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {METHODS.map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={method === m}
                  onClick={() => setMethod(m)}
                  className={cn(
                    'min-h-[52px] rounded-xl border text-sm font-semibold',
                    method === m ? 'border-brand-500 bg-brand-500 text-white' : 'border-line hover:bg-brand-50',
                  )}
                >
                  {PAYMENT_LABEL[m]}
                </button>
              ))}
            </div>

            <div className="space-y-2 rounded-xl bg-cream p-4">
              <Line label="Amount due" value={formatCurrency(due)} />
              {method === 'CASH' ? (
                <>
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm">Cash received</span>
                    <span className={cn('num font-display text-2xl font-bold', cash === '' && 'text-muted')} aria-live="polite">
                      {cash === '' ? '—' : formatCurrency(Number(cash))}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm">{short ? 'Short by' : 'Change'}</span>
                    <span className={cn('num font-display text-2xl font-bold', short ? 'text-danger-600' : 'text-ok-600')}>
                      {change === null ? '—' : formatCurrency(Math.abs(change))}
                    </span>
                  </div>
                </>
              ) : (
                <div>
                  <label className="label" htmlFor="pay-ref">
                    {method === 'CARD' ? 'Approval code' : `${PAYMENT_LABEL[method]} reference no.`}
                  </label>
                  <input
                    id="pay-ref"
                    className="input"
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    maxLength={60}
                    placeholder="Optional"
                  />
                </div>
              )}
            </div>

            {order.paymentProofUrl && (
              <div className="flex items-center gap-4 rounded-xl border border-warn-200 bg-warn-50 p-3">
                <button
                  type="button"
                  onClick={() => setProofOpen(true)}
                  aria-label="View payment screenshot"
                  className="h-28 w-20 shrink-0 overflow-hidden rounded-lg border border-line bg-white"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={order.paymentProofUrl} alt="" className="h-full w-full object-cover" />
                </button>
                <div className="min-w-0 text-sm">
                  <p className="font-semibold text-warn-700">Customer sent a payment screenshot</p>
                  <p className="text-muted">Check the amount and reference in your GCash / Maya app before completing payment.</p>
                  <button type="button" className="mt-1 inline-flex items-center gap-1 font-semibold text-brand-600" onClick={() => setProofOpen(true)}>
                    <ImageIcon size={14} aria-hidden /> View full size
                  </button>
                </div>
              </div>
            )}

            {method === 'CASH' && (
              <>
                <div className="grid grid-cols-2 gap-2 min-[400px]:grid-cols-4">
                  {quick.map((amt, idx) => (
                    <button key={amt} type="button" className="btn-outline px-2" onClick={() => setCash(String(amt))}>
                      {idx === 0 ? 'Exact' : formatPrice(amt)}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-2" aria-label="Keypad">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0'].map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => press(k)}
                      className="min-h-[56px] rounded-xl border border-line text-xl font-semibold hover:bg-brand-50"
                    >
                      {k}
                    </button>
                  ))}
                  <button
                    type="button"
                    aria-label="Delete digit"
                    onClick={() => press('back')}
                    className="flex min-h-[56px] items-center justify-center rounded-xl border border-line hover:bg-brand-50"
                  >
                    <Delete size={22} />
                  </button>
                </div>
              </>
            )}

            <div className="mt-auto grid grid-cols-[auto_1fr] gap-2 pt-2">
              <button type="button" className="btn-outline" onClick={() => setBillOpen(true)}>
                <Printer size={16} /> Bill
              </button>
              <button
                type="button"
                className="btn-accent min-h-[56px] text-base"
                disabled={pay.isPending || short}
                onClick={() => pay.mutate()}
              >
                {pay.isPending
                  ? 'Processing…'
                  : method === 'CASH' && tendered === null
                    ? `Exact cash · ${formatCurrency(due)}`
                    : 'Complete payment'}
              </button>
            </div>
          </section>
        </div>
      )}

      <PromoModal
        open={promoOpen}
        subtotal={Number(order?.subtotal ?? 0)}
        onClose={() => setPromoOpen(false)}
        onApply={(d) => {
          discount.mutate({ discountType: 'PROMO', ...d });
          setPromoOpen(false);
        }}
      />

      {order && (
        <Modal open={billOpen} onClose={() => setBillOpen(false)} title="Bill" width="max-w-md">
          <div className="print-area">
            <Receipt order={order} shop={shop} bill />
          </div>
          <button type="button" className="btn-accent mt-4 w-full" onClick={() => window.print()}>
            <Printer size={16} /> Print bill
          </button>
        </Modal>
      )}

      {order?.paymentProofUrl && (
        <Modal open={proofOpen} onClose={() => setProofOpen(false)} title={`Payment screenshot · ${order.number}`} width="max-w-lg">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={order.paymentProofUrl} alt="Customer payment screenshot" className="mx-auto max-h-[75vh] w-auto rounded-lg" />
          <p className="mt-3 text-center text-sm text-muted">Amount due: <span className="num font-semibold text-ink">{formatCurrency(due)}</span></p>
        </Modal>
      )}

      {paid && (
        <Modal open onClose={finish} title={`Paid · ${paid.number}`} width="max-w-md">
          {paid.payments?.at(-1)?.method === 'CASH' && (
            <div className="mb-4 rounded-xl bg-ok-50 p-4 text-center">
              <div className="text-sm text-ok-700">Change</div>
              <div className="num font-display text-4xl font-bold text-ok-700">
                {formatCurrency(paid.payments?.at(-1)?.change ?? 0)}
              </div>
            </div>
          )}
          <p className="mb-4 text-sm text-muted">
            {paid.barStatus === 'SERVED' ? 'Grab & go only, nothing sent to the bar.' : 'Sent to the barista queue.'}
          </p>
          <div className="print-area max-h-[45vh] overflow-y-auto rounded-lg border border-line p-3">
            <Receipt order={paid} shop={shop} />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button type="button" className="btn-outline" onClick={() => window.print()}>
              <Printer size={16} /> Print receipt
            </button>
            <button type="button" className="btn-accent" onClick={finish}>
              New order
            </button>
          </div>
        </Modal>
      )}
    </AppShell>
  );
}

function Line({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className={cn('flex justify-between', muted && 'text-muted')}>
      <span>{label}</span>
      <span className="num">{value}</span>
    </div>
  );
}

function PromoModal({
  open,
  subtotal,
  onClose,
  onApply,
}: {
  open: boolean;
  subtotal: number;
  onClose: () => void;
  onApply: (d: { promoPercent?: number; promoAmount?: number }) => void;
}) {
  const [mode, setMode] = useState<'percent' | 'amount'>('percent');
  const [value, setValue] = useState('');
  const n = Number(value);
  const valid = n > 0 && (mode === 'percent' ? n <= 100 : n <= subtotal);

  return (
    <Modal open={open} onClose={onClose} title="Promo discount" width="max-w-sm">
      <div role="group" aria-label="Discount type" className="mb-4 grid grid-cols-2 gap-2">
        <button type="button" aria-pressed={mode === 'percent'} className={mode === 'percent' ? 'chip-on' : 'chip-off'} onClick={() => setMode('percent')}>
          Percent
        </button>
        <button type="button" aria-pressed={mode === 'amount'} className={mode === 'amount' ? 'chip-on' : 'chip-off'} onClick={() => setMode('amount')}>
          Peso amount
        </button>
      </div>
      <label className="label" htmlFor="promo-value">{mode === 'percent' ? 'Percent off' : 'Amount off (₱)'}</label>
      <input
        id="promo-value"
        className="input"
        type="number"
        inputMode="decimal"
        min={0}
        max={mode === 'percent' ? 100 : subtotal}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        autoFocus
      />
      <button
        type="button"
        className="btn-accent mt-4 w-full"
        disabled={!valid}
        onClick={() => {
          onApply(mode === 'percent' ? { promoPercent: n } : { promoAmount: n });
          setValue('');
        }}
      >
        Apply promo
      </button>
    </Modal>
  );
}
