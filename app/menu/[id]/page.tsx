'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell, LoadingPanel } from '@/components/ui/loading-panel';
import { ImageUpload } from '@/components/menu/image-upload';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { apiError, menuApi, modifiersApi, stockApi } from '@/lib/resources';
import { describeRule } from '@/lib/menu';
import { cn, formatCurrency, formatDelta } from '@/lib/utils';
import type { MenuItem, StockTracking } from '@/types';

type Line = { stockItemId: string; quantity: string };

export default function RecipeEditorPage() {
  const { ready } = useRequireAuth('menu.manage');
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();

  const { data: item, isLoading } = useQuery({ queryKey: ['menu-item', id], queryFn: () => menuApi.item(id), enabled: ready });
  const { data: categories } = useQuery({ queryKey: ['menu-categories'], queryFn: menuApi.categories, enabled: ready });
  const { data: stock } = useQuery({ queryKey: ['stock-items'], queryFn: () => stockApi.list(), enabled: ready });
  const { data: groups } = useQuery({ queryKey: ['modifier-groups'], queryFn: modifiersApi.groups, enabled: ready });

  const [form, setForm] = useState({
    name: '',
    description: '',
    basePrice: '',
    categoryId: '',
    stockTracking: 'RECIPE' as StockTracking,
    directStockItemId: '',
    needsBar: true,
    isAvailable: true,
    isActive: true,
    groupIds: [] as string[],
  });
  const [lines, setLines] = useState<Line[]>([]);
  // Photo uploads save on their own; they must not wipe unsaved edits in the form.
  const keepForm = useRef(false);

  useEffect(() => {
    if (!item) return;
    if (keepForm.current) {
      keepForm.current = false;
      return;
    }
    setForm({
      name: item.name,
      description: item.description ?? '',
      basePrice: String(Number(item.basePrice)),
      categoryId: item.categoryId,
      stockTracking: item.stockTracking,
      directStockItemId: item.directStockItemId ?? '',
      needsBar: item.needsBar,
      isAvailable: item.isAvailable,
      isActive: item.isActive,
      groupIds: item.modifierGroups.map((g) => g.id),
    });
    setLines(item.recipeLines.map((l) => ({ stockItemId: l.stockItemId, quantity: String(Number(l.quantity)) })));
  }, [item]);

  const stockById = useMemo(() => new Map((stock ?? []).map((s) => [s.id, s])), [stock]);
  const price = Number(form.basePrice || 0);
  const recipeCost =
    form.stockTracking === 'RECIPE'
      ? lines.reduce((s, l) => s + Number(l.quantity || 0) * Number(stockById.get(l.stockItemId)?.avgCost ?? 0), 0)
      : form.stockTracking === 'DIRECT'
        ? Number(stockById.get(form.directStockItemId)?.avgCost ?? 0)
        : 0;
  const foodCost = price > 0 ? (recipeCost / price) * 100 : 0;

  const save = useMutation({
    mutationFn: async () => {
      if (form.stockTracking === 'RECIPE') {
        const valid = lines.filter((l) => l.stockItemId && Number(l.quantity) > 0);
        if (new Set(valid.map((l) => l.stockItemId)).size !== valid.length) throw new Error('Each ingredient can appear only once');
        await menuApi.setRecipe(id, valid.map((l) => ({ stockItemId: l.stockItemId, quantity: Number(l.quantity) })));
      }
      return menuApi.updateItem(id, {
        name: form.name.trim(),
        description: form.description.trim(),
        basePrice: price,
        categoryId: form.categoryId,
        stockTracking: form.stockTracking,
        directStockItemId: form.stockTracking === 'DIRECT' ? form.directStockItemId || null : null,
        needsBar: form.needsBar,
        isAvailable: form.isAvailable,
        isActive: form.isActive,
        modifierGroupIds: form.groupIds,
      });
    },
    onSuccess: (updated) => {
      qc.setQueryData(['menu-item', id], updated);
      qc.invalidateQueries({ queryKey: ['menu-items'] });
      toast.success('Recipe saved');
    },
    onError: (e: any) => toast.error(apiError(e, e?.message)),
  });

  const onImageChange = (updated: MenuItem) => {
    keepForm.current = true;
    qc.setQueryData(['menu-item', id], updated);
    qc.invalidateQueries({ queryKey: ['menu-items'] });
    qc.invalidateQueries({ queryKey: ['public-menu'] });
  };

  const remove = useMutation({
    mutationFn: () => menuApi.removeItem(id),
    onSuccess: (r: { deactivated: boolean }) => {
      toast.success(r.deactivated ? 'Item archived (it has sales history)' : 'Item deleted');
      qc.invalidateQueries({ queryKey: ['menu-items'] });
      router.replace('/menu');
    },
    onError: (e) => toast.error(apiError(e)),
  });

  if (!ready) return <AuthLoadingShell />;

  const attachedGroups = (groups ?? []).filter((g) => form.groupIds.includes(g.id));
  const rules = attachedGroups.flatMap((g) => g.modifiers.filter((m) => m.stockRules.length).map((m) => ({ group: g.name, modifier: m })));

  return (
    <AppShell>
      {isLoading || !item ? (
        <LoadingPanel />
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <nav aria-label="Breadcrumb" className="text-sm text-muted">
                <Link href="/menu" className="hover:underline">Menu items</Link> / {item.category.name}
              </nav>
              <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">{form.name || item.name}</h1>
            </div>
            <div className="flex gap-2">
              <Link href="/menu" className="btn-outline">Cancel</Link>
              <button type="submit" className="btn-accent" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save recipe'}</button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="space-y-6">
              {/* Details */}
              <section className="card grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="mi-name">Name</label>
                  <input id="mi-name" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={80} />
                </div>
                <div>
                  <label className="label" htmlFor="mi-price">Base price ({smallestSize(item)})</label>
                  <input id="mi-price" className="input" type="number" min={0} step="any" value={form.basePrice} onChange={(e) => setForm({ ...form, basePrice: e.target.value })} required />
                </div>
                <div>
                  <label className="label" htmlFor="mi-cat">Category</label>
                  <select id="mi-cat" className="input" value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
                    {categories?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="mi-desc">Description (kiosk & QR menu)</label>
                  <input id="mi-desc" className="input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={120} />
                </div>
                <fieldset className="sm:col-span-2">
                  <legend className="label">Stock tracking</legend>
                  <div className="flex flex-wrap gap-2">
                    {(['RECIPE', 'DIRECT', 'NONE'] as const).map((t) => (
                      <button key={t} type="button" aria-pressed={form.stockTracking === t} className={form.stockTracking === t ? 'chip-on' : 'chip-off'} onClick={() => setForm({ ...form, stockTracking: t })}>
                        {t === 'RECIPE' ? 'Recipe' : t === 'DIRECT' ? 'Direct' : 'None'}
                      </button>
                    ))}
                  </div>
                  <p className="mt-2 text-xs text-muted">
                    {form.stockTracking === 'RECIPE' && 'Each sale deducts the ingredients below, adjusted by the options chosen.'}
                    {form.stockTracking === 'DIRECT' && 'Each sale deducts one unit of a stock item (pastries, bottled drinks). Sells out at zero.'}
                    {form.stockTracking === 'NONE' && 'Sales do not touch inventory.'}
                  </p>
                  {form.stockTracking === 'DIRECT' && (
                    <select className="input mt-2 max-w-sm" aria-label="Stock item sold" value={form.directStockItemId} onChange={(e) => setForm({ ...form, directStockItemId: e.target.value })} required>
                      <option value="" disabled>Choose the stock item sold</option>
                      {stock?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                  )}
                </fieldset>
                <div className="flex flex-wrap gap-x-6 gap-y-2 sm:col-span-2">
                  <Check label="Goes to the barista queue" checked={form.needsBar} onChange={(v) => setForm({ ...form, needsBar: v })} />
                  <Check label="Available to order" checked={form.isAvailable} onChange={(v) => setForm({ ...form, isAvailable: v })} />
                  <Check label="Active (on the menu)" checked={form.isActive} onChange={(v) => setForm({ ...form, isActive: v })} />
                </div>
              </section>

              {/* Photos */}
              <section className="card p-5">
                <h2 className="mb-4 font-display text-lg font-bold">Photos</h2>
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                  <ImageUpload item={item} kind="menu" label="Menu photo" hint="Shown on the POS, kiosk and QR menu. Saved as an 800px WebP." onChange={onImageChange} />
                  <ImageUpload item={item} kind="recipe" label="Recipe photo" hint="Staff reference for how it is made. Saved as an 800px WebP." onChange={onImageChange} />
                </div>
              </section>

              {/* Recipe */}
              {form.stockTracking === 'RECIPE' && (
                <section className="card overflow-hidden">
                  <div className="flex items-center justify-between border-b border-line px-5 py-4">
                    <h2 className="font-display text-lg font-bold">Base recipe · {smallestSize(item)}</h2>
                    <button type="button" className="btn-outline btn-sm" onClick={() => setLines([...lines, { stockItemId: '', quantity: '' }])}>
                      <Plus size={14} /> Add ingredient
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="table-shell">
                      <thead>
                        <tr>
                          <th>Stock item</th>
                          <th className="w-40">Qty</th>
                          <th className="text-right">Unit cost</th>
                          <th className="text-right">Line cost</th>
                          <th className="w-12"><span className="sr-only">Remove</span></th>
                        </tr>
                      </thead>
                      <tbody>
                        {lines.length === 0 && <tr><td colSpan={5} className="py-6 text-center text-muted">No ingredients yet.</td></tr>}
                        {lines.map((l, idx) => {
                          const s = stockById.get(l.stockItemId);
                          return (
                            <tr key={idx}>
                              <td>
                                <select
                                  className="input"
                                  aria-label={`Ingredient ${idx + 1}`}
                                  value={l.stockItemId}
                                  onChange={(e) => setLines(lines.map((x, i) => (i === idx ? { ...x, stockItemId: e.target.value } : x)))}
                                >
                                  <option value="" disabled>Choose…</option>
                                  {stock?.map((si) => <option key={si.id} value={si.id}>{si.name}</option>)}
                                </select>
                              </td>
                              <td>
                                <div className="flex items-center gap-1.5">
                                  <input
                                    className="input num text-right"
                                    type="number"
                                    min={0}
                                    step="any"
                                    aria-label={`Quantity of ingredient ${idx + 1}`}
                                    value={l.quantity}
                                    onChange={(e) => setLines(lines.map((x, i) => (i === idx ? { ...x, quantity: e.target.value } : x)))}
                                  />
                                  <span className="w-6 text-xs text-muted">{s?.unit}</span>
                                </div>
                              </td>
                              <td className="num text-right text-muted">{s ? formatCurrency(s.avgCost) : '—'}</td>
                              <td className="num text-right font-semibold">{s ? formatCurrency(Number(l.quantity || 0) * Number(s.avgCost)) : '—'}</td>
                              <td>
                                <button type="button" aria-label="Remove ingredient" className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-danger-50 hover:text-danger-600" onClick={() => setLines(lines.filter((_, i) => i !== idx))}>
                                  <X size={16} />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot>
                        <tr>
                          <td colSpan={3} className="px-4 py-3 text-right font-semibold">Total</td>
                          <td className="num px-4 py-3 text-right font-bold">{formatCurrency(recipeCost)}</td>
                          <td />
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </section>
              )}

              {/* Options */}
              <section className="card p-5">
                <h2 className="mb-1 font-display text-lg font-bold">Options offered</h2>
                <p className="mb-3 text-sm text-muted">
                  Choose which option groups customers pick from. <Link href="/menu/options" className="font-semibold text-brand-600 hover:underline">Edit options and their stock rules</Link>
                </p>
                <div className="flex flex-wrap gap-2">
                  {groups?.map((g) => {
                    const on = form.groupIds.includes(g.id);
                    return (
                      <button
                        key={g.id}
                        type="button"
                        aria-pressed={on}
                        className={on ? 'chip-on' : 'chip-off'}
                        onClick={() => setForm({ ...form, groupIds: on ? form.groupIds.filter((x) => x !== g.id) : [...form.groupIds, g.id] })}
                      >
                        {g.name}
                      </button>
                    );
                  })}
                </div>
              </section>

              {rules.length > 0 && form.stockTracking !== 'NONE' && (
                <section className="card overflow-hidden">
                  <div className="border-b border-line px-5 py-4">
                    <h2 className="font-display text-lg font-bold">Option stock rules</h2>
                    <p className="text-sm text-muted">Shared by every item offering the option. Adds/removes apply first, swaps last.</p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="table-shell">
                      <thead>
                        <tr><th>Option</th><th className="text-right">Price</th><th>Stock effect</th></tr>
                      </thead>
                      <tbody>
                        {rules.map(({ group, modifier }) => (
                          <tr key={modifier.id}>
                            <td className="font-semibold">{modifier.name} <span className="font-normal text-muted">· {group}</span></td>
                            <td className="num text-right">{formatDelta(modifier.priceDelta) || '—'}</td>
                            <td className="text-muted">{modifier.stockRules.map(describeRule).join(' · ')}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              <button
                type="button"
                className="btn-outline text-danger-600"
                disabled={remove.isPending}
                onClick={() => confirm(`Remove ${item.name}? Items with sales are archived instead.`) && remove.mutate()}
              >
                <Trash2 size={15} /> Remove item
              </button>
            </div>

            {/* Cost card */}
            <aside className="lg:sticky lg:top-6 lg:self-start">
              <div className="card p-5">
                <div className="text-sm text-muted">Cost per serving · {smallestSize(item)}</div>
                <div className="num mt-1 font-display text-3xl font-bold">{formatCurrency(recipeCost)}</div>
                <div className="text-sm text-muted">of {formatCurrency(price)}</div>
                <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-brand-100" aria-hidden>
                  <div className={cn('h-full rounded-full', foodCost > 40 ? 'bg-warn-600' : 'bg-brand-500')} style={{ width: `${Math.min(100, foodCost)}%` }} />
                </div>
                <dl className="mt-4 space-y-2 text-sm">
                  <div className="flex justify-between"><dt>Food cost</dt><dd className={cn('num font-semibold', foodCost > 40 && 'text-warn-700')}>{foodCost.toFixed(1)}%</dd></div>
                  <div className="flex justify-between"><dt>Gross margin</dt><dd className="num font-semibold">{formatCurrency(price - recipeCost)}</dd></div>
                </dl>
                <p className="mt-4 text-xs text-muted">Costs use the weighted average from received stock. Coffee shops usually aim for 25–35%.</p>
              </div>
            </aside>
          </div>
        </form>
      )}
    </AppShell>
  );
}

function smallestSize(item: MenuItem) {
  const size = item.modifierGroups.find((g) => g.name === 'Size')?.modifiers.find((m) => m.isDefault);
  return size ? `${size.name} hot` : 'one serving';
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-[44px] items-center gap-2 text-sm">
      <input type="checkbox" className="h-5 w-5" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}
