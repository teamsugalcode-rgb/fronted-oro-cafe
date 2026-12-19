import { MapPin, Phone, StickyNote } from 'lucide-react';
import type { Order } from '@/types';

/** Who to call and where to deliver, for orders placed online. Renders nothing for other orders. */
export function OnlineCustomer({ order, className = '' }: { order: Pick<Order, 'source' | 'type' | 'customerName' | 'customerPhone' | 'deliveryAddress' | 'notes'>; className?: string }) {
  if (order.source !== 'ONLINE') return null;
  return (
    <div className={`space-y-1.5 rounded-xl border border-line bg-white p-4 text-sm ${className}`}>
      <p className="font-semibold">
        Online {order.type === 'DELIVERY' ? 'delivery' : 'pick up'} · {order.customerName || 'Customer'}
      </p>
      {order.customerPhone && (
        <p className="flex items-center gap-2">
          <Phone className="h-4 w-4 shrink-0 text-muted" aria-hidden />
          <a href={`tel:${order.customerPhone}`} className="font-medium text-brand-600 hover:underline num">
            {order.customerPhone}
          </a>
        </p>
      )}
      {order.deliveryAddress && (
        <p className="flex items-start gap-2">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden />
          <span className="whitespace-pre-line">{order.deliveryAddress}</span>
        </p>
      )}
      {order.notes && (
        <p className="flex items-start gap-2 text-muted">
          <StickyNote className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>{order.notes}</span>
        </p>
      )}
    </div>
  );
}
