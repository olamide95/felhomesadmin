'use client';

import { useEffect } from 'react';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { VendorProvider, useVendor } from '@/lib/vendor';
import { VendorShell } from '@/components/shell/vendor-shell';

const PUBLIC = ['/vendor/login', '/vendor/signup'];
const ONBOARDING_OK = ['/vendor/onboarding'];

function Gate({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const { loading, vendor, status } = useVendor();
  const pathname = usePathname();
  const router = useRouter();
  const isPublic = PUBLIC.includes(pathname);

  useEffect(() => {
    if (authLoading || (user && loading)) return;
    if (!user) {
      if (!isPublic) router.replace(`/vendor/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    if (!vendor) {
      if (pathname !== '/vendor/signup') router.replace('/vendor/signup');
      return;
    }
    const live = status === 'active' || status === 'suspended';
    if (isPublic) router.replace(live ? '/vendor' : '/vendor/onboarding');
    else if (!live && !ONBOARDING_OK.includes(pathname)) router.replace('/vendor/onboarding');
    else if (status === 'active' && pathname === '/vendor/onboarding') router.replace('/vendor');
  }, [authLoading, loading, user, vendor, status, pathname, isPublic, router]);

  if (isPublic && (!user || !vendor)) return <>{children}</>;
  if (authLoading || loading || !user || !vendor) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background">
        <Image src="/brand/mark.png" alt="" width={56} height={56} className="h-14 w-auto animate-pulse" priority />
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
      </div>
    );
  }
  return <VendorShell>{children}</VendorShell>;
}

export default function VendorLayout({ children }: { children: React.ReactNode }) {
  return (
    <VendorProvider>
      <Gate>{children}</Gate>
    </VendorProvider>
  );
}
