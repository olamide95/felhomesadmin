'use client';

import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowDownLeft, ArrowUpRight, CircleDollarSign, CreditCard, ShoppingBag, Store, UserCheck, Wallet } from 'lucide-react';
import { PageHeader } from '@/components/shared/page-header';
import { StatCard } from '@/components/stat-card';
import { DataTable } from '@/components/data-table';
import { DateRangePicker, previousRange, rangeFor, type RangeKey } from '@/components/date-range';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useDailyStats, sumKinds, type DailyStats } from '@/hooks/use-stats';
import { useAuth } from '@/lib/auth';
import { compactNaira, naira, num } from '@/lib/format';
import { CHART, flowLabel, revenueLabel } from '@/lib/finance';

const tip = { borderRadius: 10, border: '1px solid hsl(40 24% 87%)', fontSize: 12 };
const axis = { fontSize: 11, fill: '#6B7686' };

function totals(rows: DailyStats[]) {
  const t = {
    revenue: 0, funding: 0, withdrawals: 0, withdrawalsCount: 0, paystackVolume: 0, paystackFees: 0, paystackCount: 0,
    gmv: 0, orders: 0, newUsers: 0, activations: 0, byKind: {} as Record<string, number>, inflow: {} as Record<string, number>, outflow: {} as Record<string, number>,
  };
  for (const r of rows) {
    t.revenue += r.revenue ?? 0;
    t.funding += r.inflow?.deposit ?? 0;
    t.withdrawals += r.withdrawalsPaid?.amount ?? 0;
    t.withdrawalsCount += r.withdrawalsPaid?.count ?? 0;
    t.paystackVolume += r.paystack?.volume ?? 0;
    t.paystackFees += r.paystack?.fees ?? 0;
    t.paystackCount += r.paystack?.count ?? 0;
    t.gmv += r.marketplace?.gmv ?? 0;
    t.orders += r.marketplace?.orders ?? 0;
    t.newUsers += r.newUsers ?? 0;
    t.activations += r.activations ?? 0;
    for (const [k, v] of Object.entries(r.revenueByKind ?? {})) t.byKind[k] = (t.byKind[k] ?? 0) + Number(v || 0);
    for (const [k, v] of Object.entries(r.inflow ?? {})) t.inflow[k] = (t.inflow[k] ?? 0) + Number(v || 0);
    for (const [k, v] of Object.entries(r.outflow ?? {})) t.outflow[k] = (t.outflow[k] ?? 0) + Number(v || 0);
  }
  return t;
}

const delta = (a: number, b: number) => (b ? ((a - b) / b) * 100 : a ? 100 : null);

export default function RevenuePage() {
  const { can } = useAuth();
  const [key, setKey] = useState<RangeKey>('30d');
  const [custom, setCustom] = useState({ from: '', to: '' });
  const range = useMemo(() => rangeFor(key, custom), [key, custom]);
  const prev = useMemo(() => previousRange(range), [range]);
  const cur = useDailyStats(range.from, range.to);
  const old = useDailyStats(prev.from, prev.to);
  const t = useMemo(() => totals(cur.series), [cur.series]);
  const p = useMemo(() => totals(old.series), [old.series]);
  const loading = cur.loading;

  const byMonth = cur.series.length > 92;
  const buckets = useMemo(() => {
    const map = new Map<string, DailyStats[]>();
    for (const r of cur.series) {
      const k = byMonth ? r.day.slice(0, 7) : r.day;
      map.set(k, [...(map.get(k) ?? []), r]);
    }
    return [...map.entries()].map(([k, rows]) => ({ k, rows, t: totals(rows) }));
  }, [cur.series, byMonth]);

  const streams = Object.entries(t.byKind).sort((a, b) => b[1] - a[1]);
  const streamKeys = streams.map(([k]) => k).slice(0, 6);
  const fmtLabel = (k: string) => byMonth
    ? new Date(k + '-01T12:00:00').toLocaleDateString('en-NG', { month: 'short', year: '2-digit' })
    : new Date(k + 'T12:00:00').toLocaleDateString('en-NG', { day: 'numeric', month: 'short' });

  const stackData = buckets.map((b) => ({
    label: fmtLabel(b.k),
    ...Object.fromEntries(streamKeys.map((s) => [s, b.t.byKind[s] ?? 0])),
    other: Object.entries(b.t.byKind).filter(([s]) => !streamKeys.includes(s)).reduce((x, [, v]) => x + v, 0),
  }));
  const flowData = buckets.map((b) => ({ label: fmtLabel(b.k), in: b.t.funding, out: b.t.withdrawals }));

  const tableRows = [...buckets].reverse().map((b) => ({ id: b.k, label: fmtLabel(b.k), ...b.t }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Revenue"
        description="What Felhomes earns (credits to the platform wallet), what members put in and take out, and payment-gateway costs."
        action={<DateRangePicker value={key} onChange={setKey} custom={custom} onCustom={setCustom} />}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard tone="navy" label={`Revenue · ${range.label.toLowerCase()}`} value={naira(t.revenue)} delta={delta(t.revenue, p.revenue)} hint="vs previous period" icon={CircleDollarSign} loading={loading} />
        <StatCard label="Wallet funding" value={compactNaira(t.funding)} delta={delta(t.funding, p.funding)} icon={ArrowDownLeft} loading={loading} hint="money in" />
        <StatCard label="Withdrawals paid" value={compactNaira(t.withdrawals)} delta={delta(t.withdrawals, p.withdrawals)} icon={ArrowUpRight} loading={loading} hint={`${t.withdrawalsCount} payouts`} />
        <StatCard label="Net member inflow" value={compactNaira(t.funding - t.withdrawals)} icon={Wallet} loading={loading} hint="funding − withdrawals" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Paystack volume" value={compactNaira(t.paystackVolume)} hint={`${num(t.paystackCount)} payments · ${naira(t.paystackFees)} fees`} icon={CreditCard} loading={loading} />
        <StatCard label="Marketplace sales" value={compactNaira(t.gmv)} delta={delta(t.gmv, p.gmv)} hint={`${num(t.orders)} vendor orders`} icon={ShoppingBag} loading={loading} />
        <StatCard label="Vendor fees + commission" value={compactNaira((t.byKind.vendorOnboardingFee ?? 0) + (t.byKind.marketplaceCommission ?? 0))} icon={Store} loading={loading} />
        <StatCard label="New members" value={num(t.newUsers)} delta={delta(t.newUsers, p.newUsers)} hint={`${num(t.activations)} activated`} icon={UserCheck} loading={loading} />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader><CardTitle>Revenue by stream</CardTitle><CardDescription>{byMonth ? 'Per month' : 'Per day'}</CardDescription></CardHeader>
          <CardContent>
            {loading ? <Skeleton className="h-[300px]" /> : (
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stackData} margin={{ left: 0, right: 8, top: 8 }}>
                    <CartesianGrid vertical={false} stroke="hsl(40 24% 90%)" />
                    <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axis} minTickGap={20} />
                    <YAxis tickLine={false} axisLine={false} tick={axis} tickFormatter={(v) => compactNaira(v)} width={64} />
                    <Tooltip formatter={(v: number, n: string) => [naira(v), n === 'other' ? 'Other' : revenueLabel(n)]} contentStyle={tip} cursor={{ fill: 'hsl(40 30% 94%)' }} />
                    <Legend formatter={(n) => (n === 'other' ? 'Other' : revenueLabel(String(n)))} wrapperStyle={{ fontSize: 11 }} />
                    {streamKeys.map((s, i) => <Bar key={s} dataKey={s} stackId="r" fill={CHART[i % CHART.length]} radius={i === streamKeys.length - 1 ? [3, 3, 0, 0] : 0} />)}
                    {stackData.some((d) => d.other > 0) && <Bar dataKey="other" stackId="r" fill="#B8BFC9" />}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Revenue mix</CardTitle><CardDescription>{range.label}</CardDescription></CardHeader>
          <CardContent className="space-y-3">
            {loading ? <Skeleton className="h-48" /> : streams.length === 0 ? <p className="py-10 text-center text-sm text-muted-foreground">No revenue in this period.</p> : streams.map(([k, v], i) => (
              <div key={k}>
                <div className="flex justify-between text-sm"><span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: CHART[i % CHART.length] }} />{revenueLabel(k)}</span><span className="font-semibold tabular">{naira(v)}</span></div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full" style={{ width: `${(v / (t.revenue || 1)) * 100}%`, background: CHART[i % CHART.length] }} /></div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader><CardTitle>Money in vs out</CardTitle><CardDescription>Wallet funding vs withdrawals paid</CardDescription></CardHeader>
          <CardContent>
            {loading ? <Skeleton className="h-[240px]" /> : (
              <div className="h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={flowData} margin={{ left: 0, right: 8, top: 8 }}>
                    <CartesianGrid vertical={false} stroke="hsl(40 24% 90%)" />
                    <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axis} minTickGap={20} />
                    <YAxis tickLine={false} axisLine={false} tick={axis} tickFormatter={(v) => compactNaira(v)} width={64} />
                    <Tooltip formatter={(v: number, n) => [naira(v), n === 'in' ? 'Funding' : 'Withdrawals']} contentStyle={tip} />
                    <Line type="monotone" dataKey="in" stroke="#1B3A5C" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="out" stroke="#C49A2E" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Member activity</CardTitle><CardDescription>Wallet movements by type</CardDescription></CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            {[...Object.entries(t.inflow).map(([k, v]) => ({ k, v, dir: 'in' as const })), ...Object.entries(t.outflow).map(([k, v]) => ({ k, v, dir: 'out' as const }))]
              .sort((a, b) => b.v - a.v).slice(0, 10).map((x) => (
                <div key={x.dir + x.k} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 truncate">{x.dir === 'in' ? <ArrowDownLeft className="h-3.5 w-3.5 text-success" /> : <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground" />}{flowLabel(x.k)}</span>
                  <span className="font-semibold tabular">{compactNaira(x.v)}</span>
                </div>
              ))}
            {sumKinds(t.inflow) + sumKinds(t.outflow) === 0 && !loading && <p className="py-8 text-center text-muted-foreground">No movements.</p>}
          </CardContent>
        </Card>
      </div>

      <div>
        <h2 className="mb-3 text-[15px] font-bold">Breakdown</h2>
        <DataTable
          rows={tableRows}
          getId={(r) => r.id}
          loading={loading}
          pageSize={31}
          exportName={`felhomes-revenue-${range.key}`}
          canExport={can('finance.export')}
          columns={[
            { key: 'label', header: byMonth ? 'Month' : 'Day', sortValue: (r) => r.id, cell: (r) => <span className="font-medium">{r.label}</span>, csv: (r) => r.id },
            { key: 'revenue', header: 'Revenue', align: 'right', sortValue: (r) => r.revenue, cell: (r) => <span className="font-semibold">{naira(r.revenue)}</span> },
            { key: 'funding', header: 'Funding', align: 'right', sortValue: (r) => r.funding, cell: (r) => naira(r.funding) },
            { key: 'wd', header: 'Withdrawals', align: 'right', sortValue: (r) => r.withdrawals, cell: (r) => naira(r.withdrawals) },
            { key: 'ps', header: 'Paystack', align: 'right', hideBelow: 'md', sortValue: (r) => r.paystackVolume, cell: (r) => naira(r.paystackVolume) },
            { key: 'fees', header: 'Gateway fees', align: 'right', hideBelow: 'lg', sortValue: (r) => r.paystackFees, cell: (r) => naira(r.paystackFees) },
            { key: 'gmv', header: 'Marketplace', align: 'right', hideBelow: 'md', sortValue: (r) => r.gmv, cell: (r) => naira(r.gmv) },
            { key: 'users', header: 'New members', align: 'right', hideBelow: 'lg', sortValue: (r) => r.newUsers, cell: (r) => r.newUsers },
          ]}
        />
      </div>
    </div>
  );
}
