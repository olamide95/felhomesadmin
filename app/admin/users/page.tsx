'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { limit, orderBy } from 'firebase/firestore';
import { Users } from 'lucide-react';
import { PageHeader } from '@/components/shared/page-header';
import { StatusBadge } from '@/components/shared/status-badge';
import { EmptyState } from '@/components/shared/empty-state';
import { DataTable, type Column } from '@/components/data-table';
import { StatCard } from '@/components/stat-card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useFirestoreQuery } from '@/hooks/use-firestore-query';
import { useCount } from '@/hooks/use-stats';
import { useAuth } from '@/lib/auth';
import { date, num, toDate } from '@/lib/format';

export interface Member { id: string; fullName?: string; email?: string; phone?: string; referralCode?: string; sponsorCode?: string; registrationFeePaid?: boolean; suspended?: boolean; createdAt?: any }

const stateOf = (m: Member) => (m.suspended ? 'suspended' : m.registrationFeePaid ? 'active' : 'pending_payment');

export default function MembersPage() {
  const router = useRouter();
  const { can } = useAuth();
  const [tab, setTab] = useState('all');
  const { docs, loading, error } = useFirestoreQuery<Member>('users', [orderBy('createdAt', 'desc'), limit(3000)]);
  const total = useCount('users', [], 'total');
  const rows = useMemo(() => (tab === 'all' ? docs : docs.filter((m) => stateOf(m) === tab)), [docs, tab]);
  const active = docs.filter((m) => m.registrationFeePaid && !m.suspended).length;

  const columns: Column<Member>[] = [
    {
      key: 'name', header: 'Member', sortValue: (m) => m.fullName ?? '',
      cell: (m) => (
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-navy-soft text-xs font-bold text-navy">{(m.fullName ?? m.email ?? '?').slice(0, 2).toUpperCase()}</span>
          <div className="min-w-0"><p className="truncate font-semibold">{m.fullName || '—'}</p><p className="truncate text-xs text-muted-foreground">{m.email}</p></div>
        </div>
      ),
    },
    { key: 'phone', header: 'Phone', hideBelow: 'md', sortValue: (m) => m.phone ?? '', cell: (m) => <span className="text-sm">{m.phone || '—'}</span> },
    { key: 'code', header: 'Referral code', hideBelow: 'lg', sortValue: (m) => m.referralCode ?? '', cell: (m) => <span className="font-mono text-xs">{m.referralCode}</span> },
    { key: 'sponsor', header: 'Sponsor', hideBelow: 'lg', sortValue: (m) => m.sponsorCode ?? '', cell: (m) => <span className="font-mono text-xs text-muted-foreground">{m.sponsorCode || '—'}</span> },
    { key: 'state', header: 'Status', sortValue: stateOf, cell: (m) => <StatusBadge status={stateOf(m) === 'pending_payment' ? 'pending' : stateOf(m)} /> },
    { key: 'joined', header: 'Joined', hideBelow: 'sm', sortValue: (m) => toDate(m.createdAt)?.getTime() ?? 0, cell: (m) => <span className="text-xs text-muted-foreground">{date(m.createdAt)}</span>, csv: (m) => toDate(m.createdAt)?.toISOString() },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Members" description="Everyone who has signed up in the Felhomes app. Open a member to see their wallet, transactions and withdrawals." />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Total members" value={total == null ? '—' : num(total)} icon={Users} loading={total == null} />
        <StatCard label="Active (fee paid)" value={num(active)} hint="of the latest loaded" loading={loading} />
        <StatCard label="Awaiting activation" value={num(docs.filter((m) => !m.registrationFeePaid && !m.suspended).length)} loading={loading} />
      </div>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="active">Active</TabsTrigger>
          <TabsTrigger value="pending_payment">Not activated</TabsTrigger>
          <TabsTrigger value="suspended">Suspended</TabsTrigger>
        </TabsList>
      </Tabs>
      <DataTable
        rows={rows} columns={columns} getId={(m) => m.id} loading={loading} error={error}
        onRowClick={(m) => router.push(`/admin/users/${m.id}`)}
        search={(m) => `${m.fullName} ${m.email} ${m.phone} ${m.referralCode} ${m.sponsorCode} ${m.id}`}
        searchPlaceholder="Name, email, phone, referral code"
        exportName={`felhomes-members-${tab}`}
        canExport={can('reports.export')}
        empty={<EmptyState icon={Users} title="No members" message="Nothing matches." />}
        footer={docs.length >= 3000 ? <span className="text-warning">Showing the newest 3,000 members. Use search with an exact email for older accounts.</span> : undefined}
      />
    </div>
  );
}
