'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FolderCog, Pencil, Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import { AppShell } from '@/components/layout/app-shell';
import { AuthLoadingShell, LoadingPanel } from '@/components/ui/loading-panel';
import { PageHeader } from '@/components/ui/page-header';
import { Modal } from '@/components/ui/modal';
import { Pagination } from '@/components/ui/pagination';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { useClientPagination } from '@/hooks/use-pagination';
import { apiError, menuApi } from '@/lib/resources';
import { cn, formatCurrency, formatPrice } from '@/lib/utils';
import type { MenuItem } from '@/types';

export default function MenuPage() {
  const { ready } = useRequireAuth('menu.manage');
  const router = useRouter();
  const qc = useQueryClient();
  const [showArchived, setShowArchived] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [catsOpen, setCatsOpen] = useState(false);

  const { data: categories } = useQuery({ queryKey: ['menu-categories'], queryFn: menuApi.categories, enabled: ready });
  const { data: items, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['menu-items', 'admin', showArchived],
    queryFn: () => menuApi.items({ includeInactive: showArchived }),
    enabled: ready,
  });

  const grouped = useMemo(
    () => (categories ?? []).map((c) => ({ category: c, items: (items ?? []).filter((i) => i.categoryId === c.id) })),
    [categories, items],
  );

  const toggle = useMutation({
    mutationFn: (i: MenuItem) => menuApi.updateItem(i.id, { isAvailable: !i.isAvailable }),
    onSuccess: (i) => {
      toast.success(`${i.name} ${i.isAvailable ? 'is back on' : 'marked unavailable'}`);
      qc.invalidateQueries({ queryKey: ['menu-items'] });
    },
    onError: (e) => toast.error(apiError(e)),
  });

  if (!ready) return <AuthLoadingShell />;

  return (
    <AppShell>
      {/* Desktop: the header stays put and only the item list scrolls (4rem = the shell's vertical padding). */}
      <div className="lg:flex lg:h-[calc(100vh-4rem)] lg:min-h-[420px] lg:flex-col">
        <PageHeader
          title="Menu & recipes"
          description="Prices, availability and what each item uses from stock."
          onRefresh={() => refetch()}
          isRefreshing={isFetching}
          action={
            <div className="flex flex-wrap gap-2 [&>*]:grow sm:[&>*]:grow-0">
              <button className="btn-outline" onClick={() => setCatsOpen(true)}><FolderCog size={16} /> Categories</button>
              <Link className="btn-outline" href="/menu/options">Menu options</Link>
              <button className="btn-accent" onClick={() => setNewOpen(true)}><Plus size={16} /> New item</button>
            </div>
          }
        />

        <label className="mb-4 flex min-h-[44px] items-center gap-2 text-sm">
          <input type="checkbox" className="h-5 w-5" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
          Show archived items
        </label>

        {isLoading ? (
          <LoadingPanel />
        ) : (
          <div
            role="region"
            aria-label="Menu items"
            tabIndex={0}
            className="space-y-8 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pr-2"
          >
            {grouped.map(({ category, items }) => (
              <section key={category.id}>
                <h2 className="mb-3 font-display text-lg font-bold">{category.name}</h2>
                {items.length === 0 ? (
                  <p className="text-sm text-muted">No items.</p>
                ) : (
                  <MenuItemsTable items={items} togglePending={toggle.isPending} onToggle={(i) => toggle.mutate(i)} />
                )}
              </section>
            ))}
          </div>
        )}
      </div>

      {newOpen && (
        <NewItemModal
          categories={categories ?? []}
          onClose={() => setNewOpen(false)}
          onCreated={(id) => router.push(`/menu/${id}`)}
        />
      )}
      <CategoriesModal open={catsOpen} onClose={() => setCatsOpen(false)} />
    </AppShell>
  );
}

function MenuItemsTable({
  items,
  togglePending,
  onToggle,
}: {
  items: MenuItem[];
  togglePending: boolean;
  onToggle: (item: MenuItem) => void;
}) {
  const pager = useClientPagination(items, 10);
  return (
    <div className="card overflow-x-auto">
      <table className="table-shell">
        <thead>
          <tr>
            <th>Item</th>
            <th className="text-right">Price</th>
            <th className="text-right">Cost</th>
            <th className="text-right">Food cost</th>
            <th>Stock</th>
            <th>Available</th>
            <th className="sticky right-0 z-[1] w-12 shadow-[-6px_0_6px_-6px_rgba(0,0,0,0.15)]"><span className="sr-only">Edit</span></th>
          </tr>
        </thead>
        <tbody>
          {pager.pageItems.map((i) => (
            <tr key={i.id} className={cn('group hover:bg-brand-50/60', !i.isActive && 'opacity-60')}>
              <td>
                <div className="flex items-center gap-3">
                  {i.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={i.imageUrl} alt="" loading="lazy" className="h-10 w-10 shrink-0 rounded-lg object-cover" />
                  ) : (
                    <span className="h-10 w-10 shrink-0 rounded-lg bg-brand-100" aria-hidden />
                  )}
                  <div>
                    <Link href={`/menu/${i.id}`} className="font-semibold hover:text-brand-600 hover:underline">{i.name}</Link>
                    <div className="text-xs text-muted">
                      {i.modifierGroups.map((g) => g.name).join(' · ') || 'No options'}
                      {!i.needsBar && ' · skips bar'}
                      {!i.isActive && ' · archived'}
                    </div>
                  </div>
                </div>
              </td>
              <td className="num text-right font-semibold">{formatPrice(i.basePrice)}</td>
              <td className="num text-right text-muted">{i.stockTracking === 'NONE' ? '—' : formatCurrency(i.costing.baseCost)}</td>
              <td className={cn('num text-right', i.costing.foodCostPct > 40 && 'font-semibold text-warn-700')}>
                {i.stockTracking === 'NONE' ? '—' : `${i.costing.foodCostPct.toFixed(1)}%`}
              </td>
              <td className="whitespace-nowrap">
                {i.stockTracking === 'RECIPE' && <span className={i.stock.low ? 'badge-warn' : 'badge-muted'}>{i.stock.low ? 'Recipe · low' : `Recipe · ${i.recipeLines.length}`}</span>}
                {i.stockTracking === 'DIRECT' && (
                  <span className={i.stock.soldOut ? 'badge-danger' : i.stock.low ? 'badge-warn' : 'badge-muted'}>
                    {i.stock.left ?? 0} left
                  </span>
                )}
                {i.stockTracking === 'NONE' && <span className="badge-muted">Not tracked</span>}
              </td>
              <td>
                <button
                  type="button"
                  role="switch"
                  aria-checked={i.isAvailable}
                  aria-label={`${i.name} available`}
                  disabled={togglePending || !i.isActive}
                  onClick={() => onToggle(i)}
                  className={cn(
                    'relative h-7 w-12 rounded-full transition-colors',
                    i.isAvailable ? 'bg-ok-600' : 'bg-line',
                  )}
                >
                  <span className={cn('absolute top-1 h-5 w-5 rounded-full bg-white transition-all', i.isAvailable ? 'left-6' : 'left-1')} />
                </button>
              </td>
              {/* Pinned to the right edge; solid bg matches the row hover tint (brand-50 at 60% over white). */}
              <td className="sticky right-0 z-[1] bg-white text-right shadow-[-6px_0_6px_-6px_rgba(0,0,0,0.15)] group-hover:bg-[color-mix(in_srgb,theme(colors.brand.50)_60%,white)]">
                <Link
                  href={`/menu/${i.id}`}
                  aria-label={`Edit ${i.name}`}
                  title="Edit"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-brand-50 hover:text-brand-600"
                >
                  <Pencil size={16} />
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Pagination page={pager.page} pageSize={pager.pageSize} total={pager.total} onPageChange={pager.setPage} onPageSizeChange={pager.setPageSize} />
    </div>
  );
}

function NewItemModal({
  categories,
  onClose,
  onCreated,
}: {
  categories: Array<{ id: string; name: string }>;
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? '');

  const create = useMutation({
    mutationFn: () => menuApi.createItem({ name: name.trim(), basePrice: Number(price), categoryId, stockTracking: 'RECIPE' }),
    onSuccess: (item) => {
      qc.invalidateQueries({ queryKey: ['menu-items'] });
      onCreated(item.id);
    },
    onError: (e) => toast.error(apiError(e)),
  });

  return (
    <Modal open onClose={onClose} title="New menu item" width="max-w-md">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
        <div>
          <label className="label" htmlFor="ni-name">Name</label>
          <input id="ni-name" className="input" value={name} onChange={(e) => setName(e.target.value)} required autoFocus maxLength={80} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="ni-price">Base price (₱)</label>
            <input id="ni-price" className="input" type="number" min={0} step="any" value={price} onChange={(e) => setPrice(e.target.value)} required />
          </div>
          <div>
            <label className="label" htmlFor="ni-cat">Category</label>
            <select id="ni-cat" className="input" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} required>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
        </div>
        <p className="text-sm text-muted">Next you&apos;ll set the recipe, options and stock tracking.</p>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-outline" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-accent" disabled={create.isPending || !categoryId}>Create</button>
        </div>
      </form>
    </Modal>
  );
}

function CategoriesModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const { data: categories } = useQuery({ queryKey: ['menu-categories'], queryFn: menuApi.categories, enabled: open });
  const [name, setName] = useState('');
  const refresh = () => qc.invalidateQueries({ queryKey: ['menu-categories'] });

  const create = useMutation({
    mutationFn: () => menuApi.createCategory({ name: name.trim(), sortOrder: categories?.length ?? 0 }),
    onSuccess: () => { setName(''); refresh(); },
    onError: (e) => toast.error(apiError(e)),
  });
  const rename = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) => menuApi.updateCategory(id, { name }),
    onSuccess: refresh,
    onError: (e) => toast.error(apiError(e)),
  });
  const move = useMutation({
    mutationFn: async ({ from, to }: { from: number; to: number }) => {
      const list = [...(categories ?? [])];
      const [c] = list.splice(from, 1);
      list.splice(to, 0, c);
      await Promise.all(list.map((cat, idx) => menuApi.updateCategory(cat.id, { sortOrder: idx })));
    },
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: (id: string) => menuApi.removeCategory(id),
    onSuccess: refresh,
    onError: (e) => toast.error(apiError(e)),
  });

  return (
    <Modal open={open} onClose={onClose} title="Menu categories" width="max-w-md">
      <ul className="mb-4 divide-y divide-line">
        {categories?.map((c, idx) => (
          <li key={c.id} className="flex items-center gap-2 py-2">
            <input
              className="input"
              defaultValue={c.name}
              aria-label={`Category name ${c.name}`}
              onBlur={(e) => e.target.value.trim() && e.target.value !== c.name && rename.mutate({ id: c.id, name: e.target.value.trim() })}
            />
            <button type="button" className="btn-outline btn-sm" aria-label={`Move ${c.name} up`} disabled={idx === 0} onClick={() => move.mutate({ from: idx, to: idx - 1 })}>↑</button>
            <button type="button" className="btn-outline btn-sm" aria-label={`Delete ${c.name}`} disabled={!!c._count?.items} title={c._count?.items ? 'Has items' : 'Delete'} onClick={() => remove.mutate(c.id)}>✕</button>
          </li>
        ))}
      </ul>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
        <input className="input" aria-label="New category name" placeholder="New category" value={name} onChange={(e) => setName(e.target.value)} required maxLength={40} />
        <button type="submit" className="btn-accent" disabled={create.isPending}>Add</button>
      </form>
    </Modal>
  );
}
