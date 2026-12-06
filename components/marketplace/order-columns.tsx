'use client';

import type { Column } from '@/components/data-table';
import { StatusBadge } from '@/components/shared/status-badge';
import { ago, dateTime, naira, toDate } from '@/lib/format';
import type { VendorOrder } from '@/lib/marketplace';

export function orderColumns(opts: { showVendor: boolean }): Column<VendorOrder>[] {
  return [
    {
      key: 'order', header: 'Order', sortValue: (o) => o.orderId,
      cell: (o) => (
        <div className="min-w-0">
          <p className="font-mono text-xs font-semibold">#{o.orderId.slice(0, 8).toUpperCase()}</p>
          <p className="truncate text-xs text-muted-foreground">{o.itemCount ?? o.items.length} item{(o.itemCount ?? o.items.length) === 1 ? '' : 's'} · {o.items[0]?.productName}{o.items.length > 1 ? ` +${o.items.length - 1}` : ''}</p>
        </div>
      ),
      csv: (o) => o.orderId,
    },
    ...(opts.showVendor ? [{ key: 'vendor', header: 'Vendor', sortValue: (o: VendorOrder) => o.vendorName ?? '', cell: (o: VendorOrder) => <span className="font-medium">{o.vendorName}</span> }] : []),
    {
      key: 'buyer', header: 'Buyer', hideBelow: 'md', sortValue: (o) => o.buyerName ?? '',
      cell: (o) => (
        <div className="min-w-0">
          <p className="truncate text-sm">{o.buyerName || '—'}</p>
          <p className="truncate text-xs text-muted-foreground">{o.buyerPhone}</p>
        </div>
      ),
    },
    { key: 'total', header: 'Value', align: 'right', sortValue: (o) => o.subtotal, cell: (o) => <span className="font-semibold">{naira(o.subtotal)}</span> },
    { key: 'net', header: 'Vendor gets', align: 'right', hideBelow: 'lg', sortValue: (o) => o.net ?? 0, cell: (o) => <span className="text-muted-foreground">{naira(o.net)}</span> },
    { key: 'status', header: 'Status', sortValue: (o) => o.status, cell: (o) => <StatusBadge status={o.status} /> },
    {
      key: 'created', header: 'Placed', hideBelow: 'sm', sortValue: (o) => toDate(o.createdAt)?.getTime() ?? 0,
      cell: (o) => <span className="text-xs text-muted-foreground" title={dateTime(o.createdAt)}>{ago(o.createdAt)}</span>,
      csv: (o) => toDate(o.createdAt)?.toISOString(),
    },
  ];
}
