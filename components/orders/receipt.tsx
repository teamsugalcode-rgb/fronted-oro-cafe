'use client';

import type { Order, ShopInfo } from '@/types';
import { PAYMENT_LABEL, formatCurrency, formatDate, orderSubtitle } from '@/lib/utils';

const DISCOUNT_LABEL = { NONE: '', SENIOR: 'Senior citizen 20%', PWD: 'PWD 20%', PROMO: 'Promo' } as const;

/** 80mm thermal-style receipt. Wrap in .print-area and call window.print(). */
export function Receipt({ order, shop, bill = false }: { order: Order; shop?: ShopInfo; bill?: boolean }) {
  const payment = order.payments?.[order.payments.length - 1];
  const discounted = order.discountType !== 'NONE';

  return (
    <div className="mx-auto w-full max-w-[320px] bg-white font-mono text-[12px] leading-relaxed text-ink">
      <div className="text-center">
        <div className="font-display text-base font-bold tracking-tight">{shop?.shop_name || 'ORO Cafe Kitchen'}</div>
        {shop?.shop_address && <div>{shop.shop_address}</div>}
        {shop?.shop_tin && <div>TIN {shop.shop_tin}</div>}
        <div className="mt-2 font-bold">{bill ? 'BILL — NOT AN OFFICIAL RECEIPT' : 'SALES RECEIPT'}</div>
      </div>
      <div className="my-2 border-t border-dashed border-ink/40" />
      <div className="flex justify-between"><span>Order</span><span>{order.number}</span></div>
      <div className="flex justify-between"><span>Date</span><span>{formatDate(order.paidAt ?? order.createdAt)}</span></div>
      <div>{orderSubtitle(order)}</div>
      {order.createdBy && <div>Cashier: {order.createdBy.fullName}</div>}
      <div className="my-2 border-t border-dashed border-ink/40" />
      {order.items.map((i) => (
        <div key={i.id} className="mb-1">
          <div className="flex justify-between gap-2">
            <span>{i.quantity}× {i.name}</span>
            <span>{formatCurrency(i.lineTotal)}</span>
          </div>
          {i.modifiers.length > 0 && <div className="pl-4 text-ink/70">{i.modifiers.map((m) => m.name).join(', ')}</div>}
        </div>
      ))}
      <div className="my-2 border-t border-dashed border-ink/40" />
      <div className="flex justify-between"><span>Subtotal</span><span>{formatCurrency(order.subtotal)}</span></div>
      {discounted && (
        <div className="flex justify-between">
          <span>{DISCOUNT_LABEL[order.discountType]}</span>
          <span>−{formatCurrency(order.discountAmount)}</span>
        </div>
      )}
      {Number(order.deliveryFee) > 0 && (
        <div className="flex justify-between"><span>Delivery fee</span><span>{formatCurrency(order.deliveryFee)}</span></div>
      )}
      <div className="flex justify-between text-sm font-bold"><span>TOTAL</span><span>{formatCurrency(order.total)}</span></div>
      {payment && !bill && (
        <>
          <div className="flex justify-between"><span>{PAYMENT_LABEL[payment.method]}</span><span>{formatCurrency(payment.tendered)}</span></div>
          {payment.method === 'CASH' && (
            <div className="flex justify-between"><span>Change</span><span>{formatCurrency(payment.change)}</span></div>
          )}
          {payment.reference && <div>Ref: {payment.reference}</div>}
        </>
      )}
      {order.paymentStatus === 'VOIDED' && <div className="mt-2 text-center font-bold">*** VOIDED ***</div>}
      <div className="mt-3 text-center">{shop?.receipt_footer || 'Thank you for visiting!'}</div>
    </div>
  );
}
