'use client';

import { useMemo, useState } from 'react';
import { limit, orderBy, Timestamp, where } from 'firebase/firestore';
import { ArrowDownLeft, ArrowUpRight, BookOpen } from 'lucide-react';
import { PageHeader } from '@/components/shared/page-header';
import { StatusBadge } from '@/components/shared/status-badge';
import { EmptyState } from '@/components/shared/empty-state';
import { DataTable, type Column } from '@/components/data-table';
import { DateRangePicker, rangeFor, type RangeKey } from '@/components/date-range';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useFirestoreQuery } from '@/hooks/use-firestore-query';
import { usePeople } from '@/hooks/use-people';
import { useAuth } from '@/lib/auth';
import { dateTime, naira, toDate } from '@/lib/format';
import { flowLabel, FLOW_LABELS, REVENUE_LABELS } from '@/lib/finance';

interface Tx { id: string; uid?: string; kind?: string; direction?: 'credit' | 'debit'; status?: string; amount?: number; title?: string; description?: string; reference?: string; provider?: string; createdAt?: any }

const KINDS = [...new Set([...Object.keys(FLOW_LABELS), ...Object.keys(REVENUE_LABELS), 'vendorOnboardingFee', 'marketplaceCommission'])].sort();

export default function LedgerPage() {
  const { can } = useAuth();
  const [key, setKey] = useState<RangeKey>('30d');
  const [custom, setCustom] = useState({ from: '', to: '' });
  const [kind, setKind] = useState('all');
  const [scope, setScope] = useState<'all' | 'platform'>('all');
  const range = useMemo(() => rangeFor(key, custom), [key, custom]);

  const constraints = [
    ...(scope === 'platform' ? [where('uid', '==', '_platform')] : []),
    ...(kind !== 'all' && scope !== 'platform' ? [where('kind', '==', kind)] : []),
    where('createdAt', '>=', Timestamp.fromDate(range.from)),
    where('createdAt', '<=', Timestamp.fromDate(range.to)),
    orderBy('createdAt', 'desc'),
    limit(2000),
  ];
  const { docs, loading, error } = useFirestoreQuery<Tx>('transactions', constraints, [range.from.getTime(), range.to.getTime(), kind, scope]);
  const rows = scope === 'platform' && kind !== 'all' ? docs.filter((d) => d.kind === kind) : docs;
  const person = usePeople(rows.map((r) => (r.uid === '_platform' ? null : r.uid)));
  const credits = rows.filter((r) => r.direction === 'credit').reduce((s, r) => s + (r.amount ?? 0), 0);
  const debits = rows.filter((r) => r.direction === 'debit').reduce((s, r) => s + (r.amount ?? 0), 0);

  const columns: Column<Tx>[] = [
    { key: 'when', header: 'When', sortValue: (t) => toDate(t.createdAt)?.getTime() ?? 0, cell: (t) => <span className="whitespace-nowrap text-xs text-muted-foreground">{dateTime(t.createdAt)}</span>, csv: (t) => toDate(t.createdAt)?.toISOString() },
    {
      key: 'who', header: 'Account', sortValue: (t) => (t.uid === '_platform' ? 'Felhomes' : person(t.uid)?.fullName ?? t.uid ?? ''),
      cell: (t) => t.uid === '_platform'
        ? <span className="font-semibold text-gold-dark">Felhomes (platform)</span>
        : <div className="min-w-0"><p className="truncate font-medium">{person(t.uid)?.fullName ?? '—'}</p><p className="truncate text-xs text-muted-foreground">{person(t.uid)?.email ?? t.uid}</p></div>,
    },
    { key: 'what', header: 'Description', sortValue: (t) => t.kind ?? '', cell: (t) => <div className="min-w-0"><p className="truncate">{t.title ?? flowLabel(t.kind ?? '')}</p><p className="truncate text-xs text-muted-foreground">{t.description}</p></div>, csv: (t) => `${t.title ?? ''} — ${t.description ?? ''}` },
    { key: 'kind', header: 'Type', hideBelow: 'lg', sortValue: (t) => t.kind ?? '', cell: (t) => <span className="text-xs">{flowLabel(t.kind ?? '')}</span> },
    {
      key: 'amt', header: 'Amount', align: 'right', sortValue: (t) => (t.direction === 'debit' ? -1 : 1) * (t.amount ?? 0),
      cell: (t) => <span className={t.direction === 'credit' ? 'font-semibold text-success' : 'font-semibold'}>{t.direction === 'credit' ? '+' : '−'}{naira(t.amount, true)}</span>,
      csv: (t) => (t.direction === 'debit' ? -1 : 1) * (t.amount ?? 0),
    },
    { key: 'status', header: 'Status', hideBelow: 'md', sortValue: (t) => t.status ?? '', cell: (t) => <StatusBadge status={t.status ?? 'completed'} /> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Ledger" description="Every wallet movement across Felhomes. Filter by type, see only platform income, and export for accounting." />
      <DataTable
        rows={rows}
        columns={columns}
        getId={(t) => t.id}
        loading={loading}
        error={error}
        search={(t) => `${t.title} ${t.description} ${t.reference} ${t.uid} ${person(t.uid)?.fullName ?? ''} ${person(t.uid)?.email ?? ''}`}
        searchPlaceholder="Member, reference, description"
        filters={<>
          <DateRangePicker value={key} onChange={setKey} custom={custom} onCustom={setCustom} />
          <Select value={scope} onValueChange={(v) => setScope(v as 'all' | 'platform')}>
            <SelectTrigger className="h-10 w-[150px]"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="all">All accounts</SelectItem><SelectItem value="platform">Platform only</SelectItem></SelectContent>
          </Select>
          <Select value={kind} onValueChange={setKind}>
            <SelectTrigger className="h-10 w-[190px]"><SelectValue /></SelectTrigger>
            <SelectContent className="max-h-72"><SelectItem value="all">All types</SelectItem>{KINDS.map((k) => <SelectItem key={k} value={k}>{flowLabel(k)}</SelectItem>)}</SelectContent>
          </Select>
        </>}
        exportName={`felhomes-ledger-${range.key}`}
        canExport={can('finance.export')}
        exportColumns={[
          { header: 'Date', value: (t) => toDate(t.createdAt)?.toISOString() },
          { header: 'Account', value: (t) => (t.uid === '_platform' ? 'Felhomes platform' : person(t.uid)?.fullName ?? '') },
          { header: 'Email', value: (t) => person(t.uid)?.email ?? '' },
          { header: 'UID', value: (t) => t.uid }, { header: 'Type', value: (t) => t.kind },
          { header: 'Direction', value: (t) => t.direction }, { header: 'Amount', value: (t) => t.amount },
          { header: 'Status', value: (t) => t.status ?? 'completed' }, { header: 'Title', value: (t) => t.title },
          { header: 'Description', value: (t) => t.description }, { header: 'Reference', value: (t) => t.reference },
          { header: 'Transaction ID', value: (t) => t.id },
        ]}
        empty={<EmptyState icon={BookOpen} title="No transactions" message="Nothing matches these filters." />}
        footer={<span className="flex flex-wrap gap-4 tabular"><span className="inline-flex items-center gap-1"><ArrowDownLeft className="h-3 w-3 text-success" />Credits <b className="text-foreground">{naira(credits)}</b></span><span className="inline-flex items-center gap-1"><ArrowUpRight className="h-3 w-3" />Debits <b className="text-foreground">{naira(debits)}</b></span>{docs.length >= 2000 && <span className="text-warning">Showing the latest 2,000 — narrow the date range for more.</span>}</span>}
      />
    </div>
  );
}
