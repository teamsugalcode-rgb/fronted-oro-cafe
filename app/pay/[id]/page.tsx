'use client';

import { useParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2 } from 'lucide-react';
import { PaymentProofUpload, PaymentQr } from '@/components/ordering/scan-to-pay';
import { publicApi } from '@/lib/resources';
import { formatPrice } from '@/lib/utils';

/** Scan to pay on the customer's phone: opened from the QR on the kiosk to upload the payment screenshot. */
export default function PayOrderPage() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const { data: shop } = useQuery({ queryKey: ['shop'], queryFn: publicApi.shop, staleTime: 60_000 });
  const { data: order, isLoading, isError } = useQuery({
    queryKey: ['pay-order', id],
    queryFn: () => publicApi.order(id),
    enabled: !!id,
    refetchInterval: 10_000,
  });

  const shopName = shop?.shop_name || 'ORO Cafe Kitchen';

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col bg-cream">
      <header className="flex items-center gap-2 bg-roast-950 px-4 py-3 text-white">
        <img src="/brand/oro-cafe-logo.jpg" alt="" className="h-9 w-auto shrink-0 rounded-lg bg-white p-0.5" />
        <span className="font-display font-bold">{shopName}</span>
      </header>

      <div className="flex flex-1 flex-col items-center p-6 text-center">
        {isLoading ? (
          <p className="m-auto text-muted">Loading your order…</p>
        ) : isError || !order ? (
          <p className="m-auto text-lg">We couldn’t find this order. Please ask our staff.</p>
        ) : order.paymentStatus !== 'UNPAID' ? (
          <div className="m-auto">
            <CheckCircle2 className="mx-auto h-14 w-14 text-ok-600" aria-hidden />
            <p className="mt-4 font-display text-2xl font-bold">
              {order.paymentStatus === 'PAID' ? 'Payment confirmed' : 'This order was cancelled'}
            </p>
            <p className="mt-2 text-muted">
              Order <span className="font-semibold num">{order.number}</span>
              {order.paymentStatus === 'PAID' && '. Watch the board for your number.'}
            </p>
          </div>
        ) : (
          <>
            <p className="text-muted">
              Order <span className="font-semibold text-ink num">{order.number}</span>
            </p>
            <h1 className="mt-1 font-display text-3xl font-bold">
              Pay <span className="num">{formatPrice(order.total)}</span>
            </h1>

            {shop?.payment_qr_url && (
              <section className="mt-6 w-full">
                <p className="mb-3 font-semibold">1. Scan with GCash or Maya and pay</p>
                <PaymentQr url={shop.payment_qr_url} size="md" />
                <p className="mt-2 text-sm text-muted">Already scanned it on the kiosk? Skip to step 2.</p>
              </section>
            )}

            <section className="mt-8 w-full">
              <p className="mb-3 font-semibold">2. Upload the screenshot of your payment</p>
              <PaymentProofUpload
                order={order}
                size="md"
                onUploaded={(o) => qc.setQueryData(['pay-order', id], o)}
              />
              {order.paymentProofUploaded && (
                <p className="mt-4 text-sm text-muted">
                  Thanks! We’ll check your payment and start your order. Watch the board for your number.
                </p>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
