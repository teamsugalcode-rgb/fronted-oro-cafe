'use client';

import { shopToday } from '@/lib/utils';

const PRESETS = [
  { label: 'Today', from: () => shopToday(), to: () => shopToday() },
  { label: 'Yesterday', from: () => shopToday(-1), to: () => shopToday(-1) },
  { label: '7 days', from: () => shopToday(-6), to: () => shopToday() },
  { label: '30 days', from: () => shopToday(-29), to: () => shopToday() },
];

export function DateRange({ from, to, onChange }: { from: string; to: string; onChange: (from: string, to: string) => void }) {
  return (
    <div className="flex flex-wrap items-end gap-2">
      {PRESETS.map((p) => {
        const on = p.from() === from && p.to() === to;
        return (
          <button key={p.label} type="button" aria-pressed={on} className={on ? 'chip-on' : 'chip-off'} onClick={() => onChange(p.from(), p.to())}>
            {p.label}
          </button>
        );
      })}
      <label className="min-w-[130px] flex-1 text-xs font-semibold text-muted sm:flex-none">
        From
        <input type="date" className="input mt-1" value={from} max={to} onChange={(e) => e.target.value && onChange(e.target.value, to)} />
      </label>
      <label className="min-w-[130px] flex-1 text-xs font-semibold text-muted sm:flex-none">
        To
        <input type="date" className="input mt-1" value={to} min={from} onChange={(e) => e.target.value && onChange(from, e.target.value)} />
      </label>
    </div>
  );
}
