'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, ExternalLink, Loader2, Maximize2, QrCode, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell, LoadingPanel } from '@/components/ui/loading-panel';
import { PageHeader } from '@/components/ui/page-header';
import { KioskDevices, TableQrCodes } from '@/components/settings/customer-access';
import { OnlineOrderingSettings } from '@/components/settings/online-ordering';
import { downloadQr, PaymentQrLightbox } from '@/components/ordering/scan-to-pay';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { apiError, settingsApi } from '@/lib/resources';

type Field = { key: string; label: string; hint?: string; multiline?: boolean; type?: 'text' | 'number' };

const SHOP_FIELDS: Field[] = [
  { key: 'shop_name', label: 'Shop name', hint: 'Shown on every screen and receipt.' },
  { key: 'shop_tagline', label: 'Tagline', hint: 'Shown on the customer display and kiosk.' },
  { key: 'shop_address', label: 'Address', multiline: true },
  { key: 'shop_tin', label: 'TIN', hint: 'Printed on receipts, e.g. 000-000-000-000.' },
  { key: 'receipt_footer', label: 'Receipt footer', multiline: true },
];

const TOGGLES: Array<{ key: string; label: string; hint: string }> = [
  { key: 'kiosk_enabled', label: 'Self-order kiosk', hint: 'Customers order at /kiosk and pay at the counter. Only tablets paired under Kiosk devices can take orders.' },
  { key: 'qr_ordering_enabled', label: 'Table QR ordering', hint: 'Guests scan the table QR, order from their phone and pay at the counter.' },
];

export default function SettingsPage() {
  const { ready } = useRequireAuth('settings.manage');
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['settings'], queryFn: settingsApi.list, enabled: ready });
  const saved = useMemo(() => Object.fromEntries((data ?? []).map((s) => [s.key, s.value])), [data]);
  const [form, setForm] = useState<Record<string, string>>({});

  useEffect(() => {
    if (data) setForm(Object.fromEntries(data.map((s) => [s.key, s.value])));
  }, [data]);

  const save = useMutation({
    mutationFn: async (keys: string[]) => {
      const original = Object.fromEntries((data ?? []).map((s) => [s.key, s.value]));
      for (const k of keys) if ((form[k] ?? '') !== (original[k] ?? '')) await settingsApi.upsert(k, form[k] ?? '');
    },
    onSuccess: () => {
      toast.success('Settings saved');
      qc.invalidateQueries({ queryKey: ['settings'] });
      qc.invalidateQueries({ queryKey: ['shop'] });
    },
    onError: (e) => toast.error(apiError(e)),
  });

  const toggle = useMutation({
    mutationFn: ({ key, on }: { key: string; on: boolean }) => settingsApi.upsert(key, on ? 'true' : 'false'),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['settings'] }),
    onError: (e) => toast.error(apiError(e)),
  });

  if (!ready) return <AuthLoadingShell />;

  return (
    <AppShell>
      <PageHeader title="Settings" description="Shop details, receipts and customer ordering." />
      {isLoading ? (
        <LoadingPanel />
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <form
            className="card space-y-4 p-5 print:hidden"
            onSubmit={(e) => {
              e.preventDefault();
              if (!form.shop_name?.trim()) return toast.error('Shop name is required');
              save.mutate(SHOP_FIELDS.map((f) => f.key));
            }}
          >
            <h2 className="font-semibold">Shop & receipt</h2>
            {SHOP_FIELDS.map((f) => (
              <div key={f.key}>
                <label className="label" htmlFor={f.key}>
                  {f.label}
                </label>
                {f.multiline ? (
                  <textarea
                    id={f.key}
                    rows={2}
                    className="input"
                    value={form[f.key] ?? ''}
                    onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                  />
                ) : (
                  <input
                    id={f.key}
                    type={f.type ?? 'text'}
                    step="any"
                    className="input"
                    value={form[f.key] ?? ''}
                    onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                  />
                )}
                {f.hint && <p className="mt-1 text-xs text-muted">{f.hint}</p>}
              </div>
            ))}
            <div className="flex justify-end">
              <button className="btn-primary" disabled={save.isPending}>
                {save.isPending ? 'Saving…' : 'Save changes'}
              </button>
            </div>
          </form>

          <div className="space-y-6">
            <section className="card space-y-4 p-5 print:hidden">
              <h2 className="font-semibold">Customer ordering</h2>
              {TOGGLES.map((t) => {
                const on = form[t.key] !== 'false';
                return (
                  <div key={t.key} className="flex items-start justify-between gap-4">
                    <div>
                      <p className="font-medium" id={`${t.key}-label`}>
                        {t.label}
                      </p>
                      <p className="text-sm text-muted">{t.hint}</p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={on}
                      aria-labelledby={`${t.key}-label`}
                      disabled={toggle.isPending}
                      onClick={() => {
                        setForm({ ...form, [t.key]: on ? 'false' : 'true' });
                        toggle.mutate({ key: t.key, on: !on });
                      }}
                      className={`relative mt-1 h-7 w-12 shrink-0 rounded-full transition-colors ${on ? 'bg-ok-600' : 'bg-black/20'}`}
                    >
                      <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? 'left-6' : 'left-1'}`} />
                    </button>
                  </div>
                );
              })}
              <PaymentQrSetting
                url={form.payment_qr_url ?? ''}
                onChange={(url) => {
                  setForm((f) => ({ ...f, payment_qr_url: url }));
                  qc.invalidateQueries({ queryKey: ['settings'] });
                  qc.invalidateQueries({ queryKey: ['shop'] });
                }}
              />
              <div className="flex flex-wrap gap-2 border-t border-line pt-4 text-sm">
                {[
                  ['/kiosk', 'Kiosk'],
                  ['/display', 'Customer display'],
                  ['/board', 'Order status board'],
                ].map(([href, label]) => (
                  <a key={href} href={href} target="_blank" rel="noreferrer" className="btn-outline btn-sm">
                    {label} <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                  </a>
                ))}
              </div>
            </section>

            <OnlineOrderingSettings values={saved} />

            <KioskDevices />

            <TableQrCodes shopName={form.shop_name} />
          </div>
        </div>
      )}
    </AppShell>
  );
}

const MB = 1024 * 1024;

/** The shop's GCash / Maya QR. When set, kiosk customers can choose "Scan to pay". */
function PaymentQrSetting({ url, onChange }: { url: string; onChange: (url: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [viewing, setViewing] = useState(false);
  const [saving, setSaving] = useState(false);

  const upload = useMutation({
    mutationFn: (file: File) => settingsApi.uploadPaymentQr(file),
    onSuccess: (r) => {
      onChange(r.url);
      toast.success('Payment QR saved');
    },
    onError: (e) => toast.error(apiError(e, 'Could not upload the QR')),
  });
  const remove = useMutation({
    mutationFn: () => settingsApi.removePaymentQr(),
    onSuccess: () => {
      onChange('');
      toast.success('Scan to pay turned off');
    },
    onError: (e) => toast.error(apiError(e)),
  });
  const busy = upload.isPending || remove.isPending;

  const pick = (file: File | undefined) => {
    if (input.current) input.current.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast.error('Choose an image file');
    if (file.size > 50 * MB) return toast.error('That image is over 50 MB. Choose a smaller one.');
    upload.mutate(file);
  };

  return (
    <div className="flex items-start gap-4 border-t border-line pt-4">
      <button
        type="button"
        onClick={() => (url ? setViewing(true) : input.current?.click())}
        disabled={busy}
        aria-label={url ? 'View payment QR full size' : 'Add payment QR'}
        className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-line bg-cream text-muted hover:border-brand-500 hover:text-brand-600"
      >
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="" className="h-full w-full object-contain" />
        ) : (
          <QrCode size={28} aria-hidden />
        )}
        {busy && (
          <span className="absolute inset-0 flex items-center justify-center bg-white/70">
            <Loader2 className="animate-spin text-brand-600" size={22} aria-hidden />
          </span>
        )}
      </button>
      <div className="min-w-0">
        <p className="font-medium">Scan to pay (kiosk & table QR)</p>
        <p className="text-sm text-muted">
          Upload your GCash or Maya QR. Kiosk and table customers can then pay by scanning it and send a screenshot, shown to
          the cashier on the payment screen. Screenshots are deleted once the order is served and paid.
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" className="btn-outline btn-sm" disabled={busy} onClick={() => input.current?.click()}>
            {upload.isPending ? 'Uploading…' : url ? 'Replace QR' : 'Upload QR'}
          </button>
          {url && (
            <>
              <button type="button" className="btn-outline btn-sm" onClick={() => setViewing(true)}>
                <Maximize2 size={14} aria-hidden /> View full size
              </button>
              <button
                type="button"
                className="btn-outline btn-sm"
                disabled={saving}
                onClick={async () => {
                  setSaving(true);
                  await downloadQr(url);
                  setSaving(false);
                }}
              >
                {saving ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <Download size={14} aria-hidden />} Download
              </button>
              <button type="button" className="btn-outline btn-sm text-danger-600" disabled={busy} onClick={() => remove.mutate()}>
                <Trash2 size={14} aria-hidden /> Remove
              </button>
            </>
          )}
        </div>
      </div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
      {viewing && url && <PaymentQrLightbox url={url} onClose={() => setViewing(false)} />}
    </div>
  );
}
