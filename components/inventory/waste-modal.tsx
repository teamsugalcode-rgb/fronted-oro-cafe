'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Modal } from '@/components/ui/modal';
import { apiError, stockApi } from '@/lib/resources';
import { formatCurrency } from '@/lib/utils';

const REASONS = ['Spilled', 'Remade drink', 'Expired', 'Damaged', 'Staff meal', 'Other'];

export function WasteModal({ open, onClose, stockItemId }: { open: boolean; onClose: () => void; stockItemId?: string }) {
  const qc = useQueryClient();
  const { data: items } = useQuery({ queryKey: ['stock-items'], queryFn: () => stockApi.list(), enabled: open });
  const [itemId, setItemId] = useState(stockItemId ?? '');
  const [qty, setQty] = useState('');
  const [reason, setReason] = useState('Spilled');
  const [other, setOther] = useState('');

  const item = items?.find((i) => i.id === (itemId || stockItemId));
  const value = item ? Number(qty || 0) * Number(item.avgCost) : 0;

  const save = useMutation({
    mutationFn: () =>
      stockApi.waste({
        stockItemId: item!.id,
        quantity: Number(qty),
        reason: reason === 'Other' ? other.trim() || 'Other' : reason,
      }),
    onSuccess: () => {
      toast.success('Waste logged');
      qc.invalidateQueries({ queryKey: ['stock-items'] });
      qc.invalidateQueries({ queryKey: ['inventory-summary'] });
      qc.invalidateQueries({ queryKey: ['stock-item'] });
      setQty('');
      onClose();
    },
    onError: (e) => toast.error(apiError(e, 'Could not log waste')),
  });

  return (
    <Modal open={open} onClose={onClose} title="Log waste" width="max-w-md">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <div>
          <label className="label" htmlFor="waste-item">Item</label>
          <select id="waste-item" className="input" value={itemId || stockItemId || ''} onChange={(e) => setItemId(e.target.value)} required>
            <option value="" disabled>Choose an item</option>
            {items?.map((i) => (
              <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="waste-qty">Quantity{item ? ` (${item.unit})` : ''}</label>
          <input id="waste-qty" className="input" type="number" inputMode="decimal" min={0.001} step="any" value={qty} onChange={(e) => setQty(e.target.value)} required />
        </div>
        <fieldset>
          <legend className="label">Reason</legend>
          <div className="flex flex-wrap gap-2">
            {REASONS.map((r) => (
              <button key={r} type="button" aria-pressed={reason === r} className={reason === r ? 'chip-on' : 'chip-off'} onClick={() => setReason(r)}>
                {r}
              </button>
            ))}
          </div>
          {reason === 'Other' && (
            <input className="input mt-2" aria-label="Other reason" value={other} onChange={(e) => setOther(e.target.value)} placeholder="What happened?" maxLength={120} />
          )}
        </fieldset>
        {item && Number(qty) > 0 && <p className="text-sm text-muted">Value lost: {formatCurrency(value)}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn-outline" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-accent" disabled={!item || !(Number(qty) > 0) || save.isPending}>
            {save.isPending ? 'Saving…' : 'Log waste'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
