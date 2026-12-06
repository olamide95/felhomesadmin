'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ChevronDown, CornerDownLeft, LogOut, Menu, Search, X, KeyRound } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { NAV, ALL_NAV_ITEMS, permForPath, type NavItem } from '@/lib/nav';
import { useBadges } from '@/hooks/use-badges';
import { NoAccess } from '@/components/guard';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

function initials(s: string) {
  const parts = s.trim().split(/[\s@.]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? 'F') + (parts[1]?.[0] ?? '')).toUpperCase();
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { can } = useAuth();
  const badges = useBadges();

  const groups = NAV.map((g) => ({ ...g, items: g.items.filter((i) => can(i.perm)) })).filter((g) => g.items.length);

  return (
    <div className="flex h-full flex-col bg-navy-ink text-white">
      <div className="flex h-16 shrink-0 items-center gap-3 px-5">
        <Image src="/brand/mark_light.png" alt="" width={34} height={34} className="h-8 w-auto" priority />
        <div className="leading-tight">
          <Image src="/brand/wordmark_light.png" alt="Felhomes" width={96} height={22} className="h-[18px] w-auto" priority />
          <p className="mt-1 text-[9.5px] font-bold uppercase tracking-[0.2em] text-white/40">Operations</p>
        </div>
      </div>
      <nav className="scrollbar-thin flex-1 space-y-5 overflow-y-auto px-3 pb-6 pt-2">
        {groups.map((g) => (
          <div key={g.label}>
            <p className="mb-1 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-white/35">{g.label}</p>
            <div className="space-y-0.5">
              {g.items.map((item) => {
                const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + '/');
                const count = item.badge ? badges[item.badge] ?? 0 : 0;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onNavigate}
                    className={cn(
                      'group relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors',
                      active ? 'bg-white/[0.09] text-white' : 'text-white/60 hover:bg-white/[0.05] hover:text-white',
                    )}
                  >
                    {active && <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r bg-gold" />}
                    <item.icon className={cn('h-4 w-4 shrink-0', active ? 'text-gold' : 'text-white/45 group-hover:text-white/70')} />
                    <span className="flex-1 truncate">{item.label}</span>
                    {count > 0 && (
                      <span className={cn('min-w-[20px] rounded-full px-1.5 py-px text-center text-[10px] font-bold tabular',
                        active ? 'bg-gold text-navy-ink' : 'bg-white/10 text-white/80')}>
                        {count >= 99 ? '99+' : count}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
    </div>
  );
}

function CommandMenu({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter();
  const { can } = useAuth();
  const [q, setQ] = useState('');
  const [i, setI] = useState(0);
  const items = useMemo(() => {
    const term = q.trim().toLowerCase();
    return ALL_NAV_ITEMS.filter((it) => can(it.perm)).filter((it) =>
      !term || `${it.label} ${it.keywords ?? ''}`.toLowerCase().includes(term));
  }, [q, can]);
  useEffect(() => { setI(0); }, [q]);
  useEffect(() => { if (!open) setQ(''); }, [open]);

  function go(it: NavItem) {
    onOpenChange(false);
    router.push(it.href);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent hideClose className="top-[18%] max-w-lg translate-y-0 gap-0 overflow-hidden p-0">
        <DialogTitle className="sr-only">Go to page</DialogTitle>
        <div className="flex items-center gap-2 border-b px-4">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setI((x) => Math.min(items.length - 1, x + 1)); }
              if (e.key === 'ArrowUp') { e.preventDefault(); setI((x) => Math.max(0, x - 1)); }
              if (e.key === 'Enter' && items[i]) go(items[i]);
            }}
            placeholder="Jump to… withdrawals, vendors, revenue"
            className="h-12 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </div>
        <div className="scrollbar-thin max-h-80 overflow-y-auto p-1.5">
          {items.length === 0 && <p className="px-3 py-8 text-center text-sm text-muted-foreground">No pages match.</p>}
          {items.map((it, idx) => (
            <button
              key={it.href}
              onMouseEnter={() => setI(idx)}
              onClick={() => go(it)}
              className={cn('flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm', idx === i && 'bg-secondary')}
            >
              <it.icon className="h-4 w-4 text-muted-foreground" />
              <span className="flex-1">{it.label}</span>
              {idx === i && <CornerDownLeft className="h-3.5 w-3.5 text-muted-foreground" />}
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { adminUser, can, signOut, resetPassword } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => { setMobileOpen(false); mainRef.current?.focus({ preventScroll: true }); }, [pathname]);

  const need = permForPath(pathname);
  const allowed = !need || can(need);
  const name = adminUser?.displayName || adminUser?.email || 'Staff';

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] lg:block">
        <Sidebar />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-navy-ink/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[272px] shadow-2xl animate-in slide-in-from-left">
            <button onClick={() => setMobileOpen(false)} className="absolute right-3 top-4 z-10 rounded-md p-1.5 text-white/70 hover:bg-white/10" aria-label="Close menu">
              <X className="h-5 w-5" />
            </button>
            <Sidebar onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-[248px]">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-background/85 px-4 backdrop-blur sm:px-6 lg:px-8">
          <button onClick={() => setMobileOpen(true)} className="-ml-1 rounded-md p-2 hover:bg-secondary lg:hidden" aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </button>
          <button
            onClick={() => setCmdOpen(true)}
            className="flex h-10 w-full max-w-md items-center gap-2 rounded-lg border bg-card px-3 text-sm text-muted-foreground shadow-sm transition-colors hover:border-primary/30"
          >
            <Search className="h-4 w-4" />
            <span className="flex-1 text-left">Search pages…</span>
            <kbd className="hidden rounded border bg-secondary px-1.5 py-0.5 font-sans text-[10px] font-semibold sm:inline">Ctrl K</kbd>
          </button>
          <div className="ml-auto flex items-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger className="flex items-center gap-2 rounded-lg py-1 pl-1 pr-2 outline-none hover:bg-secondary">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-navy text-xs font-bold text-white">{initials(name)}</span>
                <span className="hidden text-left leading-tight md:block">
                  <span className="block max-w-[160px] truncate text-[13px] font-semibold">{name}</span>
                  <span className="block text-[11px] text-muted-foreground">{adminUser?.roleName}</span>
                </span>
                <ChevronDown className="hidden h-4 w-4 text-muted-foreground md:block" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel className="font-normal">
                  <p className="truncate text-sm font-semibold text-foreground">{name}</p>
                  <p className="truncate text-xs">{adminUser?.email}</p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={async () => {
                    if (!adminUser?.email) return;
                    try {
                      await resetPassword(adminUser.email);
                      toast.success(`Password reset link sent to ${adminUser.email}`);
                    } catch (e: any) {
                      toast.error(e.message);
                    }
                  }}
                >
                  <KeyRound /> Change password
                </DropdownMenuItem>
                <DropdownMenuItem destructive onClick={async () => { await signOut(); router.replace('/admin/login'); }}>
                  <LogOut /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <main ref={mainRef} tabIndex={-1} className="mx-auto max-w-[1400px] px-4 py-6 outline-none sm:px-6 lg:px-8 lg:py-8 animate-fade-in" key={pathname}>
          {allowed ? children : <NoAccess perm={need ?? undefined} />}
        </main>
      </div>
      <CommandMenu open={cmdOpen} onOpenChange={setCmdOpen} />
    </div>
  );
}
