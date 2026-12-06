'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { deleteDoc, doc, orderBy, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { Copy, MoreHorizontal, Package, PackagePlus, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { db } from '@/lib/firebase';
import { useAuth } from '@/lib/auth';
import { useVendor } from '@/lib/vendor';
import { PageHeader } from '@/components/shared/page-header';
import { StatusBadge } from '@/components/shared/status-badge';
import { EmptyState } from '@/components/shared/empty-state';
import { ValidationWarningDialog } from '@/components/shared/validation-warning-dialog';
import { DataTable, type Column } from '@/components/data-table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useFirestoreQuery } from '@/hooks/use-firestore-query';
import { naira } from '@/lib/format';
import { categoryLabel, type Product } from '@/lib/marketplace';

const stateOf = (p: Product) =>
  p.moderationStatus === 'pending' ? 'pending'
    : p.moderationStatus === 'rejected' ? 'rejected'
      : p.hiddenByAdmin ? 'hidden'
        : p.isActive === false ? 'paused' : 'active';
const LABEL: Record<string, string> = { pending: 'pending', rejected: 'rejected', hidden: 'suspended', paused: 'archived', active: 'active' };

export default function VendorProducts() {
  const router = useRouter();
  const { user } = useAuth();
  const { status } = useVendor();
  const live = status === 'active';
  const { docs, loading, error } = useFirestoreQuery<Product>('products', [where('vendorId', '==', user!.uid), orderBy('createdAt', 'desc')], [user!.uid]);
  const [tab, setTab] = useState('all');
  const [del, setDel] = useState<Product | null>(null);
  const [busy, setBusy] = useState(false);
  const [stockEdit, setStockEdit] = useState<{ id: string; v: string } | null>(null);
  const rows = tab === 'all' ? docs : tab === 'out' ? docs.filter((p) => (p.stock ?? 0) === 0) : docs.filter((p) => stateOf(p) === tab);

  async function toggle(p: Product, on: boolean) {
    try {
      await updateDoc(doc(db, 'products', p.id), { isActive: on, updatedAt: serverTimestamp() });
      toast.success(on ? 'Visible in the app' : 'Paused — hidden from the app');
    } catch (e: any) { toast.error(e.code === 'permission-denied' ? 'This product can’t be shown until Felhomes approves it.' : e.message); }
  }
  async function saveStock(p: Product, raw: string) {
    const n = Number(raw);
    setStockEdit(null);
    if (!Number.isInteger(n) || n < 0 || n === p.stock) return;
    try {
      await updateDoc(doc(db, 'products', p.id), { stock: n, isInStock: n > 0, updatedAt: serverTimestamp() });
      toast.success('Stock updated');
    } catch (e: any) { toast.error(e.message); }
  }
  async function remove() {
    if (!del) return;
    setBusy(true);
    try {
      await deleteDoc(doc(db, 'products', del.id));
      toast.success('Product deleted');
      setDel(null);
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }

  const columns: Column<Product>[] = [
    {
      key: 'name', header: 'Product', sortValue: (p) => p.name ?? '',
      cell: (p) => (
        <div className="flex items-center gap-3">
          {p.imageUrls?.[0]
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={p.imageUrls[0]} alt="" className="h-11 w-11 shrink-0 rounded-md border object-cover" />
            : <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-secondary"><Package className="h-4 w-4 text-muted-foreground" /></span>}
          <div className="min-w-0">
            <p className="truncate font-semibold">{p.name}</p>
            <p className="truncate text-xs text-muted-foreground">{categoryLabel(p.category)}{p.sku ? ` · ${p.sku}` : ''}</p>
            {p.moderationReason && stateOf(p) !== 'active' && <p className="truncate text-[11px] text-destructive">{p.moderationReason}</p>}
          </div>
        </div>
      ),
    },
    { key: 'price', header: 'Price', align: 'right', sortValue: (p) => p.price ?? 0, cell: (p) => <div><p className="font-semibold">{naira(p.price)}</p><p className="text-[11px] text-muted-foreground">per {p.unit ?? 'item'}</p></div> },
    {
      key: 'stock', header: 'Stock', align: 'right', sortValue: (p) => p.stock ?? 0,
      cell: (p) => stockEdit?.id === p.id ? (
        <Input autoFocus inputMode="numeric" className="ml-auto h-8 w-20 text-right" value={stockEdit.v} onClick={(e) => e.stopPropagation()}
          onChange={(e) => setStockEdit({ id: p.id, v: e.target.value.replace(/\D/g, '') })}
          onBlur={() => saveStock(p, stockEdit.v)} onKeyDown={(e) => { if (e.key === 'Enter') saveStock(p, stockEdit.v); if (e.key === 'Escape') setStockEdit(null); }} />
      ) : (
        <button disabled={!live} onClick={(e) => { e.stopPropagation(); setStockEdit({ id: p.id, v: String(p.stock ?? 0) }); }} className={`rounded px-2 py-1 tabular hover:bg-secondary ${(p.stock ?? 0) === 0 ? 'font-bold text-destructive' : (p.stock ?? 0) <= 3 ? 'font-semibold text-warning' : ''}`} title="Click to edit">
          {p.stock ?? 0}
        </button>
      ),
    },
    { key: 'sold', header: 'Sold', align: 'right', hideBelow: 'md', sortValue: (p) => p.soldCount ?? 0, cell: (p) => p.soldCount ?? 0 },
    { key: 'status', header: 'Status', sortValue: stateOf, cell: (p) => <StatusBadge status={LABEL[stateOf(p)]} /> },
    {
      key: 'vis', header: 'In app', align: 'center', hideBelow: 'sm',
      cell: (p) => <div onClick={(e) => e.stopPropagation()}><Switch checked={stateOf(p) === 'active'} disabled={!live || p.moderationStatus !== 'approved' && p.moderationStatus !== undefined || !!p.hiddenByAdmin} onCheckedChange={(v) => toggle(p, v)} /></div>,
    },
    {
      key: 'act', header: '', align: 'right',
      cell: (p) => (
        <div onClick={(e) => e.stopPropagation()}>
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button size="icon" variant="ghost" className="h-8 w-8" aria-label="Actions"><MoreHorizontal /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => router.push(`/vendor/products/${p.id}`)}><Pencil /> Edit</DropdownMenuItem>
              <DropdownMenuItem onClick={() => router.push(`/vendor/products/new?from=${p.id}`)}><Copy /> Duplicate</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem destructive onClick={() => setDel(p)}><Trash2 /> Delete</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Products" description="Everything in your store. Click a stock number to update it quickly." action={live && <Button asChild><Link href="/vendor/products/new"><PackagePlus /> Add product</Link></Button>} />
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="all">All ({docs.length})</TabsTrigger>
          <TabsTrigger value="active">Live</TabsTrigger>
          <TabsTrigger value="paused">Paused</TabsTrigger>
          <TabsTrigger value="pending">In review</TabsTrigger>
          <TabsTrigger value="out">Out of stock</TabsTrigger>
          <TabsTrigger value="rejected">Needs changes</TabsTrigger>
        </TabsList>
      </Tabs>
      <DataTable
        rows={rows} columns={columns} getId={(p) => p.id} loading={loading} error={error}
        onRowClick={(p) => router.push(`/vendor/products/${p.id}`)}
        search={(p) => `${p.name} ${p.sku} ${categoryLabel(p.category)}`}
        searchPlaceholder="Search your products"
        exportName="my-products"
        empty={<EmptyState icon={Package} title="No products here" message="Add products with clear photos and honest prices." action={live && <Button asChild size="sm"><Link href="/vendor/products/new"><PackagePlus /> Add product</Link></Button>} />}
      />
      <ValidationWarningDialog open={!!del} onOpenChange={(o) => !o && setDel(null)} title={`Delete “${del?.name}”?`} description="It disappears from the app. Past orders are not affected. This can’t be undone — pause it instead if you might sell it again." confirmLabel="Delete" confirmVariant="destructive" loading={busy} onConfirm={remove} />
    </div>
  );
}
