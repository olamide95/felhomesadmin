'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { Banknote, ChevronDown, ExternalLink, LayoutDashboard, LifeBuoy, LogOut, Menu, Package, ShoppingBag, Store, X, ClipboardCheck } from 'lucide-react';
import { db } from '@/lib/firebase';
import { useAuth } from '@/lib/auth';
import { useVendor } from '@/lib/vendor';
import { VendorAvatar } from '@/components/vendor-avatar';
import { StatusBadge } from '@/components/shared/status-badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

const ACTIVE_NAV = [
  { href: '/vendor', label: 'Dashboard', icon: LayoutDashboard, exact: true },
  { href: '/vendor/orders', label: 'Orders', icon: ShoppingBag, badge: true },
  { href: '/vendor/products', label: 'Products', icon: Package },
  { href: '/vendor/earnings', label: 'Earnings & payouts', icon: Banknote },
  { href: '/vendor/store', label: 'Store settings', icon: Store },
];
const ONBOARDING_NAV = [{ href: '/vendor/onboarding', label: 'Get approved', icon: ClipboardCheck, exact: true }];

function usePendingOrders(uid?: string, enabled?: boolean) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!uid || !enabled) return;
    return onSnapshot(query(collection(db, 'vendor_orders'), where('ownerUid', '==', uid), where('status', '==', 'pending'), limit(99)), (s) => setN(s.size), () => setN(0));
  }, [uid, enabled]);
  return n;
}

function Side({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const { vendor, status, config } = useVendor();
  const live = status === 'active';
  const pending = usePendingOrders(user?.uid, live);
  const nav = live || status === 'suspended' ? ACTIVE_NAV : ONBOARDING_NAV;
  return (
    <div className="flex h-full flex-col bg-navy-ink text-white">
      <div className="flex h-16 items-center gap-3 px-5">
        <Image src="/brand/mark_light.png" alt="" width={34} height={34} className="h-8 w-auto" priority />
        <div className="leading-tight">
          <Image src="/brand/wordmark_light.png" alt="Felhomes" width={96} height={22} className="h-[18px] w-auto" priority />
          <p className="mt-1 text-[9.5px] font-bold uppercase tracking-[0.2em] text-gold/80">Vendor portal</p>
        </div>
      </div>
      {vendor && (
        <div className="mx-3 mb-3 flex items-center gap-3 rounded-lg bg-white/[0.06] p-3">
          <VendorAvatar v={vendor} size={36} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{vendor.name || 'Your store'}</p>
            <StatusBadge status={status} className="mt-0.5 bg-white/10 text-white/80" />
          </div>
        </div>
      )}
      <nav className="flex-1 space-y-0.5 px-3">
        {nav.map((item) => {
          const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
          return (
            <Link key={item.href} href={item.href} onClick={onNavigate} className={cn('relative flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[13px] font-medium transition-colors', active ? 'bg-white/[0.09] text-white' : 'text-white/60 hover:bg-white/[0.05] hover:text-white')}>
              {active && <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r bg-gold" />}
              <item.icon className={cn('h-4 w-4', active ? 'text-gold' : 'text-white/45')} />
              <span className="flex-1">{item.label}</span>
              {'badge' in item && item.badge && pending > 0 && <span className="rounded-full bg-gold px-1.5 text-[10px] font-bold text-navy-ink">{pending}</span>}
            </Link>
          );
        })}
      </nav>
      <div className="space-y-1 p-3 text-xs text-white/50">
        {(config.supportEmail || config.supportPhone) && (
          <a href={config.supportEmail ? `mailto:${config.supportEmail}` : `tel:${config.supportPhone}`} className="flex items-center gap-2 rounded-lg px-3 py-2 hover:bg-white/[0.05] hover:text-white"><LifeBuoy className="h-4 w-4" /> Vendor support</a>
        )}
      </div>
    </div>
  );
}

export function VendorShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, signOut, isAdmin } = useAuth();
  const { vendor } = useVendor();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] lg:block"><Side /></aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-navy-ink/60 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[272px] animate-in slide-in-from-left">
            <button onClick={() => setOpen(false)} className="absolute right-3 top-4 z-10 rounded-md p-1.5 text-white/70 hover:bg-white/10" aria-label="Close menu"><X className="h-5 w-5" /></button>
            <Side onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}
      <div className="lg:pl-[248px]">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-background/85 px-4 backdrop-blur sm:px-6 lg:px-8">
          <button onClick={() => setOpen(true)} className="-ml-1 rounded-md p-2 hover:bg-secondary lg:hidden" aria-label="Open menu"><Menu className="h-5 w-5" /></button>
          <p className="truncate text-sm font-semibold lg:hidden">{vendor?.name || 'Vendor portal'}</p>
          <div className="ml-auto">
            <DropdownMenu>
              <DropdownMenuTrigger className="flex items-center gap-2 rounded-lg py-1 pl-1 pr-2 outline-none hover:bg-secondary">
                {vendor ? <VendorAvatar v={vendor} size={32} /> : <span className="h-8 w-8 rounded-full bg-navy" />}
                <span className="hidden max-w-[180px] truncate text-[13px] font-semibold md:block">{user?.email}</span>
                <ChevronDown className="hidden h-4 w-4 text-muted-foreground md:block" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="truncate font-normal">{user?.email}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {isAdmin && <DropdownMenuItem onClick={() => router.push('/admin')}><ExternalLink /> Staff console</DropdownMenuItem>}
                <DropdownMenuItem destructive onClick={async () => { await signOut(); router.replace('/vendor/login'); }}><LogOut /> Sign out</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <main className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8 animate-fade-in" key={pathname}>{children}</main>
      </div>
    </div>
  );
}
