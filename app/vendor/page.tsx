'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { limit, orderBy, where } from 'firebase/firestore';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, ArrowRight, Banknote, Clock, Package, PackagePlus, ShoppingBag, Store, TrendingUp, Wallet } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useVendor } from '@/lib/vendor';
import { PageHeader } from '@/components/shared/page-header';
import { StatCard } from '@/components/stat-card';
import { StatusBadge } from '@/components/shared/status-badge';
import { OrderDetailDialog } from '@/components/marketplace/order-detail';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useFirestoreQuery } from '@/hooks/use-firestore-query';
import { ago, compactNaira, lagosDay, naira, toDate } from '@/lib/format';
import type { Product, VendorOrder } from '@/lib/marketplace';

export default function VendorDashboard() {
  const { user } = useAuth();
  const { vendor, wallet, status, commissionPercent } = useVendor();
  const uid = user!.uid;
  const since = useMemo(() => { const d = new Date(); d.setDate(d.getDate() - 29); d.setHours(0, 0, 0, 0); return d; }, []);
  const orders = useFirestoreQuery<VendorOrder>('vendor_orders', [where('ownerUid', '==', uid), orderBy('createdAt', 'desc'), limit(300)], [uid]);
  const products = useFirestoreQuery<Product>('products', [where('vendorId', '==', uid), orderBy('createdAt', 'desc')], [uid]);
  const [open, setOpen] = useState<VendorOrder | null>(null);

  const recent = orders.docs.filter((o) => (toDate(o.createdAt)?.getTime() ?? 0) >= since.getTime());
  const live30 = recent.filter((o) => o.status !== 'cancelled');
  const sales30 = live30.reduce((s, o) => s + o.subtotal, 0);
  const toAction = orders.docs.filter((o) => o.status === 'pending' || o.status === 'processing');
  const lowStock = products.docs.filter((p) => p.isActive !== false && (p.stock ?? 0) <= 3).slice(0, 5);
  const inReview = products.docs.filter((p) => p.moderationStatus === 'pending').length;

  const chart = useMemo(() => {
    const map = new Map<string, number>();
    for (let i = 0; i < 30; i++) { const d = new Date(since); d.setDate(d.getDate() + i); map.set(lagosDay(d), 0); }
    for (const o of live30) { const k = lagosDay(toDate(o.createdAt) ?? new Date()); if (map.has(k)) map.set(k, (map.get(k) ?? 0) + o.subtotal); }
    return [...map.entries()].map(([k, v]) => ({ label: new Date(k + 'T12:00:00').toLocaleDateString('en-NG', { day: 'numeric', month: 'short' }), v }));
  }, [live30, since]);

  const top = useMemo(() => {
    const m = new Map<string, { name: string; qty: number; value: number }>();
    for (const o of live30) for (const it of o.items) {
      const k = it.productId ?? it.productName ?? '?';
      const cur = m.get(k) ?? { name: it.productName ?? 'Product', qty: 0, value: 0 };
      cur.qty += it.quantity; cur.value += it.subtotal; m.set(k, cur);
    }
    return [...m.values()].sort((a, b) => b.value - a.value).slice(0, 5);
  }, [live30]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={vendor?.name}
        title="Store overview"
        description={`Felhomes takes ${commissionPercent}% when an order is delivered. Your share moves to your balance the moment you mark it delivered.`}
        action={<Button asChild><Link href="/vendor/products/new"><PackagePlus /> Add product</Link></Button>}
      />

      {status === 'suspended' && (
        <Card className="border-destructive/30 bg-destructive/5"><CardContent className="flex items-start gap-3 p-4 text-sm"><AlertTriangle className="h-5 w-5 shrink-0 text-destructive" /><div><p className="font-semibold">Your store is suspended</p><p className="text-muted-foreground">{vendor?.suspensionReason ?? 'Contact Felhomes support.'} Your products are hidden from the app. You can still complete or cancel open orders.</p></div></CardContent></Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard tone="navy" label="Available to withdraw" value={naira(wallet?.balance ?? 0)} icon={Wallet} href="/vendor/earnings" hint="Request a payout" />
        <StatCard label="On the way to you" value={naira(wallet?.pending ?? 0)} icon={Clock} hint="Released on delivery" />
        <StatCard label="Sales · 30 days" value={compactNaira(sales30)} icon={TrendingUp} hint={`${live30.length} orders`} loading={orders.loading} />
        <StatCard label="Orders to handle" value={toAction.length} icon={ShoppingBag} tone={toAction.length ? 'alert' : 'default'} href="/vendor/orders" loading={orders.loading} />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader><CardTitle>Sales · last 30 days</CardTitle><CardDescription>Order value per day (excluding cancelled)</CardDescription></CardHeader>
          <CardContent>
            {orders.loading ? <Skeleton className="h-[230px]" /> : (
              <div className="h-[230px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chart} margin={{ left: 0, right: 8, top: 8 }}>
                    <CartesianGrid vertical={false} stroke="hsl(40 24% 90%)" />
                    <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#6B7686' }} minTickGap={20} />
                    <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#6B7686' }} tickFormatter={(v) => compactNaira(v)} width={60} />
                    <Tooltip formatter={(v: number) => [naira(v), 'Sales']} contentStyle={{ borderRadius: 10, border: '1px solid hsl(40 24% 87%)', fontSize: 12 }} cursor={{ fill: 'hsl(40 30% 94%)' }} />
                    <Bar dataKey="v" fill="#1B3A5C" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Best sellers</CardTitle><CardDescription>Last 30 days</CardDescription></CardHeader>
          <CardContent className="space-y-3">
            {top.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">No sales yet. Great photos and fair prices help.</p> : top.map((t, i) => (
              <div key={t.name + i} className="flex items-center gap-3">
                <span className="flex h-7 w-7 items-center justify-center rounded-md bg-navy-soft text-xs font-bold text-navy">{i + 1}</span>
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{t.name}</p><p className="text-xs text-muted-foreground">{t.qty} sold</p></div>
                <span className="text-sm font-semibold tabular">{compactNaira(t.value)}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="flex-row items-start justify-between space-y-0">
            <div><CardTitle>Needs your attention</CardTitle><CardDescription>New and in-progress orders</CardDescription></div>
            <Link href="/vendor/orders" className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">All orders <ArrowRight className="h-3 w-3" /></Link>
          </CardHeader>
          <CardContent>
            {orders.loading ? <Skeleton className="h-32" /> : toAction.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">You&apos;re all caught up.</p>
            ) : (
              <div className="divide-y">
                {toAction.slice(0, 6).map((o) => (
                  <button key={o.id} onClick={() => setOpen(o)} className="flex w-full items-center gap-3 py-3 text-left hover:bg-secondary/40">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gold-soft text-gold-dark"><ShoppingBag className="h-4 w-4" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{o.buyerName || 'Felhomes member'} · {o.itemCount ?? o.items.length} item{(o.itemCount ?? o.items.length) === 1 ? '' : 's'}</span>
                      <span className="block truncate text-xs text-muted-foreground">{o.items.map((i) => i.productName).join(', ')}</span>
                    </span>
                    <span className="text-right">
                      <span className="block text-sm font-semibold tabular">{naira(o.subtotal)}</span>
                      <span className="text-[11px] text-muted-foreground">{ago(o.createdAt)}</span>
                    </span>
                    <StatusBadge status={o.status} />
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Catalogue</CardTitle><CardDescription>{products.docs.length} products{inReview ? ` · ${inReview} in review` : ''}</CardDescription></CardHeader>
          <CardContent className="space-y-3">
            {products.docs.length === 0 && !products.loading ? (
              <div className="py-6 text-center">
                <Store className="mx-auto h-8 w-8 text-muted-foreground" />
                <p className="mt-2 text-sm font-semibold">Add your first product</p>
                <p className="text-xs text-muted-foreground">Stores with 10+ products get far more orders.</p>
                <Button asChild size="sm" className="mt-3"><Link href="/vendor/products/new"><PackagePlus /> Add product</Link></Button>
              </div>
            ) : lowStock.length > 0 ? (
              <>
                <p className="text-xs font-bold uppercase tracking-wider text-warning">Running low</p>
                {lowStock.map((p) => (
                  <Link key={p.id} href={`/vendor/products/${p.id}`} className="flex items-center gap-3 rounded-lg p-1 hover:bg-secondary">
                    {p.imageUrls?.[0]
                      // eslint-disable-next-line @next/next/no-img-element
                      ? <img src={p.imageUrls[0]} alt="" className="h-9 w-9 rounded-md border object-cover" />
                      : <span className="flex h-9 w-9 items-center justify-center rounded-md bg-secondary"><Package className="h-4 w-4" /></span>}
                    <span className="min-w-0 flex-1 truncate text-sm">{p.name}</span>
                    <span className={(p.stock ?? 0) === 0 ? 'text-xs font-bold text-destructive' : 'text-xs font-semibold text-warning'}>{p.stock ?? 0} left</span>
                  </Link>
                ))}
              </>
            ) : <p className="py-6 text-center text-sm text-muted-foreground">Stock levels look healthy.</p>}
            <div className="flex gap-2 border-t pt-3">
              <Button asChild variant="outline" size="sm" className="flex-1"><Link href="/vendor/products">Manage products</Link></Button>
              <Button asChild variant="outline" size="sm" className="flex-1"><Link href="/vendor/earnings"><Banknote /> Payouts</Link></Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <OrderDetailDialog order={open} onClose={() => setOpen(null)} mode="vendor" canAct={status === 'active' || status === 'suspended'} />
    </div>
  );
}
