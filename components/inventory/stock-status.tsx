import type { StockItem } from '@/types';

export function StockStatus({ item }: { item: Pick<StockItem, 'isOut' | 'isLow' | 'expiresSoon'> }) {
  if (item.isOut) return <span className="badge-danger">Out</span>;
  if (item.expiresSoon) return <span className="badge-warn">Expires soon</span>;
  if (item.isLow) return <span className="badge-warn">Low</span>;
  return <span className="badge-ok">OK</span>;
}
