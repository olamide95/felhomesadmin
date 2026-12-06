'use client';

import { useState } from 'react';
import { limit, orderBy, where } from 'firebase/firestore';
import { CreditCard } from 'lucide-react';
import { PageHeader } from '@/components/shared/page-header';
import { StatusBadge } from '@/components/shared/status-badge';
import { EmptyState } from '@/components/shared/empty-state';
import { DataTable, type Column } from '@/components/data-table';
import { StatCard } from '@/components/stat-card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { useFirestoreQuery } from '@/hooks/use-firestore-query';
import { usePeople } from '@/hooks/use-people';
import { useAuth } from '@/lib/auth';
import { dateTime, humanize, naira, toDate } from '@/lib/format';

interface Payment { id: string; uid?: string; purpose?: string; amount?: number; status?: string; description?: string; email?: string; channel?: string; cardLast4?: string; bank?: string; cardBrand?: string; fees?: number; gatewayResponse?: string; flagReason?: string; createdAt?: any; paidAt?: any }

export default function PaymentsPage() {
  const { can } = useAuth();
  const [tab, setTab] = useState('success');
  const constraints = tab === 'all' ? [orderBy('createdAt', 'desc'), limit(1000)] : [where('status', '==', tab), orderBy('createdAt', 'desc'), limit(1000)];
  const { docs, loading, error } = useFirestoreQuery<Payment>('payments', constraints, [tab]);
  const person = usePeople(docs.map((d) => d.uid));
  const volume = docs.filter((d) => d.status === 'success').reduce((s, d) => s + (d.amount ?? 0), 0);
  const fees = docs.reduce((s, d) => s + (d.fees ?? 0), 0);

  const columns: Column<Payment>[] = [
    { key: 'ref', header: 'Reference', sortValue: (p) => p.id, cell: (p) => <span className="font-mono text-xs">{p.id}</span> },
    { key: 'who', header: 'Payer', sortValue: (p) => person(p.uid)?.fullName ?? p.email ?? '', cell: (p) => <div className="min-w-0"><p className="truncate font-medium">{person(p.uid)?.fullName ?? '—'}</p><p className="truncate text-xs text-muted-foreground">{p.email}</p></div> },
    { key: 'for', header: 'For', sortValue: (p) => p.purpose ?? '', cell: (p) => <Badge variant={p.purpose === 'wallet_funding' ? 'navy' : 'gold'}>{humanize(p.purpose)}</Badge> },
    { key: 'amt', header: 'Amount', align: 'right', sortValue: (p) => p.amount ?? 0, cell: (p) => <span className="font-semibold">{naira(p.amount, true)}</span> },
    { key: 'ch', header: 'Method', hideBelow: 'md', sortValue: (p) => p.channel ?? '', cell: (p) => <span className="text-xs">{p.channel ? humanize(p.channel) : '—'}{p.cardLast4 ? ` •••• ${p.cardLast4}` : ''}{p.bank ? ` · ${p.bank}` : ''}</span> },
    { key: 'fee', header: 'Fee', align: 'right', hideBelow: 'lg', sortValue: (p) => p.fees ?? 0, cell: (p) => (p.fees != null ? naira(p.fees, true) : '—') },
    { key: 'st', header: 'Status', sortValue: (p) => p.status ?? '', cell: (p) => <div><StatusBadge status={p.status} />{(p.flagReason || p.gatewayResponse) && p.status !== 'success' && <p className="mt-0.5 max-w-[160px] truncate text-[10.5px] text-muted-foreground" title={p.flagReason ?? p.gatewayResponse}>{p.flagReason ?? p.gatewayResponse}</p>}</div> },
    { key: 'when', header: 'Started', hideBelow: 'md', sortValue: (p) => toDate(p.createdAt)?.getTime() ?? 0, cell: (p) => <span className="text-xs text-muted-foreground">{dateTime(p.createdAt)}</span>, csv: (p) => toDate(p.createdAt)?.toISOString() },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Paystack payments" description="Online payments, verified with Paystack on the server before any wallet is credited. Flagged payments need a look." />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Successful volume (shown)" value={naira(volume)} icon={CreditCard} loading={loading} />
        <StatCard label="Gateway fees (shown)" value={naira(fees, true)} loading={loading} />
        <StatCard label="Payments shown" value={docs.length} loading={loading} />
      </div>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="success">Successful</TabsTrigger>
          <TabsTrigger value="pending">Pending</TabsTrigger>
          <TabsTrigger value="initialized">Started</TabsTrigger>
          <TabsTrigger value="failed">Failed</TabsTrigger>
          <TabsTrigger value="abandoned">Abandoned</TabsTrigger>
          <TabsTrigger value="flagged">Flagged</TabsTrigger>
          <TabsTrigger value="all">All</TabsTrigger>
        </TabsList>
      </Tabs>
      <DataTable
        rows={docs} columns={columns} getId={(p) => p.id} loading={loading} error={error}
        search={(p) => `${p.id} ${p.email} ${person(p.uid)?.fullName ?? ''} ${p.description}`}
        searchPlaceholder="Reference, email or name"
        initialSort={{ key: 'when', dir: 'desc' }}
        exportName={`felhomes-paystack-${tab}`}
        canExport={can('finance.export')}
        empty={<EmptyState icon={CreditCard} title="No payments" message="Paystack payments appear here as members pay." />}
      />
    </div>
  );
}
