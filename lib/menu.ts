import type { ModifierStockRule } from '@/types';
import { formatNumber } from './utils';

/** "Fresh milk +80 ml (if in recipe)" / "Swap Fresh milk → Oat milk, same qty" */
export function describeRule(r: ModifierStockRule) {
  if (r.type === 'SWAP') return `Swap ${r.swapFrom?.name} → ${r.stockItem.name}, same qty`;
  const q = Number(r.quantity);
  return `${r.stockItem.name} ${q > 0 ? '+' : '−'}${formatNumber(Math.abs(q), 3)} ${r.stockItem.unit}${r.onlyIfUsed ? ' (if in recipe)' : ''}`;
}
