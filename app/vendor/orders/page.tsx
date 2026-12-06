'use client';

import { useState } from 'react';
import { limit, orderBy, where } from 'firebase/firestore';
import { ShoppingBag } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { PageHeader } from '@/components/shared/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { DataTable } from '@/components/data-table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { OrderDetailDialog } from '@/components/marketplace/order-detail';
import { orderColumns } from '@/components/marketplace/order-columns';
import { useFirestoreQuery } from '@/hooks/use-firestore-query';
import type { VendorOrder } from '@/lib/marketplace';

const TABS = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'] as const;

export default function VendorOrders() {
  const { user } = useAuth();
  const { docs, loading, error } = useFirestoreQuery<VendorOrder>('vendor_orders', [where('ownerUid', '==', user!.uid), orderBy('createdAt', 'desc'), limit(1000)], [user!.uid]);
  const [tab, setTab] = useState<string>('open');
  const [openId, setOpenId] = useState<string | null>(null);
  const count = (s: string) => docs.filter((o) => o.status === s).length;
  const rows = tab === 'all' ? docs : tab === 'open' ? docs.filter((o) => ['pending', 'processing', 'shipped'].includes(o.status)) : docs.filter((o) => o.status === tab);
  const open = docs.find((o) => o.id === openId) ?? null;

  return (
    <div className="space-y-6">
      <PageHeader title="Orders" description="Accept new orders quickly — buyers are notified at every step." />
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="open">To handle ({count('pending') + count('processing') + count('shipped')})</TabsTrigger>
          {TABS.map((s) => <TabsTrigger key={s} value={s} className="capitalize">{s === 'shipped' ? 'Dispatched' : s} ({count(s)})</TabsTrigger>)}
          <TabsTrigger value="all">All</TabsTrigger>
        </TabsList>
      </Tabs>
      <DataTable
        rows={rows} columns={orderColumns({ showVendor: false })} getId={(o) => o.id} loading={loading} error={error}
        onRowClick={(o) => setOpenId(o.id)}
        search={(o) => `${o.orderId} ${o.buyerName} ${o.buyerPhone} ${o.items?.map((i) => i.productName).join(' ')}`}
        searchPlaceholder="Order number, buyer or product"
        exportName="my-orders"
        exportColumns={[{ header: 'Order', value: (o) => o.orderId }, { header: 'Date', value: (o) => o.createdAt?.toDate?.().toISOString() ?? '' }, { header: 'Buyer', value: (o) => o.buyerName ?? '' }, { header: 'Phone', value: (o) => o.buyerPhone ?? '' }, { header: 'Address', value: (o) => o.deliveryAddress ?? '' }, { header: 'Items', value: (o) => o.items?.map((i) => `${i.quantity}× ${i.productName}`).join('; ') }, { header: 'Subtotal', value: (o) => o.subtotal }, { header: 'Commission', value: (o) => o.commission ?? 0 }, { header: 'Net', value: (o) => o.net ?? o.subtotal }, { header: 'Status', value: (o) => o.status }, { header: 'Tracking', value: (o) => o.trackingNumber ?? '' }]}
        empty={<EmptyState icon={ShoppingBag} title="No orders here" message="New orders appear instantly — keep this tab open or watch your email." />}
      />
      {open && <OrderDetailDialog order={open} mode="vendor" canAct onClose={() => setOpenId(null)} />}
    </div>
  );
}
