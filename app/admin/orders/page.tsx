'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { limit, orderBy, where } from 'firebase/firestore';
import { ShoppingBag } from 'lucide-react';
import { PageHeader } from '@/components/shared/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { DataTable } from '@/components/data-table';
import { StatCard } from '@/components/stat-card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { OrderDetailDialog } from '@/components/marketplace/order-detail';
import { orderColumns } from '@/components/marketplace/order-columns';
import { useFirestoreQuery } from '@/hooks/use-firestore-query';
import { useAuth } from '@/lib/auth';
import { compactNaira, toDate } from '@/lib/format';
import type { VendorOrder } from '@/lib/marketplace';

function OrdersInner() {
  const params = useSearchParams();
  const { can } = useAuth();
  const [tab, setTab] = useState(params.get('status') ?? 'all');
  const [open, setOpen] = useState<VendorOrder | null>(null);
  const constraints = tab === 'all'
    ? [orderBy('createdAt', 'desc'), limit(1000)]
    : [where('status', '==', tab), orderBy('createdAt', 'desc'), limit(1000)];
  const { docs, loading, error } = useFirestoreQuery<VendorOrder>('vendor_orders', constraints, [tab]);
  const live = docs.filter((o) => o.status !== 'cancelled');
  const gmv = live.reduce((s, o) => s + o.subtotal, 0);
  const commission = docs.filter((o) => o.status === 'delivered').reduce((s, o) => s + (o.commission ?? 0), 0);
  const stale = docs.filter((o) => o.status === 'pending' && Date.now() - (toDate(o.createdAt)?.getTime() ?? Date.now()) > 2 * 86400000).length;

  return (
    <div className="space-y-6">
      <PageHeader title="Marketplace orders" description="Each buyer order is split per vendor. Vendors fulfil from their portal; you can step in or cancel with an automatic refund." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Orders shown" value={docs.length} icon={ShoppingBag} loading={loading} />
        <StatCard label="Order value" value={compactNaira(gmv)} hint="excl. cancelled" loading={loading} />
        <StatCard label="Commission earned" value={compactNaira(commission)} hint="delivered orders" loading={loading} />
        <StatCard label="Pending 2+ days" value={stale} tone={stale ? 'alert' : 'default'} hint="vendor hasn’t accepted" loading={loading} />
      </div>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          {['all', 'pending', 'processing', 'shipped', 'delivered', 'cancelled'].map((s) => (
            <TabsTrigger key={s} value={s}>{s === 'all' ? 'All' : s[0].toUpperCase() + s.slice(1)}</TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <DataTable
        rows={docs}
        columns={orderColumns({ showVendor: true })}
        getId={(o) => o.id}
        loading={loading}
        error={error}
        onRowClick={setOpen}
        search={(o) => `${o.orderId} ${o.vendorName} ${o.buyerName} ${o.buyerPhone} ${o.items.map((i) => i.productName).join(' ')}`}
        searchPlaceholder="Order, vendor, buyer, product"
        initialSort={{ key: 'created', dir: 'desc' }}
        exportName={`felhomes-orders-${tab}`}
        canExport={can('reports.export')}
        exportColumns={[
          { header: 'Order', value: (o) => o.orderId }, { header: 'Vendor', value: (o) => o.vendorName },
          { header: 'Buyer', value: (o) => o.buyerName }, { header: 'Phone', value: (o) => o.buyerPhone },
          { header: 'Address', value: (o) => o.deliveryAddress }, { header: 'Items', value: (o) => o.items.map((i) => `${i.quantity}x ${i.productName}`).join('; ') },
          { header: 'Value', value: (o) => o.subtotal }, { header: 'Commission', value: (o) => o.commission }, { header: 'Vendor net', value: (o) => o.net },
          { header: 'Status', value: (o) => o.status }, { header: 'Placed', value: (o) => toDate(o.createdAt)?.toISOString() },
        ]}
        empty={<EmptyState icon={ShoppingBag} title="No orders" message="Marketplace orders from the app appear here." />}
      />
      <OrderDetailDialog order={open} onClose={() => setOpen(null)} mode="admin" canAct={can('orders.manage')} />
    </div>
  );
}

export default function OrdersPage() {
  return <Suspense><OrdersInner /></Suspense>;
}
