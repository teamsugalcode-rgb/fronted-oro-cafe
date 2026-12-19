import type { Order } from '@/types';
import { BAR_STATUS_LABEL } from '@/lib/utils';

export function PaymentBadge({ status }: { status: Order['paymentStatus'] }) {
  if (status === 'PAID') return <span className="badge-ok">Paid</span>;
  if (status === 'VOIDED') return <span className="badge-danger">Voided</span>;
  return <span className="badge-warn">Unpaid</span>;
}

export function BarBadge({ status }: { status: Order['barStatus'] }) {
  if (status === 'SERVED') return <span className="badge-muted">Served</span>;
  if (status === 'READY') return <span className="badge-ok">Ready</span>;
  if (status === 'NOT_SENT') return <span className="badge-muted">Not sent</span>;
  return <span className="badge-warn">{BAR_STATUS_LABEL[status]}</span>;
}
