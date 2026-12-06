'use client';

import { Suspense, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { orderBy } from 'firebase/firestore';
import { CheckCircle2, Copy, Plus, Store, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/page-header';
import { StatusBadge } from '@/components/shared/status-badge';
import { EmptyState } from '@/components/shared/empty-state';
import { ValidationWarningDialog } from '@/components/shared/validation-warning-dialog';
import { DataTable, type Column } from '@/components/data-table';
import { StatCard } from '@/components/stat-card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useFirestoreQuery } from '@/hooks/use-firestore-query';
import { useAuth } from '@/lib/auth';
import { callFn } from '@/lib/functions';
import { compactNaira, date, naira, toDate } from '@/lib/format';
import { VENDOR_CATEGORIES, categoryLabel, type Vendor, type VendorWallet } from '@/lib/marketplace';
import { VendorAvatar } from '@/components/vendor-avatar';

const TABS = [
  { v: 'active', label: 'Live' },
  { v: 'pending_review', label: 'In review' },
  { v: 'pending_payment', label: 'Awaiting fee' },
  { v: 'suspended', label: 'Suspended' },
  { v: 'rejected', label: 'Rejected' },
  { v: 'all', label: 'All' },
];

function VendorsInner() {
  const router = useRouter();
  const params = useSearchParams();
  const { can } = useAuth();
  const [tab, setTab] = useState(params.get('tab') === 'review' ? 'pending_review' : 'active');
  const vendors = useFirestoreQuery<Vendor>('vendors', [orderBy('createdAt', 'desc')]);
  const wallets = useFirestoreQuery<VendorWallet>('vendor_wallets', [], [], can('vendors.view'));
  const walletMap = useMemo(() => new Map(wallets.docs.map((w) => [w.id, w])), [wallets.docs]);

  const status = (v: Vendor) => v.status ?? (v.isActive === false ? 'suspended' : 'active');
  const rows = vendors.docs.filter((v) => tab === 'all' || status(v) === tab);
  const count = (s: string) => vendors.docs.filter((v) => status(v) === s).length;

  const [review, setReview] = useState<{ v: Vendor; decision: 'approve' | 'reject' } | null>(null);
  const [reason, setReason] = useState('');
  const [waive, setWaive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: '', category: 'buildingMaterials', location: '', contactName: '', ownerEmail: '', phone: '', offlineFeeAmount: '' });
  const [link, setLink] = useState<string | null>(null);

  async function doReview() {
    if (!review) return;
    setBusy(true);
    try {
      await callFn('adminReviewVendor', { vendorId: review.v.id, decision: review.decision, reason: reason.trim(), waiveFee: waive });
      toast.success(review.decision === 'approve' ? `${review.v.name} is live on the marketplace` : 'Application rejected');
      setReview(null); setReason(''); setWaive(false);
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }

  async function addVendor() {
    setBusy(true);
    try {
      const r = await callFn<{ vendorId: string; resetLink: string | null }>('adminCreateVendor', { ...form, offlineFeeAmount: Number(form.offlineFeeAmount) || 0 });
      toast.success('Vendor added');
      setAdding(false);
      setForm({ name: '', category: 'buildingMaterials', location: '', contactName: '', ownerEmail: '', phone: '', offlineFeeAmount: '' });
      if (r.resetLink) setLink(r.resetLink); else router.push(`/admin/vendors/${r.vendorId}`);
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }

  const liveSales = vendors.docs.reduce((s, v) => s + (walletMap.get(v.id)?.lifetimeSales ?? 0), 0);
  const feesCollected = vendors.docs.reduce((s, v) => s + (v.onboardingFeePaid ? v.onboardingFeeAmount ?? 0 : 0), 0);

  const columns: Column<Vendor>[] = [
    {
      key: 'name', header: 'Store', sortValue: (v) => v.name ?? '',
      cell: (v) => (
        <div className="flex items-center gap-3">
          <VendorAvatar v={v} />
          <div className="min-w-0">
            <p className="truncate font-semibold">{v.name || 'Untitled store'}{v.isFeatured && <span className="ml-1.5 text-[10px] font-bold uppercase text-gold-dark">Featured</span>}</p>
            <p className="truncate text-xs text-muted-foreground">{categoryLabel(v.category)}{v.location ? ` · ${v.location}` : ''}</p>
          </div>
        </div>
      ),
    },
    { key: 'status', header: 'Status', sortValue: status, cell: (v) => <StatusBadge status={status(v)} /> },
    {
      key: 'fee', header: 'Onboarding', hideBelow: 'md', sortValue: (v) => (v.onboardingFeePaid ? 2 : v.onboardingFeeWaived ? 1 : 0),
      cell: (v) => <span className="text-xs">{v.onboardingFeePaid ? <span className="font-semibold text-success">Paid {naira(v.onboardingFeeAmount)}</span> : v.onboardingFeeWaived ? 'Waived' : <span className="text-muted-foreground">Unpaid</span>}</span>,
    },
    { key: 'products', header: 'Products', align: 'right', hideBelow: 'sm', sortValue: (v) => v.productCount ?? 0, cell: (v) => v.productCount ?? 0 },
    { key: 'sales', header: 'Sales', align: 'right', sortValue: (v) => walletMap.get(v.id)?.lifetimeSales ?? 0, cell: (v) => compactNaira(walletMap.get(v.id)?.lifetimeSales ?? 0) },
    { key: 'joined', header: 'Joined', hideBelow: 'lg', sortValue: (v) => toDate(v.createdAt)?.getTime() ?? 0, cell: (v) => <span className="text-xs text-muted-foreground">{date(v.createdAt)}</span> },
    {
      key: 'act', header: '', align: 'right',
      cell: (v) => status(v) === 'pending_review' && can('vendors.review') ? (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <Button size="sm" variant="outline" onClick={() => setReview({ v, decision: 'reject' })}><XCircle /></Button>
          <Button size="sm" variant="success" onClick={() => setReview({ v, decision: 'approve' })}><CheckCircle2 /> Approve</Button>
        </div>
      ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Vendors"
        description="Vendors apply and pay the onboarding fee in the vendor portal, then wait here for review. You can also add a vendor directly."
        action={can('vendors.manage') && <Button onClick={() => setAdding(true)}><Plus /> Add vendor</Button>}
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Live vendors" value={count('active')} icon={Store} loading={vendors.loading} />
        <StatCard label="Waiting for review" value={count('pending_review')} tone={count('pending_review') ? 'alert' : 'default'} loading={vendors.loading} hint="Fee paid" />
        <StatCard label="Lifetime vendor sales" value={compactNaira(liveSales)} loading={wallets.loading} />
        <StatCard label="Onboarding fees collected" value={compactNaira(feesCollected)} loading={vendors.loading} />
      </div>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>{TABS.map((t) => <TabsTrigger key={t.v} value={t.v}>{t.label}{t.v !== 'all' && <span className="ml-1 rounded bg-secondary px-1 text-[10px] tabular">{count(t.v)}</span>}</TabsTrigger>)}</TabsList>
      </Tabs>
      <DataTable
        rows={rows}
        columns={columns}
        getId={(v) => v.id}
        loading={vendors.loading}
        error={vendors.error}
        onRowClick={(v) => router.push(`/admin/vendors/${v.id}`)}
        search={(v) => `${v.name} ${v.location} ${categoryLabel(v.category)} ${(v.tags ?? []).join(' ')}`}
        searchPlaceholder="Store name, location, category"
        exportName="felhomes-vendors"
        canExport={can('reports.export')}
        empty={<EmptyState icon={Store} title="No vendors here" message={tab === 'pending_review' ? 'Paid applications show up here for approval.' : 'Try another tab.'} />}
      />

      <ValidationWarningDialog
        open={!!review}
        onOpenChange={(o) => !o && setReview(null)}
        title={review?.decision === 'approve' ? `Approve ${review?.v.name}?` : `Reject ${review?.v.name}?`}
        description={review?.decision === 'approve'
          ? 'The store goes live in the Felhomes app and the vendor can start listing products.'
          : 'The vendor sees your reason in their portal and can update their details and resubmit.'}
        confirmLabel={review?.decision === 'approve' ? 'Approve' : 'Reject'}
        confirmVariant={review?.decision === 'approve' ? 'success' : 'destructive'}
        loading={busy}
        confirmDisabled={review?.decision === 'reject' && reason.trim().length < 3}
        onConfirm={doReview}
      >
        {review?.decision === 'reject' ? (
          <div className="space-y-2"><Label>Reason</Label><Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. CAC number doesn’t match the business name" /></div>
        ) : !review?.v.onboardingFeePaid ? (
          <label className="flex items-start gap-2 text-sm"><Checkbox checked={waive} onCheckedChange={(v) => setWaive(!!v)} className="mt-0.5" /> This vendor hasn&apos;t paid the onboarding fee. Waive it and approve anyway.</label>
        ) : null}
      </ValidationWarningDialog>

      <Dialog open={adding} onOpenChange={(o) => !busy && setAdding(o)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add a vendor</DialogTitle>
            <DialogDescription>Use this for partners onboarded offline. Add the owner&apos;s email to give them portal access.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2"><Label>Store name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="space-y-2">
              <Label>Category</Label>
              <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{VENDOR_CATEGORIES.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2"><Label>Location</Label><Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Lekki, Lagos" /></div>
            <div className="space-y-2"><Label>Contact name</Label><Input value={form.contactName} onChange={(e) => setForm({ ...form, contactName: e.target.value })} /></div>
            <div className="space-y-2"><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
            <div className="space-y-2 sm:col-span-2"><Label>Owner email <span className="font-normal text-muted-foreground">(portal access)</span></Label><Input type="email" value={form.ownerEmail} onChange={(e) => setForm({ ...form, ownerEmail: e.target.value })} /></div>
            <div className="space-y-2 sm:col-span-2">
              <Label>Onboarding fee paid offline (₦) <span className="font-normal text-muted-foreground">— leave blank to waive</span></Label>
              <Input inputMode="numeric" value={form.offlineFeeAmount} onChange={(e) => setForm({ ...form, offlineFeeAmount: e.target.value.replace(/[^\d.]/g, '') })} placeholder="0" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAdding(false)} disabled={busy}>Cancel</Button>
            <Button onClick={addVendor} loading={busy} disabled={!form.name.trim()}>Add vendor</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!link} onOpenChange={(o) => !o && setLink(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send the owner their portal link</DialogTitle>
            <DialogDescription>They set a password with this link, then sign in at <code>/vendor/login</code> to add products.</DialogDescription>
          </DialogHeader>
          <div className="flex gap-2">
            <Input readOnly value={link ?? ''} className="font-mono text-xs" onFocus={(e) => e.target.select()} />
            <Button variant="outline" onClick={() => { navigator.clipboard.writeText(link ?? ''); toast.success('Copied'); }}><Copy /> Copy</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function VendorsPage() {
  return <Suspense><VendorsInner /></Suspense>;
}
