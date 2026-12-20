'use client';

import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { CheckCircle2, Download, ImageUp, Loader2, Maximize2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { apiError, publicApi } from '@/lib/resources';
import { cn } from '@/lib/utils';
import type { PublicOrder } from '@/types';

const MB = 1024 * 1024;
const MAX_UPLOAD_MB = 50; // the server refuses anything bigger

/** Saves the QR image to the device; falls back to opening it in a new tab if it can't be fetched. */
export async function downloadQr(url: string) {
  const ext = url.split('?')[0].match(/\.(png|jpe?g|webp|gif|avif|svg)$/i)?.[1] ?? 'png';
  const filename = `payment-qr.${ext}`;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(String(res.status));
    const blobUrl = URL.createObjectURL(await res.blob());
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
  } catch {
    window.open(url, '_blank', 'noopener');
  }
}

/** The shop's GCash / Maya QR that the customer scans with their e-wallet app. */
export function PaymentQr({ url, size }: { url: string; size: 'md' | 'lg' }) {
  const lg = size === 'lg';
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const btn = cn('btn-outline flex-1', lg ? 'min-h-[64px] rounded-2xl text-xl' : 'btn-sm');
  const icon = lg ? 'h-6 w-6' : 'h-4 w-4';

  return (
    <div className="flex flex-col items-center gap-3">
      <button type="button" onClick={() => setOpen(true)} aria-label="View payment QR full size" className="rounded-2xl">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt="Shop payment QR code"
          className={cn('mx-auto rounded-2xl bg-white object-contain p-2', lg ? 'h-96 w-96' : 'h-64 w-64')}
        />
      </button>
      <div className={cn('flex w-full gap-2', lg ? 'max-w-[24rem]' : 'max-w-[16rem]')}>
        <button type="button" className={btn} onClick={() => setOpen(true)}>
          <Maximize2 className={icon} aria-hidden /> View full size
        </button>
        <button
          type="button"
          className={btn}
          disabled={saving}
          onClick={async () => {
            setSaving(true);
            await downloadQr(url);
            setSaving(false);
          }}
        >
          {saving ? <Loader2 className={cn('animate-spin', icon)} aria-hidden /> : <Download className={icon} aria-hidden />}
          Download QR
        </button>
      </div>

      {open && <PaymentQrLightbox url={url} large={lg} onClose={() => setOpen(false)} />}
    </div>
  );
}

/** The payment QR full screen. Closes on Escape, a tap outside the image or the Close button. */
export function PaymentQrLightbox({ url, large, onClose }: { url: string; large?: boolean; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Payment QR code"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-black/85 p-4"
      onClick={onClose}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={url}
        alt="Shop payment QR code, full size"
        className="max-h-[85vh] max-w-full rounded-2xl bg-white object-contain p-3"
        onClick={(e) => e.stopPropagation()}
      />
      <button type="button" onClick={onClose} className={cn('btn-outline', large && 'min-h-[64px] rounded-2xl px-10 text-xl')}>
        <X className={large ? 'h-6 w-6' : 'h-4 w-4'} aria-hidden /> Close
      </button>
    </div>
  );
}

/**
 * Picks the customer's payment screenshot and uploads it to the order.
 * The server converts it to a resized WebP.
 */
export function PaymentProofUpload({
  order,
  size,
  onUploaded,
}: {
  order: Pick<PublicOrder, 'id' | 'paymentProofUploaded'>;
  size: 'md' | 'lg';
  onUploaded: (order: PublicOrder) => void;
}) {
  const lg = size === 'lg';
  const input = useRef<HTMLInputElement>(null);

  const upload = useMutation({
    mutationFn: (file: File) => publicApi.uploadPaymentProof(order.id, file),
    onSuccess: (o) => {
      toast.success('Screenshot sent');
      onUploaded(o);
    },
    onError: (e) => toast.error(apiError(e, 'Could not send the screenshot. Please show it at the counter.')),
  });

  const pick = (file: File | undefined) => {
    if (input.current) input.current.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast.error('Choose an image (your payment screenshot)');
    if (file.size > MAX_UPLOAD_MB * MB) return toast.error(`That image is over ${MAX_UPLOAD_MB} MB. Choose a smaller one.`);
    upload.mutate(file);
  };

  return (
    <div className="flex flex-col items-center gap-3">
      {order.paymentProofUploaded && !upload.isPending && (
        <p className={cn('flex items-center gap-2 font-semibold text-ok-600', lg ? 'text-2xl' : 'text-base')}>
          <CheckCircle2 className={lg ? 'h-8 w-8' : 'h-5 w-5'} aria-hidden /> Screenshot received
        </p>
      )}
      <button
        type="button"
        disabled={upload.isPending}
        onClick={() => input.current?.click()}
        className={cn(
          order.paymentProofUploaded ? 'btn-outline' : 'btn-accent',
          'w-full',
          lg ? 'min-h-[88px] rounded-2xl text-2xl' : 'min-h-[52px] text-base',
        )}
      >
        {upload.isPending ? (
          <>
            <Loader2 className={cn('animate-spin', lg ? 'h-8 w-8' : 'h-5 w-5')} aria-hidden /> Sending…
          </>
        ) : (
          <>
            <ImageUp className={lg ? 'h-8 w-8' : 'h-5 w-5'} aria-hidden />
            {order.paymentProofUploaded ? 'Send a different screenshot' : 'Upload payment screenshot'}
          </>
        )}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
        className="hidden"
        onChange={(e) => pick(e.target.files?.[0])}
      />
    </div>
  );
}
