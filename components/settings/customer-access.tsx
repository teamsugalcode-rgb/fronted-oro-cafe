'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QRCodeSVG } from 'qrcode.react';
import { Copy, ExternalLink, Printer, RefreshCw, Tablet, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { Modal } from '@/components/ui/modal';
import { QrCode } from '@/components/ui/qr-code';
import { clearKioskKey, getKioskKey, PAIR_HASH, setKioskKey } from '@/lib/kiosk-key';
import { apiError, kioskDevicesApi, tablesApi } from '@/lib/resources';
import type { DiningTable } from '@/types';

/**
 * Printable table QR codes. Each code holds a random token, so only someone at the table can order
 * for it. "New code" retires a printed card (e.g. one photographed and shared online).
 */
export function TableQrCodes({ shopName }: { shopName?: string }) {
  const qc = useQueryClient();
  const [origin, setOrigin] = useState('');
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => setOrigin(window.location.origin), []);

  const { data: tables = [], isLoading } = useQuery({ queryKey: ['tables'], queryFn: tablesApi.list });
  const numbered = tables.filter((t) => /^\d+$/.test(t.label)).length;
  const shownCount = count ?? numbered;

  const onSaved = (list: DiningTable[]) => qc.setQueryData(['tables'], list);
  const setTables = useMutation({
    mutationFn: tablesApi.setCount,
    onSuccess: (list) => {
      onSaved(list);
      setCount(null);
      toast.success('Tables updated');
    },
    onError: (e) => toast.error(apiError(e)),
  });
  const rotate = useMutation({
    mutationFn: (id?: string) => tablesApi.rotate(id),
    onSuccess: (list, id) => {
      onSaved(list);
      toast.success(id ? 'New QR code made. Print it to replace the old card.' : 'All table QR codes replaced. Print the new cards.');
    },
    onError: (e) => toast.error(apiError(e)),
  });

  const applyCount = () => {
    if (shownCount < numbered && !confirm(`Remove tables ${shownCount + 1}–${numbered}? Their QR codes will stop working.`)) return;
    setTables.mutate(shownCount);
  };

  return (
    <section className="card p-5 print-area print-sheet">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3 print:hidden">
        <div>
          <h2 className="font-semibold">Table QR codes</h2>
          <p className="text-sm text-muted">Print and place one on each table. Only these codes can order for a table.</p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-xs font-semibold text-muted">
            Tables
            <input
              type="number"
              min={0}
              max={200}
              className="input mt-1 w-24"
              value={shownCount}
              onChange={(e) => setCount(Math.min(200, Math.max(0, Number(e.target.value) || 0)))}
            />
          </label>
          {shownCount !== numbered && (
            <button type="button" className="btn-primary" disabled={setTables.isPending} onClick={applyCount}>
              {setTables.isPending ? 'Saving…' : 'Update'}
            </button>
          )}
          <button type="button" className="btn-outline" onClick={() => window.print()} disabled={!tables.length}>
            <Printer className="h-4 w-4" aria-hidden /> Print
          </button>
        </div>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted">Loading tables…</p>
      ) : !tables.length ? (
        <p className="text-sm text-muted print:hidden">No tables yet. Set the number of tables above.</p>
      ) : (
        origin && (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-4 print:grid-cols-3 print:gap-4">
            {tables.map((t) => (
              <div key={t.id} className="flex flex-col items-center rounded-lg border border-line p-3 text-center break-inside-avoid">
                <QrCode
                  value={`${origin}/order/${t.token}`}
                  title={`Table ${t.label}`}
                  caption={['Scan to order', shopName].filter(Boolean).join(' · ')}
                  filename={`table-${t.label.replace(/[^\w-]+/g, '-')}-qr.png`}
                />
                <p className="mt-2 font-display text-lg font-bold">Table {t.label}</p>
                <p className="text-xs text-muted">Scan to order · {shopName}</p>
                <button
                  type="button"
                  className="mt-2 inline-flex items-center gap-1 text-xs text-muted hover:text-ink hover:underline print:hidden"
                  disabled={rotate.isPending}
                  onClick={() => confirm(`Make a new QR code for table ${t.label}? The printed card stops working.`) && rotate.mutate(t.id)}
                >
                  <RefreshCw className="h-3 w-3" aria-hidden /> New code
                </button>
              </div>
            ))}
          </div>
        )
      )}

      {tables.length > 0 && (
        <div className="mt-4 border-t border-line pt-4 print:hidden">
          <button
            type="button"
            className="text-sm text-danger-600 hover:underline"
            disabled={rotate.isPending}
            onClick={() => confirm('Replace every table QR code? All printed cards stop working until you reprint them.') && rotate.mutate(undefined)}
          >
            Replace all table QR codes
          </button>
        </div>
      )}
    </section>
  );
}

const ago = (iso: string | null) => {
  if (!iso) return 'Never used';
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (min < 2) return 'Active now';
  if (min < 60) return `Last used ${min} min ago`;
  if (min < 48 * 60) return `Last used ${Math.round(min / 60)} h ago`;
  return `Last used ${new Date(iso).toLocaleDateString()}`;
};

/** Tablets allowed to take kiosk orders. Pair one on the tablet itself, or with a pairing link/QR. */
export function KioskDevices() {
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [origin, setOrigin] = useState('');
  const [created, setCreated] = useState<{ name: string; key: string } | null>(null);
  const [thisDevicePaired, setThisDevicePaired] = useState(false);
  useEffect(() => {
    setOrigin(window.location.origin);
    setThisDevicePaired(!!getKioskKey());
  }, []);

  const { data: devices = [], isLoading } = useQuery({ queryKey: ['kiosk-devices'], queryFn: kioskDevicesApi.list });
  const create = useMutation({
    mutationFn: kioskDevicesApi.create,
    onSuccess: ({ device, key }) => {
      qc.invalidateQueries({ queryKey: ['kiosk-devices'] });
      setName('');
      setCreated({ name: device.name, key });
    },
    onError: (e) => toast.error(apiError(e)),
  });
  const remove = useMutation({
    mutationFn: kioskDevicesApi.remove,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['kiosk-devices'] });
      toast.success('Kiosk removed. It can no longer take orders.');
    },
    onError: (e) => toast.error(apiError(e)),
  });

  const pairLink = created ? `${origin}/kiosk${PAIR_HASH}${encodeURIComponent(created.key)}` : '';

  return (
    <section className="card space-y-4 p-5 print:hidden">
      <div>
        <h2 className="font-semibold">Kiosk devices</h2>
        <p className="text-sm text-muted">Only tablets paired here can place kiosk orders. Remove a kiosk to lock it out.</p>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted">Loading…</p>
      ) : devices.length ? (
        <ul className="divide-y divide-line rounded-lg border border-line">
          {devices.map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-3 px-3 py-2">
              <div className="min-w-0">
                <p className="truncate font-medium">
                  <Tablet className="mr-1.5 inline h-4 w-4 text-muted" aria-hidden />
                  {d.name}
                </p>
                <p className="text-xs text-muted">
                  {ago(d.lastSeenAt)} · key {d.keyPrefix}…
                </p>
              </div>
              <button
                type="button"
                className="btn-outline btn-sm text-danger-600"
                disabled={remove.isPending}
                onClick={() => confirm(`Remove ${d.name}? It will stop taking orders straight away.`) && remove.mutate(d.id)}
                aria-label={`Remove ${d.name}`}
              >
                <Trash2 className="h-4 w-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-lg bg-warn-50 px-3 py-2 text-sm text-warn-700">No kiosk is paired yet, so the kiosk can’t take orders.</p>
      )}

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) create.mutate(name.trim());
        }}
      >
        <input className="input" placeholder="Kiosk name, e.g. Front kiosk" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn-primary shrink-0" disabled={create.isPending || !name.trim()}>
          {create.isPending ? 'Adding…' : 'Add kiosk'}
        </button>
      </form>

      {thisDevicePaired && (
        <p className="text-xs text-muted">
          This browser is paired as a kiosk.{' '}
          <button
            type="button"
            className="text-danger-600 hover:underline"
            onClick={() => {
              clearKioskKey();
              setThisDevicePaired(false);
              toast.success('This browser is no longer a kiosk');
            }}
          >
            Unpair this browser
          </button>
        </p>
      )}

      <Modal open={!!created} onClose={() => setCreated(null)} title={`Pair ${created?.name ?? 'kiosk'}`}>
        {created && (
          <div className="space-y-4 text-sm">
            <p>
              Open this link on the kiosk tablet, or scan the QR code with it. The link is shown <strong>only once</strong>; if
              you lose it, remove this kiosk and add it again.
            </p>
            <div className="flex justify-center">
              <div className="rounded-xl border border-line bg-white p-3">
                <QRCodeSVG value={pairLink} size={200} marginSize={1} />
              </div>
            </div>
            <div className="flex gap-2">
              <input className="input font-mono text-xs" readOnly value={pairLink} onFocus={(e) => e.currentTarget.select()} aria-label="Pairing link" />
              <button
                type="button"
                className="btn-outline shrink-0"
                onClick={() => navigator.clipboard?.writeText(pairLink).then(() => toast.success('Link copied'))}
              >
                <Copy className="h-4 w-4" aria-hidden /> Copy
              </button>
            </div>
            <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
              <button
                type="button"
                className="btn-accent"
                onClick={() => {
                  setKioskKey(created.key);
                  setThisDevicePaired(true);
                  setCreated(null);
                  window.open('/kiosk', '_blank');
                }}
              >
                Use on this device <ExternalLink className="h-4 w-4" aria-hidden />
              </button>
              <button type="button" className="btn-outline" onClick={() => setCreated(null)}>
                Done
              </button>
            </div>
          </div>
        )}
      </Modal>
    </section>
  );
}
