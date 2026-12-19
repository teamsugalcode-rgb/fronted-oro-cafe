'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Modal } from '@/components/ui/modal';
import { apiError, stockApi, StockItemInput } from '@/lib/resources';
import { CATEGORY_LABEL, formatCurrency, formatNumber } from '@/lib/utils';
import { STOCK_CATEGORIES, StockCategory, StockItem } from '@/types';

function useInvalidateStock() {
  const qc = useQueryClient();
  return () => {
    ['stock-items', 'inventory-summary', 'stock-item', 'stock-movements', 'menu-items', 'menu-item'].forEach((k) =>
      qc.invalidateQueries({ queryKey: [k] }),
    );
  };
}

export function ReceiveModal({ open, onClose, stockItemId }: { open: boolean; onClose: () => void; stockItemId?: string }) {
  const invalidate = useInvalidateStock();
  const { data: items } = useQuery({ queryKey: ['stock-items'], queryFn: () => stockApi.list(), enabled: open });
  const [itemId, setItemId] = useState('');
  const [qty, setQty] = useState('');
  const [cost, setCost] = useState('');
  const [supplier, setSupplier] = useState('');
  const [expiresAt, setExpiresAt] = useState('');

  const item = items?.find((i) => i.id === (itemId || stockItemId));
  const perUnit = Number(qty) > 0 ? Number(cost || 0) / Number(qty) : 0;

  const save = useMutation({
    mutationFn: () =>
      stockApi.receive({
        stockItemId: item!.id,
        quantity: Number(qty),
        totalCost: Number(cost || 0),
        supplier: supplier.trim() || undefined,
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : undefined,
      }),
    onSuccess: () => {
      toast.success(`Received ${formatNumber(qty)} ${item?.unit} of ${item?.name}`);
      invalidate();
      setQty('');
      setCost('');
      setExpiresAt('');
      onClose();
    },
    onError: (e) => toast.error(apiError(e, 'Could not receive stock')),
  });

  return (
    <Modal open={open} onClose={onClose} title="Receive stock" width="max-w-md">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <div>
          <label className="label" htmlFor="rcv-item">Item</label>
          <select id="rcv-item" className="input" value={itemId || stockItemId || ''} onChange={(e) => setItemId(e.target.value)} required>
            <option value="" disabled>Choose an item</option>
            {items?.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>)}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="rcv-qty">Quantity{item ? ` (${item.unit})` : ''}</label>
            <input id="rcv-qty" className="input" type="number" inputMode="decimal" min={0.001} step="any" value={qty} onChange={(e) => setQty(e.target.value)} required />
            {item?.unit === 'g' && <p className="mt-1 text-xs text-muted">1 kg bag = 1000 g</p>}
            {item?.unit === 'ml' && <p className="mt-1 text-xs text-muted">1 L carton = 1000 ml</p>}
          </div>
          <div>
            <label className="label" htmlFor="rcv-cost">Total cost (₱)</label>
            <input id="rcv-cost" className="input" type="number" inputMode="decimal" min={0} step="any" value={cost} onChange={(e) => setCost(e.target.value)} required />
          </div>
        </div>
        {perUnit > 0 && item && (
          <p className="text-sm text-muted">
            {formatCurrency(perUnit)} per {item.unit}
            {Number(item.avgCost) > 0 && <> · current average {formatCurrency(item.avgCost)}</>}
          </p>
        )}
        <div>
          <label className="label" htmlFor="rcv-supplier">Supplier</label>
          <input id="rcv-supplier" className="input" value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder="Optional" maxLength={80} />
        </div>
        {item?.category === 'PASTRIES' && (
          <div>
            <label className="label" htmlFor="rcv-exp">Best before</label>
            <input id="rcv-exp" className="input" type="datetime-local" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
          </div>
        )}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn-outline" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-accent" disabled={!item || !(Number(qty) > 0) || save.isPending}>
            {save.isPending ? 'Saving…' : 'Receive'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function AdjustModal({ open, onClose, item }: { open: boolean; onClose: () => void; item: StockItem }) {
  const invalidate = useInvalidateStock();
  const [direction, setDirection] = useState<'in' | 'out'>('in');
  const [qty, setQty] = useState('');
  const [remarks, setRemarks] = useState('');

  const save = useMutation({
    mutationFn: () => stockApi.adjust({ stockItemId: item.id, quantity: (direction === 'in' ? 1 : -1) * Number(qty), remarks }),
    onSuccess: () => {
      toast.success('Stock adjusted');
      invalidate();
      setQty('');
      setRemarks('');
      onClose();
    },
    onError: (e) => toast.error(apiError(e, 'Could not adjust stock')),
  });

  return (
    <Modal open={open} onClose={onClose} title={`Adjust ${item.name}`} width="max-w-md">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <div role="group" aria-label="Direction" className="grid grid-cols-2 gap-2">
          <button type="button" aria-pressed={direction === 'in'} className={direction === 'in' ? 'chip-on' : 'chip-off'} onClick={() => setDirection('in')}>Add</button>
          <button type="button" aria-pressed={direction === 'out'} className={direction === 'out' ? 'chip-on' : 'chip-off'} onClick={() => setDirection('out')}>Remove</button>
        </div>
        <div>
          <label className="label" htmlFor="adj-qty">Quantity ({item.unit})</label>
          <input id="adj-qty" className="input" type="number" inputMode="decimal" min={0.001} step="any" value={qty} onChange={(e) => setQty(e.target.value)} required />
        </div>
        <div>
          <label className="label" htmlFor="adj-remarks">Reason</label>
          <input id="adj-remarks" className="input" value={remarks} onChange={(e) => setRemarks(e.target.value)} required minLength={1} maxLength={160} placeholder="e.g. Transferred from branch" />
        </div>
        <p className="text-xs text-muted">For spoilage use Log waste; for shelf counts use Stock count.</p>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-outline" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-accent" disabled={!(Number(qty) > 0) || !remarks.trim() || save.isPending}>Save</button>
        </div>
      </form>
    </Modal>
  );
}

export function StockItemFormModal({ open, onClose, item }: { open: boolean; onClose: () => void; item?: StockItem }) {
  const invalidate = useInvalidateStock();
  const [form, setForm] = useState({
    name: item?.name ?? '',
    category: (item?.category ?? 'COFFEE') as StockCategory,
    unit: item?.unit ?? 'g',
    reorderLevel: item ? String(Number(item.reorderLevel)) : '',
    avgCost: item ? String(Number(item.avgCost)) : '',
    openingQty: '',
    countDaily: item?.countDaily ?? false,
  });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? (e.target as HTMLInputElement).checked : e.target.value }));

  const save = useMutation({
    mutationFn: () => {
      const data: StockItemInput = {
        name: form.name.trim(),
        category: form.category,
        unit: form.unit.trim(),
        reorderLevel: Number(form.reorderLevel || 0),
        avgCost: Number(form.avgCost || 0),
        countDaily: form.countDaily,
      };
      return item ? stockApi.update(item.id, data) : stockApi.create({ ...data, openingQty: Number(form.openingQty || 0) || undefined });
    },
    onSuccess: () => {
      toast.success(item ? 'Item updated' : 'Item added');
      invalidate();
      onClose();
    },
    onError: (e) => toast.error(apiError(e, 'Could not save item')),
  });

  return (
    <Modal open={open} onClose={onClose} title={item ? `Edit ${item.name}` : 'New stock item'} width="max-w-lg">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <div>
          <label className="label" htmlFor="si-name">Name</label>
          <input id="si-name" className="input" value={form.name} onChange={set('name')} required maxLength={80} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="si-cat">Category</label>
            <select id="si-cat" className="input" value={form.category} onChange={set('category')}>
              {STOCK_CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="si-unit">Usage unit</label>
            <input id="si-unit" className="input" list="units" value={form.unit} onChange={set('unit')} required maxLength={12} />
            <datalist id="units"><option value="g" /><option value="ml" /><option value="pc" /></datalist>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="si-reorder">Reorder at ({form.unit || 'unit'})</label>
            <input id="si-reorder" className="input" type="number" min={0} step="any" value={form.reorderLevel} onChange={set('reorderLevel')} />
          </div>
          <div>
            <label className="label" htmlFor="si-cost">Cost per {form.unit || 'unit'} (₱)</label>
            <input id="si-cost" className="input" type="number" min={0} step="any" value={form.avgCost} onChange={set('avgCost')} />
            <p className="mt-1 text-xs text-muted">Updated automatically when you receive stock.</p>
          </div>
        </div>
        {!item && (
          <div>
            <label className="label" htmlFor="si-open">Quantity on hand now ({form.unit || 'unit'})</label>
            <input id="si-open" className="input" type="number" min={0} step="any" value={form.openingQty} onChange={set('openingQty')} />
          </div>
        )}
        <label className="flex min-h-[44px] items-center gap-3 text-sm">
          <input type="checkbox" className="h-5 w-5" checked={form.countDaily} onChange={set('countDaily')} />
          Include in the daily closing count
        </label>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-outline" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-accent" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </Modal>
  );
}
