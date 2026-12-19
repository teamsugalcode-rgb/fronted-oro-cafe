'use client';

import { useMemo, useState } from 'react';
import { cn, formatDelta } from '@/lib/utils';

export type PickerGroup = {
  id: string;
  name: string;
  selection: 'SINGLE' | 'MULTIPLE';
  required: boolean;
  modifiers: Array<{ id: string; name: string; priceDelta: number | string; isDefault: boolean }>;
};

/** Default picks: each single-choice group's default option. */
export function defaultSelection(groups: PickerGroup[]): string[] {
  return groups.flatMap((g) =>
    g.selection === 'SINGLE' ? g.modifiers.filter((m) => m.isDefault).slice(0, 1).map((m) => m.id) : [],
  );
}

export function useOptionState(groups: PickerGroup[], basePrice: number) {
  const [selected, setSelected] = useState<string[]>(() => defaultSelection(groups));

  const toggle = (group: PickerGroup, modifierId: string) => {
    setSelected((cur) => {
      const has = cur.includes(modifierId);
      if (group.selection === 'MULTIPLE') return has ? cur.filter((id) => id !== modifierId) : [...cur, modifierId];
      const others = cur.filter((id) => !group.modifiers.some((m) => m.id === id));
      if (has) return group.required ? cur : others;
      return [...others, modifierId];
    });
  };

  const chosen = useMemo(
    () => groups.flatMap((g) => g.modifiers.filter((m) => selected.includes(m.id))),
    [groups, selected],
  );
  const unitPrice = basePrice + chosen.reduce((s, m) => s + Number(m.priceDelta), 0);
  const missing = groups.filter((g) => g.required && !g.modifiers.some((m) => selected.includes(m.id)));

  return {
    selected,
    toggle,
    unitPrice,
    missing,
    /** Names shown on tickets, skipping the plain defaults (12oz, Hot, Fresh milk, 100%). */
    names: chosen.filter((m) => !m.isDefault).map((m) => m.name),
    allNames: chosen.map((m) => m.name),
  };
}

export function OptionPicker({
  groups,
  selected,
  onToggle,
  size = 'md',
}: {
  groups: PickerGroup[];
  selected: string[];
  onToggle: (group: PickerGroup, modifierId: string) => void;
  size?: 'md' | 'lg';
}) {
  return (
    <div className={cn('space-y-5', size === 'lg' && 'space-y-8')}>
      {groups.map((g) => (
        <fieldset key={g.id}>
          <legend className={cn('mb-2 font-semibold', size === 'lg' ? 'text-2xl mb-3' : 'text-sm')}>
            {g.name}
            {g.selection === 'MULTIPLE' && <span className="font-normal text-muted"> · choose any</span>}
          </legend>
          <div className={cn('flex flex-wrap', size === 'lg' ? 'gap-3' : 'gap-2')}>
            {g.modifiers.map((m) => {
              const on = selected.includes(m.id);
              const delta = formatDelta(m.priceDelta);
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => onToggle(g, m.id)}
                  className={cn(
                    on ? 'chip-on' : 'chip-off',
                    size === 'lg' && 'min-h-[72px] px-7 text-xl',
                  )}
                >
                  {m.name}
                  {delta && <span className={cn('ml-1.5 font-medium', on ? 'text-white/80' : 'text-muted')}>{delta}</span>}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}
    </div>
  );
}
