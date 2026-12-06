'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { doc, limit, orderBy, updateDoc, where } from 'firebase/firestore';
import { ArrowLeft, Ban, CheckCircle2, ExternalLink, Mail, MapPin, Phone, RotateCcw, Star, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { db } from '@/lib/firebase';
import { StatusBadge } from '@/components/shared/status-badge';
import { ValidationWarningDialog } from '@/components/shared/validation-warning-dialog';
import { DataTable } from '@/components/data-table';
import { StatCard } from '@/components/stat-card';
import { VendorAvatar } from '@/components/vendor-avatar';
import { OrderDetailDialog } from '@/components/marketplace/order-detail';
import { orderColumns } from '@/components/marketplace/order-columns';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Skeleton } from '@/components/ui/skeleton';
import { useFirestoreDoc, useFirestoreQuery } from '@/hooks/use-firestore-query';
import { useAuth } from '@/lib/auth';
import { callFn } from '@/lib/functions';
import { compactNaira, date, dateTime, naira, toDate } from '@/lib/format';
import { categoryLabel, type Product, type Vendor, type VendorOrder, type VendorPayout, type VendorPrivate, type VendorWallet } from '@/lib/marketplace';

export default function VendorDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { can } = useAuth();
  const { data: v, loading } = useFirestoreDoc<Vendor>(`vendors/${id}`);
  const { data: priv } = useFirestoreDoc<VendorPrivate>(can('vendors.view') ? `vendor_private/${id}` : null);
  const { data: wallet } = useFirestoreDoc<VendorWallet>(`vendor_wallets/${id}`);
  const products = useFirestoreQuery<Product>('products', [where('vendorId', '==', id), orderBy('createdAt', 'desc')], [id]);
  const orders = useFirestoreQuery<VendorOrder>('vendor_orders', [where('vendorId', '==', id), orderBy('createdAt', 'desc'), limit(500)], [id], can('orders.view'));
  const payouts = useFirestoreQuery<VendorPayout>('vendor_payouts', [where('vendorId', '==', id), orderBy('createdAt', 'desc'), limit(200)], [id], can('payouts.view'));

  const [dialog, setDialog] = useState<'approve' | 'reject' | 'suspend' | 'reactivate' | null>(null);
  const [reason, setReason] = useState('');
  const [waive, setWaive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [order, setOrder] = useState<VendorOrder | null>(null);
  const [commission, setCommission] = useState<string>('');

  if (loading) return <div className="space-y-4"><Skeleton className="h-28 w-full" /><Skeleton className="h-64 w-full" /></div>;
  if (!v) return <p className="py-20 text-center text-muted-foreground">Vendor not found. <Link href="/admin/vendors" className="text-primary">Back to vendors</Link></p>;
  const status = v.status ?? (v.isActive === false ? 'suspended' : 'active');

  async function act() {
    if (!dialog) return;
    setBusy(true);
    try {
      if (dialog === 'approve' || dialog === 'reject') {
        await callFn('adminReviewVendor', { vendorId: id, decision: dialog, reason: reason.trim(), waiveFee: waive });
      } else {
        await callFn('adminSetVendorStatus', { vendorId: id, status: dialog === 'suspend' ? 'suspended' : 'active', reason: reason.trim() });
      }
      toast.success({ approve: 'Vendor approved', reject: 'Application rejected', suspend: 'Store suspended and products hidden', reactivate: 'Store reactivated' }[dialog]);
      setDialog(null); setReason(''); setWaive(false);
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }

  async function toggleFeatured() {
    try {
      await updateDoc(doc(db, 'vendors', id), { isFeatured: !v!.isFeatured });
      toast.success(v!.isFeatured ? 'Removed from featured' : 'Featured in the app');
    } catch (e: any) { toast.error(e.message); }
  }

  async function saveCommission() {
    const n = commission === '' ? null : Number(commission);
    if (n !== null && (!(n >= 0) || n > 50)) return toast.error('Enter a percentage between 0 and 50, or leave blank for the default.');
    try {
      await updateDoc(doc(db, 'vendors', id), { commissionPercent: n });
      toast.success(n === null ? 'Using the platform default commission' : `Commission set to ${n}% for new orders`);
    } catch (e: any) { toast.error(e.message); }
  }

  return (
    <div className="space-y-6">
      <Link href="/admin/vendors" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Vendors</Link>

      <Card className="overflow-hidden">
        {v.coverUrl
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={v.coverUrl} alt="" className="h-36 w-full object-cover" />
          : <div className="h-20 bg-gradient-to-r from-navy to-navy-deep" />}
        <CardContent className="flex flex-wrap items-end gap-4 p-5">
          <div className="-mt-12 rounded-xl border-4 border-card"><VendorAvatar v={v} size={72} /></div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-serif text-2xl font-semibold">{v.name}</h1>
              <StatusBadge status={status} />
              {v.isFeatured && <StatusBadge status="featured" />}
            </div>
            <p className="text-sm text-muted-foreground">{v.tagline || categoryLabel(v.category)}{v.location && <> · <MapPin className="inline h-3 w-3" /> {v.location}</>}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {status === 'pending_review' && can('vendors.review') && <>
              <Button variant="outline" onClick={() => setDialog('reject')}><XCircle /> Reject</Button>
              <Button variant="success" onClick={() => setDialog('approve')}><CheckCircle2 /> Approve</Button>
            </>}
            {(status === 'pending_payment' || status === 'rejected') && can('vendors.review') && <Button variant="outline" onClick={() => setDialog('approve')}><CheckCircle2 /> Approve anyway</Button>}
            {status === 'active' && can('vendors.manage') && <>
              <Button variant="outline" onClick={toggleFeatured}><Star /> {v.isFeatured ? 'Unfeature' : 'Feature'}</Button>
              <Button variant="outline" onClick={() => setDialog('suspend')}><Ban /> Suspend</Button>
            </>}
            {status === 'suspended' && can('vendors.manage') && <Button onClick={() => setDialog('reactivate')}><RotateCcw /> Reactivate</Button>}
          </div>
        </CardContent>
        {(v.rejectionReason && status === 'rejected') || (v.suspensionReason && status === 'suspended') ? (
          <p className="mx-5 mb-5 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{status === 'rejected' ? `Rejected: ${v.rejectionReason}` : `Suspended: ${v.suspensionReason}`}</p>
        ) : null}
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Lifetime sales" value={compactNaira(wallet?.lifetimeSales ?? 0)} hint={`${wallet?.orderCount ?? 0} orders`} />
        <StatCard label="Available balance" value={naira(wallet?.balance ?? 0)} hint="can request payout" />
        <StatCard label="In escrow" value={naira(wallet?.pending ?? 0)} hint="undelivered orders" />
        <StatCard label="Payout pending" value={naira(wallet?.payoutPending ?? 0)} />
        <StatCard label="Commission earned" value={naira(wallet?.lifetimeCommission ?? 0)} hint="by Felhomes" />
      </div>

      <Tabs defaultValue="profile">
        <TabsList>
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="products">Products ({products.docs.length})</TabsTrigger>
          {can('orders.view') && <TabsTrigger value="orders">Orders ({orders.docs.length})</TabsTrigger>}
          {can('payouts.view') && <TabsTrigger value="payouts">Payouts ({payouts.docs.length})</TabsTrigger>}
        </TabsList>

        <TabsContent value="profile" className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>About</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p className="whitespace-pre-line text-muted-foreground">{v.description || 'No description yet.'}</p>
              <dl className="grid grid-cols-[140px_1fr] gap-y-2">
                <dt className="text-muted-foreground">Category</dt><dd>{categoryLabel(v.category)}</dd>
                <dt className="text-muted-foreground">Joined</dt><dd>{date(v.createdAt)}</dd>
                <dt className="text-muted-foreground">Approved</dt><dd>{date(v.approvedAt)}</dd>
                <dt className="text-muted-foreground">Onboarding fee</dt>
                <dd>{v.onboardingFeePaid ? <span className="font-semibold text-success">{naira(v.onboardingFeeAmount)} paid {v.onboardingPaidAt ? `· ${dateTime(v.onboardingPaidAt)}` : ''}</span> : v.onboardingFeeWaived ? 'Waived' : 'Not paid'}</dd>
                <dt className="text-muted-foreground">Portal owner</dt><dd className="font-mono text-xs">{v.ownerUid ?? 'None (no portal access)'}</dd>
              </dl>
              {can('vendors.manage') && (
                <div className="space-y-2 border-t pt-3">
                  <Label>Commission override (%)</Label>
                  <div className="flex gap-2">
                    <Input inputMode="decimal" placeholder={`Default (Settings)${v.commissionPercent != null ? ` — now ${v.commissionPercent}%` : ''}`} value={commission} onChange={(e) => setCommission(e.target.value.replace(/[^\d.]/g, ''))} />
                    <Button variant="outline" onClick={saveCommission}>Save</Button>
                  </div>
                  <p className="text-xs text-muted-foreground">Applies to new orders only. Leave blank for the platform default.</p>
                </div>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Contact, KYC & payout account</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-sm">
              {!priv ? <p className="text-muted-foreground">The vendor hasn&apos;t added private details yet.</p> : (
                <dl className="grid grid-cols-[140px_1fr] gap-y-2">
                  <dt className="text-muted-foreground">Contact</dt><dd>{priv.contactName || '—'}</dd>
                  <dt className="text-muted-foreground">Email</dt><dd>{priv.email ? <a className="inline-flex items-center gap-1 text-primary" href={`mailto:${priv.email}`}><Mail className="h-3 w-3" />{priv.email}</a> : '—'}</dd>
                  <dt className="text-muted-foreground">Phone</dt><dd>{priv.phone ? <a className="inline-flex items-center gap-1 text-primary" href={`tel:${priv.phone}`}><Phone className="h-3 w-3" />{priv.phone}</a> : '—'}</dd>
                  <dt className="text-muted-foreground">Address</dt><dd>{priv.businessAddress || '—'}</dd>
                  <dt className="text-muted-foreground">CAC number</dt><dd className="font-mono">{priv.cacNumber || '—'}</dd>
                  <dt className="text-muted-foreground">Documents</dt>
                  <dd className="flex flex-wrap gap-3">
                    {priv.cacDocUrl ? <a href={priv.cacDocUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary">CAC certificate <ExternalLink className="h-3 w-3" /></a> : <span className="text-muted-foreground">No CAC doc</span>}
                    {priv.idDocUrl ? <a href={priv.idDocUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary">Owner ID <ExternalLink className="h-3 w-3" /></a> : <span className="text-muted-foreground">No ID</span>}
                  </dd>
                  <dt className="text-muted-foreground">Payout account</dt>
                  <dd>{priv.accountNumber ? <>{priv.accountName}<br /><span className="font-mono">{priv.accountNumber}</span> · {priv.bankName}</> : 'Not set'}</dd>
                </dl>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="products">
          <DataTable
            rows={products.docs}
            getId={(p) => p.id}
            loading={products.loading}
            search={(p) => `${p.name} ${p.sku}`}
            columns={[
              { key: 'name', header: 'Product', sortValue: (p) => p.name ?? '', cell: (p) => <span className="font-semibold">{p.name}</span> },
              { key: 'price', header: 'Price', align: 'right', sortValue: (p) => p.price ?? 0, cell: (p) => naira(p.price) },
              { key: 'stock', header: 'Stock', align: 'right', sortValue: (p) => p.stock ?? 0, cell: (p) => p.stock ?? 0 },
              { key: 'sold', header: 'Sold', align: 'right', sortValue: (p) => p.soldCount ?? 0, cell: (p) => p.soldCount ?? 0 },
              { key: 'st', header: 'Status', cell: (p) => <StatusBadge status={p.moderationStatus === 'pending' ? 'pending' : p.isActive === false ? 'archived' : 'active'} /> },
            ]}
          />
          <p className="mt-2 text-xs text-muted-foreground">Moderate products from the <Link href="/admin/products" className="text-primary">Products</Link> page.</p>
        </TabsContent>

        <TabsContent value="orders">
          <DataTable rows={orders.docs} columns={orderColumns({ showVendor: false })} getId={(o) => o.id} loading={orders.loading} error={orders.error} onRowClick={setOrder} search={(o) => `${o.orderId} ${o.buyerName}`} initialSort={{ key: 'created', dir: 'desc' }} />
        </TabsContent>

        <TabsContent value="payouts">
          <DataTable
            rows={payouts.docs} getId={(p) => p.id} loading={payouts.loading} error={payouts.error}
            columns={[
              { key: 'amt', header: 'Amount', sortValue: (p) => p.amount, cell: (p) => <span className="font-semibold">{naira(p.amount, true)}</span> },
              { key: 'acct', header: 'Account', cell: (p) => <span className="text-xs">{p.accountName} · {p.accountNumber} · {p.bankName}</span> },
              { key: 'st', header: 'Status', cell: (p) => <StatusBadge status={p.status} /> },
              { key: 'dt', header: 'Requested', sortValue: (p) => toDate(p.createdAt)?.getTime() ?? 0, cell: (p) => <span className="text-xs text-muted-foreground">{dateTime(p.createdAt)}</span> },
            ]}
          />
        </TabsContent>
      </Tabs>

      <OrderDetailDialog order={order} onClose={() => setOrder(null)} mode="admin" canAct={can('orders.manage')} />

      <ValidationWarningDialog
        open={!!dialog} onOpenChange={(o) => !o && setDialog(null)}
        title={{ approve: `Approve ${v.name}?`, reject: `Reject ${v.name}?`, suspend: `Suspend ${v.name}?`, reactivate: `Reactivate ${v.name}?` }[dialog ?? 'approve']}
        description={{
          approve: 'The store goes live in the app and the vendor can list products.',
          reject: 'The vendor sees your reason and can resubmit after fixing their details.',
          suspend: 'The store and all its products disappear from the app. Open orders can still be fulfilled or cancelled.',
          reactivate: 'The store and products hidden by the suspension come back.',
        }[dialog ?? 'approve']}
        confirmLabel={{ approve: 'Approve', reject: 'Reject', suspend: 'Suspend', reactivate: 'Reactivate' }[dialog ?? 'approve']}
        confirmVariant={dialog === 'reject' || dialog === 'suspend' ? 'destructive' : 'success'}
        loading={busy}
        confirmDisabled={(dialog === 'reject' || dialog === 'suspend') && reason.trim().length < 3}
        onConfirm={act}
      >
        {(dialog === 'reject' || dialog === 'suspend') && <div className="space-y-2"><Label>Reason (shown to the vendor)</Label><Textarea value={reason} onChange={(e) => setReason(e.target.value)} /></div>}
        {dialog === 'approve' && !v.onboardingFeePaid && <label className="flex items-start gap-2 text-sm"><Checkbox checked={waive} onCheckedChange={(x) => setWaive(!!x)} className="mt-0.5" />The onboarding fee hasn&apos;t been paid. Waive it.</label>}
      </ValidationWarningDialog>
    </div>
  );
}
