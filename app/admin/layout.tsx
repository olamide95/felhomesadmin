'use client';

import { useEffect } from 'react';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { Loader2, ShieldOff } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { AdminShell } from '@/components/shell/admin-shell';
import { Button } from '@/components/ui/button';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, isAdmin, loading, staffState, signOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const isLogin = pathname === '/admin/login';

  useEffect(() => {
    if (loading || isLogin) return;
    if (!user) router.replace(`/admin/login?next=${encodeURIComponent(pathname)}`);
  }, [user, loading, isLogin, router, pathname]);

  if (isLogin) return <>{children}</>;

  if (loading || !user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background">
        <Image src="/brand/mark.png" alt="" width={56} height={56} className="h-14 w-auto animate-pulse" priority />
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!isAdmin) {
    const suspended = staffState === 'suspended';
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="max-w-sm text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-destructive/10">
            <ShieldOff className="h-6 w-6 text-destructive" />
          </div>
          <h1 className="font-serif text-2xl font-semibold">{suspended ? 'Your staff access is suspended' : 'This account isn’t staff'}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {suspended
              ? 'Contact a Super Admin if you think this is a mistake.'
              : `${user.email} doesn't have access to the Felhomes console. Vendors sign in at /vendor.`}
          </p>
          <div className="mt-6 flex justify-center gap-2">
            {!suspended && <Button variant="outline" onClick={() => router.push('/vendor')}>Go to vendor portal</Button>}
            <Button onClick={async () => { await signOut(); router.replace('/admin/login'); }}>Sign out</Button>
          </div>
        </div>
      </div>
    );
  }

  return <AdminShell>{children}</AdminShell>;
}
