'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { doc, getDoc } from 'firebase/firestore';
import { ArrowLeft } from 'lucide-react';
import { db } from '@/lib/firebase';
import { useAuth } from '@/lib/auth';
import { useVendor } from '@/lib/vendor';
import { PageHeader } from '@/components/shared/page-header';
import { ProductForm } from '@/components/marketplace/product-form';
import { Skeleton } from '@/components/ui/skeleton';
import type { Product } from '@/lib/marketplace';

function NewProduct() {
  const router = useRouter();
  const params = useSearchParams();
  const from = params.get('from');
  const { user } = useAuth();
  const { vendor, config, status } = useVendor();
  const [template, setTemplate] = useState<Product | null | undefined>(from ? undefined : null);

  useEffect(() => {
    if (!from) return;
    getDoc(doc(db, 'products', from)).then((s) => {
      const d = s.data() as Product | undefined;
      setTemplate(d && d.vendorId === user?.uid ? { ...d, id: '', name: `${d.name} (copy)`, moderationStatus: undefined, moderationReason: undefined, hiddenByAdmin: false } : null);
    }).catch(() => setTemplate(null));
  }, [from, user?.uid]);

  if (status !== 'active') return <p className="py-20 text-center text-muted-foreground">Your store must be active to add products.</p>;
  if (template === undefined) return <Skeleton className="h-96 w-full" />;

  return (
    <div className="space-y-4">
      <Link href="/vendor/products" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Products</Link>
      <PageHeader title={template ? 'Duplicate product' : 'New product'} />
      <ProductForm
        key={template?.name ?? 'new'}
        product={template ? ({ ...template } as Product) : null}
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

export default function Page() {
  return <Suspense><NewProduct /></Suspense>;
}
