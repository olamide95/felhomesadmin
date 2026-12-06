'use client';

import { useMemo, useState } from 'react';
import { limit, orderBy } from 'firebase/firestore';
import { ScrollText } from 'lucide-react';
import { PageHeader } from '@/components/shared/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { DataTable, type Column } from '@/components/data-table';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useFirestoreQuery } from '@/hooks/use-firestore-query';
import { useAuth } from '@/lib/auth';
import { dateTime, humanize, toDate } from '@/lib/format';

interface Log { id: string; actor?: { uid: string; email?: string; name?: string; roleId?: string; kind: string }; action: string; target?: { type: string; id: string; label?: string }; summary: string; meta?: Record<string, unknown>; createdAt?: any }

export default function AuditPage() {
  const { can } = useAuth();
  const { docs, loading, error } = useFirestoreQuery<Log>('audit_logs', [orderBy('createdAt', 'desc'), limit(1000)]);
  const [area, setArea] = useState('all');
  const areas = useMemo(() => [...new Set(docs.map((d) => d.action.split('.')[0]))].sort(), [docs]);
  const rows = area === 'all' ? docs : docs.filter((d) => d.action.startsWith(area + '.'));

  const columns: Column<Log>[] = [
    { key: 'when', header: 'When', sortValue: (l) => toDate(l.createdAt)?.getTime() ?? 0, cell: (l) => <span className="whitespace-nowrap text-xs text-muted-foreground">{dateTime(l.createdAt)}</span>, csv: (l) => toDate(l.createdAt)?.toISOString() },
    {
      key: 'who', header: 'Who', sortValue: (l) => l.actor?.name || l.actor?.email || '',
      cell: (l) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{l.actor?.name || l.actor?.email || (l.actor?.kind === 'vendor' ? 'Vendor' : 'System')}</p>
          <p className="truncate text-xs text-muted-foreground">{l.actor?.kind === 'staff' ? humanize(l.actor.roleId) : humanize(l.actor?.kind)}</p>
        </div>
      ),
      csv: (l) => l.actor?.email || l.actor?.uid,
    },
    { key: 'action', header: 'Action', sortValue: (l) => l.action, cell: (l) => <Badge variant="navy" className="font-mono text-[10.5px]">{l.action}</Badge> },
    { key: 'summary', header: 'What happened', sortValue: (l) => l.summary, cell: (l) => <span className="text-sm">{l.summary}</span> },
    { key: 'target', header: 'Record', hideBelow: 'lg', cell: (l) => <span className="font-mono text-[11px] text-muted-foreground">{l.target?.type}/{(l.target?.id ?? '').slice(0, 24)}</span>, csv: (l) => `${l.target?.type}/${l.target?.id}` },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Audit log" description="An append-only record of every privileged action by staff and vendors. Entries can’t be edited or deleted." />
      <DataTable
        rows={rows} columns={columns} getId={(l) => l.id} loading={loading} error={error}
        search={(l) => `${l.summary} ${l.action} ${l.actor?.email} ${l.actor?.name} ${l.target?.id} ${l.target?.label}`}
        searchPlaceholder="Person, action, record"
        filters={<Select value={area} onValueChange={setArea}><SelectTrigger className="h-10 w-[170px]"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All areas</SelectItem>{areas.map((a) => <SelectItem key={a} value={a}>{humanize(a)}</SelectItem>)}</SelectContent></Select>}
        exportName="felhomes-audit-log"
        canExport={can('reports.export')}
        empty={<EmptyState icon={ScrollText} title="No entries yet" message="Actions taken in the console are recorded here." />}
      />
    </div>
  );
}
