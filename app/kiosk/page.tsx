'use client';

import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { QRCodeSVG } from 'qrcode.react';
import { CheckCircle2, PackageCheck, ShoppingBag, UtensilsCrossed } from 'lucide-react';
import { CustomerOrdering, type PayChoice } from '@/components/ordering/customer-ordering';
import { PaymentProofUpload, PaymentQr } from '@/components/ordering/scan-to-pay';
import { useMediaQuery } from '@/hooks/use-media-query';
import { getKioskKey, takeKeyFromPairingLink } from '@/lib/kiosk-key';
import { publicApi } from '@/lib/resources';
import { formatPrice } from '@/lib/utils';
import type { OrderType, PublicOrder } from '@/types';

const IDLE_RESET_MS = 90_000;
const DONE_RESET_MS = 25_000;
const PAY_RESET_MS = 5 * 60_000; // time to pay in the e-wallet app and send the screenshot

const KIOSK_TYPE_LABEL: Record<OrderType, string> = {
  DINE_IN: 'Dine in',
  TAKEOUT: 'Take out',
  PICKUP: 'Pick up',
  DELIVERY: 'Delivery',
};

/**
 * Self-order kiosk, laid out for a 1080×1920 portrait touchscreen. Orders are paid at the counter,
 * or by scanning the shop's GCash / Maya QR and sending a payment screenshot for the cashier to check.
 */
export default function KioskPage() {
  const { data: shop, isLoading } = useQuery({ queryKey: ['shop'], queryFn: publicApi.shop, staleTime: 60_000, refetchInterval: 60_000 });
  const [step, setStep] = useState<'start' | 'menu' | 'pay' | 'done'>('start');
  const [pay, setPay] = useState<PayChoice>('counter');
  const [origin, setOrigin] = useState('');
  const [orderType, setOrderType] = useState<OrderType>('TAKEOUT');
  const [placed, setPlaced] = useState<PublicOrder | null>(null);
  const [session, setSession] = useState(0); // remounts the ordering flow to clear the cart
  const idleTimer = useRef<number>();
  // Full kiosk sizing on the touchscreen; regular sizing when opened on a phone or small tablet.
  const large = useMediaQuery('(min-width: 768px)', true);

  useEffect(() => setOrigin(window.location.origin), []);

  // Only a paired tablet can place kiosk orders. A pairing link (/kiosk#pair=…) saves its key here.
  const [kioskKey, setKioskKeyState] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    takeKeyFromPairingLink();
    setKioskKeyState(getKioskKey());
  }, []);
  const { data: pairing } = useQuery({
    queryKey: ['kiosk-pairing', kioskKey],
    queryFn: () => publicApi.kiosk(kioskKey ?? null),
    enabled: kioskKey !== undefined,
    refetchInterval: 5 * 60_000, // a kiosk removed in Settings locks within minutes
  });

  const reset = () => {
    setStep('start');
    setPlaced(null);
    setPay('counter');
    setSession((s) => s + 1);
  };

  // Abandoned orders reset after a period without touches.
  useEffect(() => {
    if (step !== 'menu') return;
    const arm = () => {
      window.clearTimeout(idleTimer.current);
      idleTimer.current = window.setTimeout(reset, IDLE_RESET_MS);
    };
    arm();
    window.addEventListener('pointerdown', arm);
    return () => {
      window.clearTimeout(idleTimer.current);
      window.removeEventListener('pointerdown', arm);
    };
  }, [step]);

  useEffect(() => {
    if (step !== 'done' && step !== 'pay') return;
    const t = window.setTimeout(reset, step === 'pay' ? PAY_RESET_MS : DONE_RESET_MS);
    return () => window.clearTimeout(t);
  }, [step]);

  // While paying, watch for a screenshot sent from the customer's phone.
  const { data: live } = useQuery({
    queryKey: ['kiosk-order', placed?.id],
    queryFn: () => publicApi.order(placed!.id),
    enabled: step === 'pay' && !!placed,
    refetchInterval: 3000,
  });
  useEffect(() => {
    if (step === 'pay' && live?.paymentProofUploaded) {
      setPlaced(live);
      setStep('done');
    }
  }, [step, live]);

  const shopName = shop?.shop_name || 'ORO Cafe Kitchen';
  const paymentQr = shop?.payment_qr_url || '';

  if (!isLoading && shop?.kiosk_enabled === 'false') {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-roast-950 p-6 text-center text-white md:p-16">
        <h1 className="font-display text-4xl font-bold md:text-6xl">{shopName}</h1>
        <p className="mt-8 text-xl text-white/70 md:text-3xl">Self-ordering is closed right now. Please order at the counter.</p>
      </main>
    );
  }

  if (pairing && !pairing.paired) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-roast-950 p-6 text-center text-white md:p-16">
        <h1 className="font-display text-4xl font-bold md:text-6xl">{shopName}</h1>
        <p className="mt-8 text-xl text-white/70 md:text-3xl">This screen isn’t set up for self-ordering. Please order at the counter.</p>
        <p className="mt-12 max-w-xl text-sm text-white/40 md:text-base">
          Manager: open Settings → Kiosk devices, then choose “Use on this device”, or open a kiosk pairing link on this
          tablet.
        </p>
      </main>
    );
  }

  if (step === 'start') {
    return (
      <main className="flex min-h-screen flex-col items-center justify-between bg-roast-950 px-6 py-12 text-center text-white md:px-16 md:py-24">
        <div className="flex flex-col items-center">
          <img src="/brand/oro-cafe-logo.jpg" alt="" className="h-36 w-auto rounded-3xl bg-white p-4 md:h-64 md:rounded-[2rem] md:p-6" />
          <h1 className="mt-6 font-display text-4xl font-bold tracking-tight md:mt-10 md:text-7xl">{shopName}</h1>
          {shop?.shop_tagline && <p className="mt-3 text-xl text-white/70 md:mt-5 md:text-3xl">{shop.shop_tagline}</p>}
        </div>
        <div className="w-full max-w-3xl">
          <p className="mb-6 text-2xl font-semibold md:mb-8 md:text-4xl">Where will you enjoy your order?</p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 md:gap-8">
            {(
              [
                ['DINE_IN', 'Dine in', UtensilsCrossed],
                ['TAKEOUT', 'Take out', ShoppingBag],
                ['PICKUP', 'Pick up', PackageCheck],
              ] as const
            ).map(([type, label, Icon]) => (
              <button
                key={type}
                type="button"
                onClick={() => {
                  setOrderType(type);
                  setStep('menu');
                }}
                className="flex flex-col items-center gap-4 rounded-3xl bg-white px-4 py-8 text-roast-950 md:gap-6 md:rounded-[2rem] md:px-8 md:py-14 transition active:scale-[0.98]"
              >
                <Icon className="h-12 w-12 text-brand-600 md:h-20 md:w-20" aria-hidden />
                <span className="font-display text-2xl font-bold md:text-4xl">{label}</span>
                {type === 'PICKUP' && paymentQr && (
                  <span className="-mt-2 text-base text-muted md:-mt-3 md:text-xl">Scan to pay</span>
                )}
              </button>
            ))}
          </div>
        </div>
        <p className="text-lg text-white/50 md:text-2xl">
          {paymentQr ? 'Order here, then pay at the counter or scan to pay.' : 'Order here, pay at the counter.'}
        </p>
      </main>
    );
  }

  if (step === 'pay' && placed) {
    const uploadUrl = `${origin}/pay/${placed.id}`;
    return (
      <main className="flex min-h-screen flex-col items-center bg-roast-950 px-6 py-10 text-center text-white md:px-16 md:py-16">
        <p className="text-xl text-white/70 md:text-3xl">
          Order <span className="font-bold text-white num">{placed.number}</span>
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold md:text-6xl">
          Pay <span className="text-brand-400 num">{formatPrice(placed.total)}</span>
        </h1>

        <ol className="mt-8 grid grid-cols-1 w-full max-w-4xl gap-6 md:mt-12 md:grid-cols-2 md:gap-10">
          <li className="flex flex-col items-center rounded-3xl bg-white/5 p-5 md:p-8">
            <p className="mb-4 text-xl font-semibold md:mb-6 md:text-3xl">1. Scan with GCash or Maya and pay</p>
            {paymentQr ? <PaymentQr url={paymentQr} size={large ? 'lg' : 'md'} /> : null}
            <p className="mt-4 text-base text-white/60 md:text-xl">Then take a screenshot of the payment confirmation.</p>
          </li>
          <li className="flex flex-col items-center rounded-3xl bg-white/5 p-5 md:p-8">
            <p className="mb-4 text-xl font-semibold md:mb-6 md:text-3xl">2. Send us the screenshot</p>
            {origin && (
              <div className="rounded-2xl bg-white p-3">
                <QRCodeSVG value={uploadUrl} size={large ? 240 : 160} marginSize={1} />
              </div>
            )}
            <p className="mt-4 text-base text-white/60 md:text-xl">Scan with your phone camera to upload it.</p>
            <div className="mt-6 w-full text-roast-950">
              <p className="mb-3 text-base text-white/60 md:text-xl">Or upload it on this screen:</p>
              <PaymentProofUpload
                order={placed}
                size={large ? 'lg' : 'md'}
                onUploaded={(o) => {
                  setPlaced(o);
                  setStep('done');
                }}
              />
            </div>
          </li>
        </ol>

        {orderType !== 'PICKUP' && (
          <button
            type="button"
            onClick={() => {
              setPay('counter');
              setStep('done');
            }}
            className="mt-10 rounded-2xl border border-white/30 px-8 py-4 text-lg font-semibold md:mt-14 md:px-12 md:py-6 md:text-2xl"
          >
            Pay at the counter instead
          </button>
        )}
      </main>
    );
  }

  if (step === 'done' && placed) {
    const sentProof = pay === 'scan' && placed.paymentProofUploaded;
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-roast-950 p-6 text-center text-white md:p-16">
        <CheckCircle2 className="h-16 w-16 text-ok-200 md:h-28 md:w-28" aria-hidden />
        <h1 className="mt-6 font-display text-4xl font-bold md:mt-8 md:text-6xl">Order placed!</h1>
        <p className="mt-8 text-xl text-white/70 md:mt-12 md:text-3xl">Your order number</p>
        <p className="font-display text-8xl font-bold leading-none md:text-[10rem] text-brand-400 num">{placed.number}</p>
        {sentProof ? (
          <>
            <p className="mt-8 text-2xl font-semibold md:mt-12 md:text-4xl">Thanks! We got your payment screenshot.</p>
            <p className="mt-4 text-lg text-white/60 md:text-2xl">
              We’ll start making it once we’ve checked your payment. Watch the board for your number.
            </p>
          </>
        ) : (
          <>
            <p className="mt-8 text-2xl font-semibold md:mt-12 md:text-4xl">
              Please pay <span className="text-brand-400 num">{formatPrice(placed.total)}</span> at the counter.
            </p>
            <p className="mt-4 text-lg text-white/60 md:text-2xl">We’ll start making it once it’s paid. Watch the board for your number.</p>
          </>
        )}
        <button type="button" onClick={reset} className="mt-10 rounded-2xl bg-white px-10 py-5 text-xl font-semibold text-roast-950 md:mt-16 md:px-14 md:py-7 md:text-3xl">
          Done
        </button>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen flex-col bg-cream">
      <header className="flex items-center justify-between gap-3 bg-roast-950 px-4 py-4 text-white md:px-10 md:py-6">
        <h1 className="min-w-0 truncate font-display text-xl font-bold md:text-3xl">{shopName}</h1>
        <span className="shrink-0 rounded-full bg-white/10 px-4 py-1.5 text-base md:px-5 md:py-2 md:text-xl">{KIOSK_TYPE_LABEL[orderType]}</span>
      </header>
      <CustomerOrdering
        key={session}
        source="KIOSK"
        orderType={orderType}
        size={large ? 'lg' : 'md'}
        onBack={reset}
        scanToPay={!!paymentQr}
        requireScan={orderType === 'PICKUP'}
        onPlaced={(o, choice) => {
          setPlaced(o);
          setPay(choice);
          setStep(choice === 'scan' ? 'pay' : 'done');
        }}
      />
    </main>
  );
}
