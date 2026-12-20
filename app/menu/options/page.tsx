'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Settings2, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell, LoadingPanel } from '@/components/ui/loading-panel';
import { PageHeader } from '@/components/ui/page-header';
import { Modal } from '@/components/ui/modal';
import { Pagination } from '@/components/ui/pagination';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { useClientPagination } from '@/hooks/use-pagination';
import { apiError, ModifierRuleInput, modifiersApi, stockApi } from '@/lib/resources';
import { describeRule } from '@/lib/menu';
import { formatDelta } from '@/lib/utils';
import type { Modifier, ModifierGroup } from '@/types';

export default function MenuOptionsPage() {
  const { ready } = useRequireAuth('menu.manage');
  const qc = useQueryClient();
  const [newGroupOpen, setNewGroupOpen] = useState(false);
  const [rulesFor, setRulesFor] = useState<Modifier | null>(null);

  const { data: groups, isLoading, refetch } = useQuery({ queryKey: ['modifier-groups'], queryFn: modifiersApi.groups, enabled: ready });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['modifier-groups'] });
    qc.invalidateQueries({ queryKey: ['menu-items'] });
    qc.invalidateQueries({ queryKey: ['menu-item'] });
  };

  if (!ready) return <AuthLoadingShell />;

  return (
    <AppShell>
      <PageHeader
        title="Menu options"
        description="Sizes, milks, add-ons and how each one changes price and stock usage."
        onRefresh={() => refetch()}
        action={<button className="btn-accent" onClick={() => setNewGroupOpen(true)}><Plus size={16} /> New option group</button>}
      />
      {isLoading ? (
        <LoadingPanel />
      ) : (
        <div className="space-y-6">
          {groups?.map((g) => <GroupCard key={g.id} group={g} onChanged={refresh} onEditRules={setRulesFor} />)}
        </div>
      )}
      <NewGroupModal open={newGroupOpen} onClose={() => setNewGroupOpen(false)} onCreated={refresh} />
      {rulesFor && <RulesModal modifier={rulesFor} onClose={() => setRulesFor(null)} onSaved={refresh} />}
    </AppShell>
  );
}

function GroupCard({ group, onChanged, onEditRules }: { group: ModifierGroup; onChanged: () => void; onEditRules: (m: Modifier) => void }) {
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const pager = useClientPagination(group.modifiers, 10);

  const updateGroup = useMutation({
    mutationFn: (data: Parameters<typeof modifiersApi.updateGroup>[1]) => modifiersApi.updateGroup(group.id, data),
    onSuccess: onChanged,
    onError: (e) => toast.error(apiError(e)),
  });
  const removeGroup = useMutation({
    mutationFn: () => modifiersApi.removeGroup(group.id),
    onSuccess: onChanged,
    onError: (e) => toast.error(apiError(e)),
  });
  const addOption = useMutation({
    mutationFn: () => modifiersApi.create({ groupId: group.id, name: name.trim(), priceDelta: Number(price || 0) }),
    onSuccess: () => {
      setName('');
      setPrice('');
      onChanged();
    },
    onError: (e) => toast.error(apiError(e)),
  });
  const updateOption = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Parameters<typeof modifiersApi.update>[1] }) => modifiersApi.update(id, data),
    onSuccess: onChanged,
    onError: (e) => toast.error(apiError(e)),
  });
  const removeOption = useMutation({
    mutationFn: (id: string) => modifiersApi.remove(id),
    onSuccess: onChanged,
    onError: (e) => toast.error(apiError(e)),
  });

  return (
    <section className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-4">
        <h2 className="font-display text-lg font-bold">{group.name}</h2>
        <span className="text-sm text-muted">Used by {group._count?.menuItems ?? 0} items</span>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <select
            className="input w-auto"
            aria-label={`${group.name} selection`}
            value={group.selection}
            onChange={(e) => updateGroup.mutate({ selection: e.target.value as 'SINGLE' | 'MULTIPLE' })}
          >
            <option value="SINGLE">Pick one</option>
            <option value="MULTIPLE">Pick any</option>
          </select>
          <label className="flex min-h-[44px] items-center gap-2 text-sm">
            <input type="checkbox" className="h-5 w-5" checked={group.required} onChange={(e) => updateGroup.mutate({ required: e.target.checked })} />
            Required
          </label>
          <button
            type="button"
            aria-label={`Delete ${group.name}`}
            className="flex h-11 w-11 items-center justify-center rounded-lg text-muted hover:bg-danger-50 hover:text-danger-600"
            onClick={() => confirm(`Delete the ${group.name} group and its options? Past orders keep their details.`) && removeGroup.mutate()}
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="table-shell">
          <thead>
            <tr><th className="min-w-[160px]">Option</th><th className="w-32 min-w-[110px]">Price</th><th>Default</th><th>Stock effect</th><th className="w-28"><span className="sr-only">Actions</span></th></tr>
          </thead>
          <tbody>
            {pager.pageItems.map((m) => (
              <tr key={m.id} className={m.isActive ? '' : 'opacity-50'}>
                <td>
                  <input
                    className="input"
                    defaultValue={m.name}
                    aria-label={`Option name ${m.name}`}
                    onBlur={(e) => e.target.value.trim() && e.target.value !== m.name && updateOption.mutate({ id: m.id, data: { name: e.target.value.trim() } })}
                  />
                </td>
                <td>
                  <input
                    className="input num text-right"
                    type="number"
                    step="any"
                    defaultValue={Number(m.priceDelta)}
                    aria-label={`${m.name} price change`}
                    onBlur={(e) => Number(e.target.value) !== Number(m.priceDelta) && updateOption.mutate({ id: m.id, data: { priceDelta: Number(e.target.value || 0) } })}
                  />
                </td>
                <td>
                  <input
                    type={group.selection === 'SINGLE' ? 'radio' : 'checkbox'}
                    name={`default-${group.id}`}
                    className="h-5 w-5"
                    aria-label={`${m.name} is default`}
                    checked={m.isDefault}
                    onChange={(e) => updateOption.mutate({ id: m.id, data: { isDefault: e.target.checked } })}
                  />
                </td>
                <td className="text-sm text-muted">{m.stockRules.length ? m.stockRules.map(describeRule).join(' · ') : 'None'}</td>
                <td>
                  <div className="flex gap-1">
                    <button type="button" className="btn-outline btn-sm" onClick={() => onEditRules(m)} aria-label={`Stock rules for ${m.name}`}>
                      <Settings2 size={14} /> Rules
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${m.name}`}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-danger-50 hover:text-danger-600"
                      onClick={() => confirm(`Delete option ${m.name}?`) && removeOption.mutate(m.id)}
                    >
                      <X size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination page={pager.page} pageSize={pager.pageSize} total={pager.total} onPageChange={pager.setPage} onPageSizeChange={pager.setPageSize} />
      </div>
      <form
        className="flex flex-wrap gap-2 border-t border-line bg-cream px-5 py-3"
        onSubmit={(e) => {
          e.preventDefault();
          addOption.mutate();
        }}
      >
        <input className="input min-w-[160px] flex-1 sm:max-w-xs sm:flex-none" aria-label="New option name" placeholder="New option" value={name} onChange={(e) => setName(e.target.value)} required maxLength={40} />
        <input className="input w-28 sm:w-32" aria-label="New option price change" placeholder="+₱0" type="number" step="any" value={price} onChange={(e) => setPrice(e.target.value)} />
        <button type="submit" className="btn-outline" disabled={addOption.isPending}><Plus size={15} /> Add option</button>
      </form>
    </section>
  );
}

function NewGroupModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const [name, setName] = useState('');
  const [selection, setSelection] = useState<'SINGLE' | 'MULTIPLE'>('SINGLE');
  const [required, setRequired] = useState(false);
  const create = useMutation({
    mutationFn: () => modifiersApi.createGroup({ name: name.trim(), selection, required, sortOrder: 99 }),
    onSuccess: () => {
      setName('');
      onCreated();
      onClose();
    },
    onError: (e) => toast.error(apiError(e)),
  });

  return (
    <Modal open={open} onClose={onClose} title="New option group" width="max-w-md">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
        <div>
          <label className="label" htmlFor="ng-name">Name</label>
          <input id="ng-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sweetener" required maxLength={40} />
        </div>
        <div role="group" aria-label="Selection" className="grid grid-cols-2 gap-2">
          <button type="button" aria-pressed={selection === 'SINGLE'} className={selection === 'SINGLE' ? 'chip-on' : 'chip-off'} onClick={() => setSelection('SINGLE')}>Pick one</button>
          <button type="button" aria-pressed={selection === 'MULTIPLE'} className={selection === 'MULTIPLE' ? 'chip-on' : 'chip-off'} onClick={() => setSelection('MULTIPLE')}>Pick any</button>
        </div>
        <label className="flex min-h-[44px] items-center gap-2 text-sm">
          <input type="checkbox" className="h-5 w-5" checked={required} onChange={(e) => setRequired(e.target.checked)} /> Customers must choose one
        </label>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-outline" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-accent" disabled={create.isPending}>Create</button>
        </div>
      </form>
    </Modal>
  );
}

type RuleDraft = { type: 'DELTA' | 'SWAP'; stockItemId: string; quantity: string; onlyIfUsed: boolean; swapFromItemId: string };

function RulesModal({ modifier, onClose, onSaved }: { modifier: Modifier; onClose: () => void; onSaved: () => void }) {
  const { data: stock } = useQuery({ queryKey: ['stock-items'], queryFn: () => stockApi.list() });
  const [rules, setRules] = useState<RuleDraft[]>(
    modifier.stockRules.map((r) => ({
      type: r.type,
      stockItemId: r.stockItemId,
      quantity: String(Number(r.quantity)),
      onlyIfUsed: r.onlyIfUsed,
      swapFromItemId: r.swapFromItemId ?? '',
    })),
  );
  const update = (idx: number, patch: Partial<RuleDraft>) => setRules(rules.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  const unit = (id: string) => stock?.find((s) => s.id === id)?.unit ?? '';

  const save = useMutation({
    mutationFn: () =>
      modifiersApi.setRules(
        modifier.id,
        rules.map(
          (r): ModifierRuleInput =>
            r.type === 'DELTA'
              ? { type: 'DELTA', stockItemId: r.stockItemId, quantity: Number(r.quantity), onlyIfUsed: r.onlyIfUsed }
              : { type: 'SWAP', stockItemId: r.stockItemId, swapFromItemId: r.swapFromItemId },
        ),
      ),
    onSuccess: () => {
      toast.success('Stock rules saved');
      onSaved();
      onClose();
    },
    onError: (e) => toast.error(apiError(e)),
  });

  const valid = rules.every((r) => r.stockItemId && (r.type === 'DELTA' ? Number(r.quantity) !== 0 : r.swapFromItemId && r.swapFromItemId !== r.stockItemId));

  return (
    <Modal open onClose={onClose} title={`Stock rules · ${modifier.name}`} width="max-w-3xl">
      <p className="mb-4 text-sm text-muted">
        Applies to every menu item that offers {modifier.name}{formatDelta(modifier.priceDelta) && ` (${formatDelta(modifier.priceDelta)})`}. Adds/removes apply first, then swaps.
      </p>
      <div className="space-y-3">
        {rules.length === 0 && <p className="rounded-lg bg-cream p-4 text-sm text-muted">No stock effect. This option only changes price or the ticket.</p>}
        {rules.map((r, idx) => (
          <div key={idx} className="flex flex-wrap items-center gap-2 rounded-lg border border-line p-3">
            <select className="input w-auto" aria-label="Rule type" value={r.type} onChange={(e) => update(idx, { type: e.target.value as RuleDraft['type'] })}>
              <option value="DELTA">Add / remove</option>
              <option value="SWAP">Swap</option>
            </select>
            {r.type === 'SWAP' && (
              <>
                <select className="input w-auto min-w-[160px] max-w-full" aria-label="Replace this item" value={r.swapFromItemId} onChange={(e) => update(idx, { swapFromItemId: e.target.value })}>
                  <option value="" disabled>Replace…</option>
                  {stock?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
                <span className="text-sm text-muted">with</span>
              </>
            )}
            <select className="input w-auto min-w-[160px] max-w-full" aria-label="Stock item" value={r.stockItemId} onChange={(e) => update(idx, { stockItemId: e.target.value })}>
              <option value="" disabled>Stock item…</option>
              {stock?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            {r.type === 'DELTA' && (
              <>
                <input className="input num w-28 text-right" type="number" step="any" aria-label="Quantity (negative removes)" value={r.quantity} onChange={(e) => update(idx, { quantity: e.target.value })} />
                <span className="text-sm text-muted">{unit(r.stockItemId)}</span>
                <label className="flex min-h-[44px] items-center gap-2 text-sm">
                  <input type="checkbox" className="h-5 w-5" checked={r.onlyIfUsed} onChange={(e) => update(idx, { onlyIfUsed: e.target.checked })} />
                  Only if the recipe uses it
                </label>
              </>
            )}
            <button type="button" aria-label="Remove rule" className="ml-auto flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-danger-50 hover:text-danger-600" onClick={() => setRules(rules.filter((_, i) => i !== idx))}>
              <X size={16} />
            </button>
          </div>
        ))}
      </div>
      <button type="button" className="btn-outline mt-3" onClick={() => setRules([...rules, { type: 'DELTA', stockItemId: '', quantity: '', onlyIfUsed: false, swapFromItemId: '' }])}>
        <Plus size={15} /> Add rule
      </button>
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" className="btn-outline" onClick={onClose}>Cancel</button>
        <button type="button" className="btn-accent" disabled={!valid || save.isPending} onClick={() => save.mutate()}>Save rules</button>
      </div>
    </Modal>
  );
}
