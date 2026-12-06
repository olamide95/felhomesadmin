'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { limit, orderBy, where } from 'firebase/firestore';
import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import {
  ArrowRight, Banknote, CircleDollarSign, Clock, FileText, Home, KeyRound, Landmark, MessageSquare,
  ReceiptText, ShoppingBag, Store, Users, Wallet, UserPlus, Package,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { PageHeader } from '@/components/shared/page-header';
import { StatCard } from '@/components/stat-card';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useBadges } from '@/hooks/use-badges';
import { useCount, useDailyStats, useGlobalStats, useWalletLiability, sumKinds } from '@/hooks/use-stats';
import { useFirestoreQuery } from '@/hooks/use-firestore-query';
import { compactNaira, naira, num, ago } from '@/lib/format';
import { revenueLabel } from '@/lib/finance';
import type { Permission } from '@/lib/permissions';
import { cn } from '@/lib/utils';

function greeting() {
  const h = Number(new Date().toLocaleString('en-NG', { hour: 'numeric', hour12: false, timeZone: 'Africa/Lagos' }));
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

function delta(cur: number, prev: number) {
  if (!prev) return cur ? 100 : null;
  return ((cur - prev) / prev) * 100;
}

export default function DashboardPage() {
  const { adminUser, can } = useAuth();
  const fin = can('finance.view');
  const badges = useBadges();

  const today = useMemo(() => new Date(), []);
  const from60 = useMemo(() => { const d = new Date(); d.setDate(d.getDate() - 59); return d; }, []);
  const { series, loading: statsLoading } = useDailyStats(from60, today, can('dashboard.view'));
  const { data: global, loading: globalLoading } = useGlobalStats(can('dashboard.view'));
  const liability = useWalletLiability(fin);

  const last30 = series.slice(-30);
  const prev30 = series.slice(0, 30);
  const sum = (rows: typeof series, f: (r: (typeof series)[number]) => number) => rows.reduce((s, r) => s + f(r), 0);
  const rev30 = sum(last30, (r) => r.revenue ?? 0);
  const revPrev = sum(prev30, (r) => r.revenue ?? 0);
  const users30 = sum(last30, (r) => r.newUsers ?? 0);
  const usersPrev = sum(prev30, (r) => r.newUsers ?? 0);
  const funding30 = sum(last30, (r) => r.inflow?.deposit ?? 0);
  const fundingPrev = sum(prev30, (r) => r.inflow?.deposit ?? 0);
  const gmv30 = sum(last30, (r) => r.marketplace?.gmv ?? 0);
  const gmvPrev = sum(prev30, (r) => r.marketplace?.gmv ?? 0);
  const todayRow = series[series.length - 1];

  const chart = last30.map((r) => ({
    day: new Date(r.day + 'T12:00:00').toLocaleDateString('en-NG', { day: 'numeric', month: 'short' }),
    revenue: r.revenue ?? 0,
    funding: r.inflow?.deposit ?? 0,
  }));

  const streams = useMemo(() => {
    const acc: Record<string, number> = {};
    last30.forEach((r) => Object.entries(r.revenueByKind ?? {}).forEach(([k, v]) => { acc[k] = (acc[k] ?? 0) + Number(v || 0); }));
    return Object.entries(acc).sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [last30]);

  const members = useCount('users', [], 'all', can('users.view'));
  const activeMembers = useCount('users', [where('registrationFeePaid', '==', true)], 'paid', can('users.view'));
  const pendingProps = useCount('properties', [where('status', '==', 'pending')], 'p', can('properties.view'));
  const pendingIou = useCount('iou_applications', [where('status', '==', 'pending')], 'i', can('iou.view'));
  const pendingRto = useCount('rent_to_own_applications', [where('status', '==', 'pending')], 'r', can('rto.view'));
  const liveVendors = useCount('vendors', [where('status', '==', 'active')], 'v', can('vendors.view'));

  const audit = useFirestoreQuery<any>('audit_logs', [orderBy('createdAt', 'desc'), limit(8)], [], can('audit.view'));

  const queues: { label: string; count: number | null | undefined; href: string; icon: any; perm: Permission; hint: string }[] = [
    { label: 'Withdrawals to pay', count: badges.withdrawals, href: '/admin/withdrawals', icon: Wallet, perm: 'withdrawals.view', hint: 'Member payouts' },
    { label: 'Receipts to verify', count: badges.receipts, href: '/admin/payment-verifications', icon: ReceiptText, perm: 'payments.view', hint: 'Bank transfers' },
    { label: 'Vendor applications', count: badges.vendors, href: '/admin/vendors?tab=review', icon: Store, perm: 'vendors.view', hint: 'Paid, awaiting review' },
    { label: 'Vendor payouts', count: badges.payouts, href: '/admin/payouts', icon: Banknote, perm: 'payouts.view', hint: 'Settlements' },
    { label: 'Products to review', count: badges.products, href: '/admin/products?status=pending', icon: Package, perm: 'products.moderate', hint: 'New listings' },
    { label: 'Listings to review', count: pendingProps, href: '/admin/properties', icon: Home, perm: 'properties.view', hint: 'Properties' },
    { label: 'IOU applications', count: pendingIou, href: '/admin/iou', icon: FileText, perm: 'iou.view', hint: 'Awaiting decision' },
    { label: 'Rent-to-own', count: pendingRto, href: '/admin/rent-to-own', icon: KeyRound, perm: 'rto.view', hint: 'Awaiting decision' },
    { label: 'Unread support', count: badges.support, href: '/admin/support', icon: MessageSquare, perm: 'support.view', hint: 'Conversations' },
    { label: 'Orders to fulfil', count: badges.orders, href: '/admin/orders?status=pending', icon: ShoppingBag, perm: 'orders.view', hint: 'Vendors yet to act' },
  ];
  const visibleQueues = queues.filter((q) => can(q.perm));
  const openItems = visibleQueues.reduce((s, q) => s + (q.count ?? 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={new Date().toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Lagos' })}
        title={`${greeting()}, ${(adminUser?.displayName ?? '').split(' ')[0] || 'there'}`}
        description={openItems > 0 ? `${openItems} item${openItems === 1 ? '' : 's'} need attention across your queues.` : 'All queues are clear.'}
      />

      {fin && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard tone="navy" label="Revenue · last 30 days" value={compactNaira(rev30)} delta={delta(rev30, revPrev)} hint="vs previous 30" icon={CircleDollarSign} loading={statsLoading} href="/admin/revenue" />
          <StatCard label="Wallet funding · 30 days" value={compactNaira(funding30)} delta={delta(funding30, fundingPrev)} hint="Paystack + transfers" icon={Wallet} loading={statsLoading} />
          <StatCard label="Owed to members" value={liability ? compactNaira(liability.total - liability.platform) : '—'} hint="Wallet balances + pending" icon={Landmark} loading={!liability} />
          <StatCard label="Platform wallet" value={liability ? compactNaira(liability.platform) : '—'} hint={`${naira(global?.revenue ?? 0)} earned to date`} icon={Banknote} loading={!liability || globalLoading} />
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {can('users.view') && <StatCard label="Members" value={members === null ? '—' : num(members)} hint={activeMembers != null ? `${num(activeMembers)} active` : undefined} icon={Users} href="/admin/users" loading={members === null} />}
        {can('users.view') && <StatCard label="New members · 30 days" value={num(users30)} delta={delta(users30, usersPrev)} hint={`${todayRow?.newUsers ?? 0} today`} icon={UserPlus} loading={statsLoading} />}
        {can('vendors.view') && <StatCard label="Live vendors" value={liveVendors === null ? '—' : num(liveVendors)} hint={`${badges.vendors ?? 0} in review`} icon={Store} href="/admin/vendors" loading={liveVendors === null} />}
        {can('orders.view') && <StatCard label="Marketplace sales · 30 days" value={compactNaira(gmv30)} delta={delta(gmv30, gmvPrev)} hint={`${sum(last30, (r) => r.marketplace?.orders ?? 0)} orders`} icon={ShoppingBag} loading={statsLoading} href="/admin/orders" />}
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        {fin && (
          <Card className="xl:col-span-2">
            <CardHeader className="flex-row items-start justify-between space-y-0">
              <div>
                <CardTitle>Money in · last 30 days</CardTitle>
                <CardDescription>Platform revenue and member wallet funding per day</CardDescription>
              </div>
              <Link href="/admin/revenue" className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">Revenue <ArrowRight className="h-3 w-3" /></Link>
            </CardHeader>
            <CardContent>
              {statsLoading ? <Skeleton className="h-[260px] w-full" /> : (
                <div className="h-[260px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chart} margin={{ left: 0, right: 8, top: 8 }}>
                      <defs>
                        <linearGradient id="gRev" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1B3A5C" stopOpacity={0.25} /><stop offset="1" stopColor="#1B3A5C" stopOpacity={0} /></linearGradient>
                        <linearGradient id="gFund" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#C49A2E" stopOpacity={0.25} /><stop offset="1" stopColor="#C49A2E" stopOpacity={0} /></linearGradient>
                      </defs>
                      <CartesianGrid vertical={false} stroke="hsl(40 24% 90%)" />
                      <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#6B7686' }} interval="preserveStartEnd" minTickGap={24} />
                      <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#6B7686' }} tickFormatter={(v) => compactNaira(v)} width={64} />
                      <Tooltip formatter={(v: number, n) => [naira(v), n === 'revenue' ? 'Revenue' : 'Wallet funding']} contentStyle={{ borderRadius: 10, border: '1px solid hsl(40 24% 87%)', fontSize: 12 }} />
                      <Area type="monotone" dataKey="funding" stroke="#C49A2E" strokeWidth={2} fill="url(#gFund)" />
                      <Area type="monotone" dataKey="revenue" stroke="#1B3A5C" strokeWidth={2} fill="url(#gRev)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
              {streams.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 border-t pt-4">
                  {streams.map(([k, v]) => (
                    <div key={k} className="text-xs">
                      <p className="text-muted-foreground">{revenueLabel(k)}</p>
                      <p className="font-semibold tabular">{naira(v)}</p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        <Card className={cn(!fin && 'xl:col-span-2')}>
          <CardHeader>
            <CardTitle>Your queues</CardTitle>
            <CardDescription>Work waiting on your team</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1">
            {visibleQueues.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No queues for your role.</p>}
            {visibleQueues.map((q) => (
              <Link key={q.label} href={q.href} className="group flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-secondary">
                <div className={cn('flex h-9 w-9 items-center justify-center rounded-lg', (q.count ?? 0) > 0 ? 'bg-gold-soft text-gold-dark' : 'bg-secondary text-muted-foreground')}>
                  <q.icon className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{q.label}</p>
                  <p className="text-xs text-muted-foreground">{q.hint}</p>
                </div>
                <span className={cn('min-w-[32px] rounded-full px-2 py-0.5 text-center text-xs font-bold tabular',
                  (q.count ?? 0) > 0 ? 'bg-navy text-white' : 'bg-secondary text-muted-foreground')}>
                  {q.count == null ? '–' : q.count >= 99 ? '99+' : q.count}
                </span>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>

      {can('audit.view') && (
        <Card>
          <CardHeader className="flex-row items-start justify-between space-y-0">
            <div>
              <CardTitle>Recent staff activity</CardTitle>
              <CardDescription>Every privileged action is recorded</CardDescription>
            </div>
            <Link href="/admin/audit" className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">Audit log <ArrowRight className="h-3 w-3" /></Link>
          </CardHeader>
          <CardContent>
            {audit.loading ? <Skeleton className="h-40 w-full" /> : audit.docs.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">No activity recorded yet.</p>
            ) : (
              <ol className="divide-y">
                {audit.docs.map((a) => (
                  <li key={a.id} className="flex items-start gap-3 py-2.5">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm">{a.summary}</p>
                      <p className="text-xs text-muted-foreground">
                        {a.actor?.name || a.actor?.email || (a.actor?.kind === 'vendor' ? 'Vendor' : 'System')} · {ago(a.createdAt)}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      )}

      {fin && !statsLoading && sumKinds(global?.revenueByKind) === 0 && (global?.txCount ?? 0) === 0 && (
        <p className="rounded-lg border border-dashed px-4 py-3 text-xs text-muted-foreground">
          Analytics start counting from deployment. To include history, go to <Link href="/admin/settings" className="font-semibold text-primary">Settings → Maintenance</Link> and rebuild analytics.
        </p>
      )}
    </div>
  );
}
