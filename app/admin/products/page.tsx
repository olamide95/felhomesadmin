'use client';

import { Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { orderBy } from 'firebase/firestore';
import { CheckCircle2, Eye, EyeOff, MoreHorizontal, Package, Plus, Star, StarOff, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/page-header';
import { StatusBadge } from '@/components/shared/status-badge';
import { EmptyState } from '@/components/shared/empty-state';
import { ValidationWarningDialog } from '@/components/shared/validation-warning-dialog';
import { DataTable, type Column } from '@/components/data-table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { ProductForm } from '@/components/marketplace/product-form';
import { useFirestoreQuery } from '@/hooks/use-firestore-query';
import { useAuth } from '@/lib/auth';
import { callFn } from '@/lib/functions';
import { date, naira, toDate } from '@/lib/format';
import { categoryLabel, type Product, type Vendor } from '@/lib/marketplace';

type Action = 'approve' | 'reject' | 'hide' | 'show' | 'feature' | 'unfeature';

const productState = (p: Product) =>
  p.moderationStatus === 'pending' ? 'pending'
    : p.moderationStatus === 'rejected' ? 'rejected'
      : p.hiddenByAdmin ? 'hidden'
        : p.isActive === false ? 'paused'
          : 'active';

function ProductsInner() {
  const params = useSearchParams();
  const { can } = useAuth();
  const canMod = can('products.moderate');
  const [tab, setTab] = useState(params.get('status') ?? 'all');
  const products = useFirestoreQuery<Product>('products', [orderBy('createdAt', 'desc')]);
  const vendors = useFirestoreQuery<Vendor>('vendors', []);
  const vendorMap = useMemo(() => new Map(vendors.docs.map((v) => [v.id, v])), [vendors.docs]);
  const rows = products.docs.filter((p) => tab === 'all' || (tab === 'featured' ? p.isFeatured : productState(p) === tab));

  const [act, setAct] = useState<{ p: Product; a: Action } | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<Product | null>(null);
  const [creating, setCreating] = useState<{ vendorId: string } | null>(null);
  const [editing, setEditing] = useState<Product | null>(null);

  async function run(p: Product, a: Action, why = '') {
    setBusy(true);
    try {
      await callFn('adminModerateProduct', { id: p.id, action: a, reason: why });
      toast.success({ approve: 'Approved — now live', reject: 'Rejected', hide: 'Hidden from the app', show: 'Visible again', feature: 'Featured in the app', unfeature: 'No longer featured' }[a]);
      setAct(null); setReason('');
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }
  const needsReason = (a: Action) => a === 'reject' || a === 'hide';

  const columns: Column<Product>[] = [
    {
      key: 'name', header: 'Product', sortValue: (p) => p.name ?? '',
      cell: (p) => (
        <div className="flex items-center gap-3">
          {p.imageUrls?.[0]
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={p.imageUrls[0]} alt="" className="h-10 w-10 shrink-0 rounded-md border object-cover" />
            : <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-secondary"><Package className="h-4 w-4 text-muted-foreground" /></span>}
          <div className="min-w-0">
            <p className="truncate font-semibold">{p.name}{p.isFeatured && <Star className="ml-1 inline h-3 w-3 fill-gold text-gold" />}</p>
            <p className="truncate text-xs text-muted-foreground">{vendorMap.get(p.vendorId ?? '')?.name ?? p.vendorName ?? 'Unknown vendor'} · {categoryLabel(p.category)}</p>
          </div>
        </div>
      ),
    },
    { key: 'price', header: 'Price', align: 'right', sortValue: (p) => p.price ?? 0, cell: (p) => <span className="font-semibold">{naira(p.price)}</span> },
    { key: 'stock', header: 'Stock', align: 'right', hideBelow: 'md', sortValue: (p) => p.stock ?? 0, cell: (p) => <span className={(p.stock ?? 0) === 0 ? 'font-semibold text-destructive' : ''}>{p.stock ?? 0}</span> },
    { key: 'sold', header: 'Sold', align: 'right', hideBelow: 'lg', sortValue: (p) => p.soldCount ?? 0, cell: (p) => p.soldCount ?? 0 },
    { key: 'status', header: 'Status', sortValue: productState, cell: (p) => <StatusBadge status={productState(p) === 'hidden' ? 'suspended' : productState(p) === 'paused' ? 'archived' : productState(p)} /> },
    { key: 'created', header: 'Added', hideBelow: 'lg', sortValue: (p) => toDate(p.createdAt)?.getTime() ?? 0, cell: (p) => <span className="text-xs text-muted-foreground">{date(p.createdAt)}</span> },
    {
      key: 'act', header: '', align: 'right',
      cell: (p) => canMod ? (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          {p.moderationStatus === 'pending' && <Button size="sm" variant="success" onClick={() => run(p, 'approve')} disabled={busy}><CheckCircle2 /> Approve</Button>}
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button size="icon" variant="ghost" className="h-8 w-8" aria-label="Actions"><MoreHorizontal /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setEditing(p)}>Edit details</DropdownMenuItem>
              {p.moderationStatus === 'pending' && <DropdownMenuItem onClick={() => setAct({ p, a: 'reject' })}><XCircle /> Reject</DropdownMenuItem>}
              {p.moderationStatus === 'rejected' && <DropdownMenuItem onClick={() => run(p, 'approve')}><CheckCircle2 /> Approve</DropdownMenuItem>}
              {p.isFeatured ? <DropdownMenuItem onClick={() => run(p, 'unfeature')}><StarOff /> Unfeature</DropdownMenuItem> : <DropdownMenuItem onClick={() => run(p, 'feature')}><Star /> Feature in app</DropdownMenuItem>}
              <DropdownMenuSeparator />
              {p.hiddenByAdmin ? <DropdownMenuItem onClick={() => run(p, 'show')}><Eye /> Unhide</DropdownMenuItem> : <DropdownMenuItem destructive onClick={() => setAct({ p, a: 'hide' })}><EyeOff /> Hide from app</DropdownMenuItem>}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ) : null,
    },
  ];

  const pending = products.docs.filter((p) => p.moderationStatus === 'pending').length;
  const activeVendors = vendors.docs.filter((v) => (v.status ?? 'active') === 'active');

  return (
    <div className="space-y-6">
      <PageHeader
        title="Products"
        description="Everything vendors sell in the app. Approve new listings (if approval is on in Settings), hide anything that breaks the rules, and feature the best."
        action={canMod && activeVendors.length > 0 && (
          <Select onValueChange={(v) => setCreating({ vendorId: v })}>
            <SelectTrigger className="w-[220px] bg-primary text-primary-foreground [&>svg]:opacity-80"><Plus className="h-4 w-4" /><SelectValue placeholder="Add for a vendor" /></SelectTrigger>
            <SelectContent>{activeVendors.map((v) => <SelectItem key={v.id} value={v.id}>{v.name}</SelectItem>)}</SelectContent>
          </Select>
        )}
      />
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="pending">To review {pending > 0 && <Badge variant="gold" className="ml-1 px-1.5">{pending}</Badge>}</TabsTrigger>
          <TabsTrigger value="active">Live</TabsTrigger>
          <TabsTrigger value="paused">Paused</TabsTrigger>
          <TabsTrigger value="hidden">Hidden</TabsTrigger>
          <TabsTrigger value="rejected">Rejected</TabsTrigger>
          <TabsTrigger value="featured">Featured</TabsTrigger>
        </TabsList>
      </Tabs>
      <DataTable
        rows={rows}
        columns={columns}
        getId={(p) => p.id}
        loading={products.loading}
        error={products.error}
        onRowClick={setView}
        search={(p) => `${p.name} ${p.sku} ${vendorMap.get(p.vendorId ?? '')?.name ?? p.vendorName} ${categoryLabel(p.category)}`}
        searchPlaceholder="Product, SKU or vendor"
        exportName="felhomes-products"
        canExport={can('reports.export')}
        empty={<EmptyState icon={Package} title="No products" message={tab === 'pending' ? 'Nothing waiting for review.' : 'Products vendors add appear here.'} />}
      />

      <ValidationWarningDialog
        open={!!act} onOpenChange={(o) => !o && setAct(null)}
        title={act?.a === 'reject' ? 'Reject this product?' : 'Hide this product?'}
        description={act?.a === 'reject' ? 'It stays hidden. The vendor sees your note and can fix the listing.' : 'It disappears from the app immediately. The vendor sees your note.'}
        confirmLabel={act?.a === 'reject' ? 'Reject' : 'Hide'} confirmVariant="destructive" loading={busy}
        confirmDisabled={!!act && needsReason(act.a) && reason.trim().length < 3}
        onConfirm={async () => { if (act) await run(act.p, act.a, reason.trim()); }}
      >
        <div className="space-y-2"><Label>Note for the vendor</Label><Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Photos must show the actual product, not a logo" /></div>
      </ValidationWarningDialog>

      <Dialog open={!!view} onOpenChange={(o) => !o && setView(null)}>
        <DialogContent className="max-w-2xl">
          {view && (
            <>
              <DialogHeader>
                <DialogTitle>{view.name}</DialogTitle>
                <DialogDescription>{vendorMap.get(view.vendorId ?? '')?.name ?? view.vendorName} · {categoryLabel(view.category)} · {naira(view.price)} per {view.unit ?? 'item'}</DialogDescription>
              </DialogHeader>
              {view.imageUrls?.length ? (
                <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {view.imageUrls.map((u) => <img key={u} src={u} alt="" className="h-40 w-40 shrink-0 rounded-lg border object-cover" />)}
                </div>
              ) : null}
              <p className="whitespace-pre-line text-sm text-muted-foreground">{view.description || 'No description.'}</p>
              {!!view.specifications?.length && <ul className="list-inside list-disc text-sm">{view.specifications.map((s) => <li key={s}>{s}</li>)}</ul>}
              <div className="flex flex-wrap gap-2 text-xs">
                <StatusBadge status={productState(view)} />
                <Badge variant="secondary">Stock {view.stock ?? 0}</Badge>
                <Badge variant="secondary">Sold {view.soldCount ?? 0}</Badge>
                {view.originalPrice ? <Badge variant="gold">Was {naira(view.originalPrice)}</Badge> : null}
              </div>
              {view.moderationReason && <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">Note: {view.moderationReason}</p>}
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!creating || !!editing} onOpenChange={(o) => { if (!o) { setCreating(null); setEditing(null); } }}>
        <DialogContent className="max-w-5xl bg-background">
          <DialogHeader>
            <DialogTitle>{editing ? `Edit ${editing.name}` : `New product for ${vendorMap.get(creating?.vendorId ?? '')?.name}`}</DialogTitle>
          </DialogHeader>
          {(creating || editing) && (() => {
            const vId = editing?.vendorId ?? creating!.vendorId;
            const v = vendorMap.get(vId);
            return (
              <ProductForm
                product={editing}
                vendorId={vId}
                vendorName={v?.name}
                ownerUid={editing?.ownerUid ?? v?.ownerUid ?? ''}
                uploadFolder="admin_uploads/products"
                requiresApproval={false}
                onSaved={() => { setCreating(null); setEditing(null); }}
                onCancel={() => { setCreating(null); setEditing(null); }}
              />
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function ProductsPage() {
  return <Suspense><ProductsInner /></Suspense>;
}
