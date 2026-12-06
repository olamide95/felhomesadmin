'use client';

import { Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ExternalLink } from 'lucide-react';
import { useVendor } from '@/lib/vendor';
import { PageHeader } from '@/components/shared/page-header';
import { StatusBadge } from '@/components/shared/status-badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { StoreProfileForm, VerificationForm, PayoutAccountForm } from '@/components/marketplace/store-forms';
import { naira, date } from '@/lib/format';

function Store() {
  const router = useRouter();
  const params = useSearchParams();
  const tab = params.get('tab') ?? 'profile';
  const { vendor, priv, status, commissionPercent, config, loading } = useVendor();
  if (loading || !vendor) return <Skeleton className="h-96 w-full" />;

  return (
    <div className="space-y-6">
      <PageHeader title="Store settings" description="How buyers see your store, and where we send your money." action={<StatusBadge status={status} />} />
      <Card><CardContent className="grid gap-4 p-4 text-sm sm:grid-cols-4">
        <div><p className="text-xs text-muted-foreground">Commission</p><p className="font-semibold">{commissionPercent}% per sale</p></div>
        <div><p className="text-xs text-muted-foreground">Minimum payout</p><p className="font-semibold">{naira(config.minVendorPayout)}</p></div>
        <div><p className="text-xs text-muted-foreground">Member since</p><p className="font-semibold">{date(vendor.approvedAt ?? vendor.createdAt)}</p></div>
        <div><p className="text-xs text-muted-foreground">Need help?</p><p className="font-semibold">{config.supportEmail ? <a className="inline-flex items-center gap-1 text-primary" href={`mailto:${config.supportEmail}`}>{config.supportEmail} <ExternalLink className="h-3 w-3" /></a> : 'Message Felhomes support in the app'}</p></div>
      </CardContent></Card>
      <Tabs value={tab} onValueChange={(v) => router.replace(`/vendor/store?tab=${v}`)}>
        <TabsList>
          <TabsTrigger value="profile">Store profile</TabsTrigger>
          <TabsTrigger value="kyc">Verification</TabsTrigger>
          <TabsTrigger value="bank">Payout account</TabsTrigger>
        </TabsList>
        <TabsContent value="profile" className="mt-4"><StoreProfileForm vendor={vendor} /></TabsContent>
        <TabsContent value="kyc" className="mt-4"><VerificationForm vendorId={vendor.id} priv={priv} /></TabsContent>
        <TabsContent value="bank" className="mt-4"><PayoutAccountForm vendorId={vendor.id} priv={priv} /></TabsContent>
      </Tabs>
    </div>
  );
}

export default function Page() { return <Suspense><Store /></Suspense>; }
