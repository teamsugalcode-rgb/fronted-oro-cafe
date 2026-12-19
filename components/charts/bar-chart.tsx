'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';

export type BarDatum = { key: string; label: string; value: number; detail?: string };

/**
 * Single-series column chart (one hue, no legend). Each column has a hover/focus
 * tooltip; values are also available as a table for screen readers and printing.
 */
export function ColumnChart({
  data,
  format,
  height = 180,
  caption,
  emptyText = 'No sales yet',
}: {
  data: BarDatum[];
  format: (n: number) => string;
  height?: number;
  caption: string;
  emptyText?: string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const [asTable, setAsTable] = useState(false);
  const max = Math.max(0, ...data.map((d) => d.value));
  const peak = data.reduce((best, d, i) => (d.value > (data[best]?.value ?? -1) ? i : best), 0);

  if (!data.length || max <= 0) {
    return <p className="flex items-center justify-center text-sm text-muted" style={{ height }}>{emptyText}</p>;
  }

  return (
    <figure>
      <div className="mb-2 flex justify-end">
        <button type="button" className="text-xs font-semibold text-muted underline-offset-2 hover:underline" onClick={() => setAsTable((v) => !v)}>
          {asTable ? 'Show chart' : 'Show table'}
        </button>
      </div>
      {asTable ? (
        <DataTable data={data} format={format} caption={caption} />
      ) : (
        <>
          <div className="relative flex items-end gap-[2px] border-b border-line" style={{ height }} onMouseLeave={() => setActive(null)}>
            {/* recessive gridlines at 50% / 100% */}
            <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-line" />
            <div aria-hidden className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-line" />
            <span aria-hidden className="pointer-events-none absolute -top-2 right-0 bg-white pl-1 text-[10px] text-muted num">{format(max)}</span>
            {data.map((d, i) => {
              const pct = (d.value / max) * 100;
              const on = active === i;
              return (
                <button
                  key={d.key}
                  type="button"
                  className="group relative flex h-full flex-1 items-end focus:outline-none"
                  aria-label={`${d.label}: ${format(d.value)}${d.detail ? `, ${d.detail}` : ''}`}
                  onMouseEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                >
                  <span
                    className={cn(
                      'mx-auto block w-full max-w-[28px] rounded-t-[4px] transition-colors',
                      on ? 'bg-brand-700' : 'bg-brand-500',
                      'group-focus-visible:ring-2 group-focus-visible:ring-brand-400',
                    )}
                    style={{ height: `${Math.max(pct, d.value > 0 ? 1.5 : 0)}%` }}
                  />
                  {on && (
                    <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 -translate-x-1/2 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-xs text-white shadow">
                      <span className="block font-semibold num">{format(d.value)}</span>
                      <span className="block text-white/70">{d.label}{d.detail ? ` · ${d.detail}` : ''}</span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="mt-1 flex gap-[2px] text-[10px] text-muted" aria-hidden>
            {data.map((d, i) => (
              <span key={d.key} className="flex-1 truncate text-center">
                {/* label every other column when crowded, always the peak */}
                {data.length <= 12 || i % 2 === 0 || i === peak ? d.label : ''}
              </span>
            ))}
          </div>
          <figcaption className="sr-only">{caption}</figcaption>
        </>
      )}
    </figure>
  );
}

/** Ranked horizontal bars (magnitude), labels and values in text ink beside each bar. */
export function BarList({ data, format, emptyText = 'Nothing to show' }: { data: BarDatum[]; format: (n: number) => string; emptyText?: string }) {
  const max = Math.max(0, ...data.map((d) => d.value));
  if (!data.length || max <= 0) return <p className="py-6 text-center text-sm text-muted">{emptyText}</p>;
  return (
    <ul className="space-y-3">
      {data.map((d) => (
        <li key={d.key} title={`${d.label}: ${format(d.value)}${d.detail ? ` · ${d.detail}` : ''}`}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate font-medium text-ink">{d.label}</span>
            <span className="shrink-0 num text-ink">
              {format(d.value)}
              {d.detail && <span className="ml-1.5 text-xs text-muted">{d.detail}</span>}
            </span>
          </div>
          <div className="h-2 rounded-full bg-cream">
            <div className="h-2 rounded-full bg-brand-500" style={{ width: `${Math.max(0, (d.value / max) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function DataTable({ data, format, caption }: { data: BarDatum[]; format: (n: number) => string; caption: string }) {
  return (
    <div className="max-h-64 overflow-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">{caption}</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.key} className="border-b border-line last:border-0">
              <th scope="row" className="py-1.5 text-left font-medium">{d.label}</th>
              <td className="py-1.5 text-right num">{format(d.value)}</td>
              {data.some((x) => x.detail) && <td className="py-1.5 pl-3 text-right text-muted">{d.detail}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
