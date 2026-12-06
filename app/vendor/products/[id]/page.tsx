'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useVendor } from '@/lib/vendor';
import { PageHeader } from '@/components/shared/page-header';
import { StatusBadge } from '@/components/shared/status-badge';
import { ProductForm } from '@/components/marketplace/product-form';
import { Skeleton } from '@/components/ui/skeleton';
import { useFirestoreDoc } from '@/hooks/use-firestore-query';
import type { Product } from '@/lib/marketplace';

export default function EditProduct() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { vendor, config, status } = useVendor();
  const { data, loading } = useFirestoreDoc<Product>(`products/${id}`);

  if (loading) return <Skeleton className="h-96 w-full" />;
  if (!data || data.vendorId !== user?.uid) return <p className="py-20 text-center text-muted-foreground">Product not found. <Link href="/vendor/products" className="text-primary">Back</Link></p>;

  return (
    <div className="space-y-4">
      <Link href="/vendor/products" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Products</Link>
      <PageHeader title={data.name ?? 'Edit product'} action={<StatusBadge status={data.moderationStatus === 'pending' ? 'pending' : data.moderationStatus === 'rejected' ? 'rejected' : data.isActive === false ? 'archived' : 'active'} />} />
      {status !== 'active' && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">Your store is not active, so changes can&apos;t be saved right now.</p>}
      <ProductForm
        key={data.id + (data.updatedAt?.seconds ?? '')}
        product={data}
        vendorId={user!.uid}
        vendorName={vendor?.name}
        ownerUid={user!.uid}
        uploadFolder={`vendors/${user!.uid}/products`}
        requiresApproval={config.requireProductApproval}
        onSaved={() => router.push('/vendor/products')}
        onCancel={() => router.push('/vendor/products')}
      />
    </div>
  );
}
