'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Copy, ExternalLink } from 'lucide-react';
import toast from 'react-hot-toast';
import { QrCode } from '@/components/ui/qr-code';
import { apiError, settingsApi } from '@/lib/resources';

const KEYS = ['delivery_fee', 'delivery_min_order', 'delivery_area'] as const;

/**
 * Ordering from home at /online: pick up or delivery, paid first with the shop's GCash / Maya QR.
 * `values` are the saved settings; the switches save straight away, the delivery terms on Save.
 */
export function OnlineOrderingSettings({ values }: { values: Record<string, string> }) {
  const qc = useQueryClient();
  const [origin, setOrigin] = useState('');
  const [form, setForm] = useState<Record<string, string>>({});
  useEffect(() => setOrigin(window.location.origin), []);
  useEffect(() => setForm(Object.fromEntries(KEYS.map((k) => [k, values[k] ?? '']))), [values]);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['settings'] });
    qc.invalidateQueries({ queryKey: ['shop'] });
  };
  const toggle = useMutation({
    mutationFn: ({ key, on }: { key: string; on: boolean }) => settingsApi.upsert(key, on ? 'true' : 'false'),
    onSuccess: refresh,
    onError: (e) => toast.error(apiError(e)),
  });
  const save = useMutation({
    mutationFn: async () => {
      for (const k of KEYS) if ((form[k] ?? '') !== (values[k] ?? '')) await settingsApi.upsert(k, form[k].trim());
    },
    onSuccess: () => {
      toast.success('Delivery settings saved');
      refresh();
    },
    onError: (e) => toast.error(apiError(e)),
  });

  const online = values.online_ordering_enabled === 'true';
  const delivery = values.delivery_enabled !== 'false';
  const hasPaymentQr = !!values.payment_qr_url;
  const link = `${origin}/online`;
  const badMoney = (k: string) => form[k] !== '' && form[k] !== undefined && (isNaN(Number(form[k])) || Number(form[k]) < 0);

  const Switch = ({ id, on, label }: { id: string; on: boolean; label: string }) => (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={toggle.isPending}
      onClick={() => toggle.mutate({ key: id, on: !on })}
      className={`relative mt-1 h-7 w-12 shrink-0 rounded-full transition-colors ${on ? 'bg-ok-600' : 'bg-black/20'}`}
    >
      <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? 'left-6' : 'left-1'}`} />
    </button>
  );

  return (
    <section className="card space-y-4 p-5 print:hidden">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-semibold">Online ordering</h2>
          <p className="text-sm text-muted">
            Customers order from home for pick up or delivery and pay first with GCash or Maya. Orders reach the bar only after
            you confirm the payment at the POS. Unpaid orders are cancelled after 30 minutes.
          </p>
        </div>
        <Switch id="online_ordering_enabled" on={online} label="Online ordering" />
      </div>

      {!hasPaymentQr && (
        <p className="rounded-lg bg-warn-50 px-3 py-2 text-sm text-warn-700">
          Upload your GCash / Maya QR above first. Online ordering stays closed without it, because online orders are paid first.
        </p>
      )}

      {online && hasPaymentQr && origin && (
        <div className="flex flex-col items-center gap-4 rounded-lg border border-line p-3 sm:flex-row">
          <QrCode
            value={link}
            title="Order online"
            caption={['Scan to order', values.shop_name].filter(Boolean).join(' · ')}
            filename="online-ordering-qr.png"
          />
          <div className="min-w-0 max-w-full text-sm">
            <p className="font-medium">Share this link on Facebook, Instagram or your door sign</p>
            <p className="truncate font-mono text-xs text-muted">{link}</p>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                className="btn-outline btn-sm"
                onClick={() => navigator.clipboard?.writeText(link).then(() => toast.success('Link copied'))}
              >
                <Copy className="h-3.5 w-3.5" aria-hidden /> Copy
              </button>
              <a href="/online" target="_blank" rel="noreferrer" className="btn-outline btn-sm">
                Open <ExternalLink className="h-3.5 w-3.5" aria-hidden />
              </a>
            </div>
          </div>
        </div>
      )}

      <div className="flex items-start justify-between gap-4 border-t border-line pt-4">
        <div>
          <p className="font-medium">Delivery</p>
          <p className="text-sm text-muted">Your own rider delivers. Turn off to offer pick up only.</p>
        </div>
        <Switch id="delivery_enabled" on={delivery} label="Delivery" />
      </div>

      {delivery && (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (badMoney('delivery_fee') || badMoney('delivery_min_order')) return toast.error('Enter amounts in pesos, 0 or more');
            save.mutate();
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <label className="label">
              Delivery fee (₱)
              <input
                className="input mt-1"
                type="number"
                min={0}
                step="any"
                value={form.delivery_fee ?? ''}
                aria-invalid={badMoney('delivery_fee')}
                onChange={(e) => setForm({ ...form, delivery_fee: e.target.value })}
              />
            </label>
            <label className="label">
              Minimum order (₱)
              <input
                className="input mt-1"
                type="number"
                min={0}
                step="any"
                value={form.delivery_min_order ?? ''}
                aria-invalid={badMoney('delivery_min_order')}
                onChange={(e) => setForm({ ...form, delivery_min_order: e.target.value })}
              />
            </label>
          </div>
          <p className="-mt-1 text-xs text-muted">0 means free delivery / no minimum. The fee is not discounted.</p>
          <label className="label block">
            Delivery area
            <input
              className="input mt-1"
              maxLength={120}
              placeholder="e.g. Within 3 km of the shop"
              value={form.delivery_area ?? ''}
              onChange={(e) => setForm({ ...form, delivery_area: e.target.value })}
            />
          </label>
          <div className="flex justify-end">
            <button className="btn-primary" disabled={save.isPending}>
              {save.isPending ? 'Saving…' : 'Save delivery settings'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
