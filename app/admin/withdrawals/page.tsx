'use client';

import { useMemo, useState } from 'react';
import { limit, orderBy, where } from 'firebase/firestore';
import { CheckCircle2, Copy, FileDown, Loader2, MoreHorizontal, Send, Wallet, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/page-header';
import { StatusBadge } from '@/components/shared/status-badge';
import { ValidationWarningDialog } from '@/components/shared/validation-warning-dialog';
import { EmptyState } from '@/components/shared/empty-state';
import { DataTable, type Column } from '@/components/data-table';
import { StatCard } from '@/components/stat-card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useFirestoreQuery } from '@/hooks/use-firestore-query';
import { usePeople } from '@/hooks/use-people';
import { useAuth } from '@/lib/auth';
import { callFn, type BulkResult } from '@/lib/functions';
import { downloadCsv, stamp, type CsvColumn } from '@/lib/csv';
import { dateTime, naira, toDate } from '@/lib/format';

interface Withdrawal {
  id: string;
  uid?: string;
  amount?: number;
  bankName?: string;
  bankCode?: string;
  accountNumber?: string;
  accountName?: string;
  status?: string;
  rejectionReason?: string;
  paymentReference?: string;
  createdAt?: any;
  paidAt?: any;
}

const TABS = [
  { v: 'pending', label: 'To pay' },
  { v: 'processing', label: 'Processing' },
  { v: 'paid', label: 'Paid' },
  { v: 'rejected', label: 'Rejected' },
  { v: 'all', label: 'All' },
];

export default function WithdrawalsPage() {
  const { can } = useAuth();
  const canProcess = can('withdrawals.process');
  const canExport = can('withdrawals.export');
  const [tab, setTab] = useState('pending');
  const [payTargets, setPayTargets] = useState<Withdrawal[] | null>(null);
  const [rejectTarget, setRejectTarget] = useState<Withdrawal | null>(null);
  const [reference, setReference] = useState('');
  const [reason, setReason] = useState('');
  const [working, setWorking] = useState(false);

  const constraints = tab === 'all'
    ? [orderBy('createdAt', 'desc'), limit(1000)]
    : [where('status', '==', tab), orderBy('createdAt', 'desc'), limit(1000)];
  const { docs, loading, error } = useFirestoreQuery<Withdrawal>('withdrawal_requests', constraints, [tab]);
  const person = usePeople(docs.map((d) => d.uid));

  const total = useMemo(() => docs.reduce((s, w) => s + (w.amount ?? 0), 0), [docs]);
  const open = (w: Withdrawal) => w.status === 'pending' || w.status === 'processing';

  const bankColumns: CsvColumn<Withdrawal>[] = [
    { header: 'S/N', value: () => '' },
    { header: 'Account Name', value: (w) => w.accountName },
    { header: 'Account Number', value: (w) => w.accountNumber ?? '' },
    { header: 'Bank Name', value: (w) => w.bankName },
    { header: 'Bank Code', value: (w) => w.bankCode ?? '' },
    { header: 'Amount', value: (w) => (w.amount ?? 0).toFixed(2) },
    { header: 'Narration', value: (w) => `Felhomes withdrawal ${w.id.slice(0, 8)}` },
    { header: 'Reference', value: (w) => w.id },
    { header: 'Member', value: (w) => person(w.uid)?.fullName ?? '' },
    { header: 'Email', value: (w) => person(w.uid)?.email ?? '' },
    { header: 'Phone', value: (w) => person(w.uid)?.phone ?? '' },
    { header: 'Requested', value: (w) => toDate(w.createdAt)?.toISOString() ?? '' },
    { header: 'Status', value: (w) => w.status },
    { header: 'Paid reference', value: (w) => w.paymentReference ?? '' },
  ];
  const exportWithSerial = (rows: Withdrawal[]) => {
    let n = 0;
    downloadCsv(`felhomes-withdrawals-${tab}-${stamp()}`, rows, bankColumns.map((c) => (c.header === 'S/N' ? { ...c, value: () => ++n } : c)));
  };

  async function markProcessing(rows: Withdrawal[], clear?: () => void) {
    const ids = rows.filter((r) => r.status === 'pending').map((r) => r.id);
    if (!ids.length) return toast.info('Only pending withdrawals can move to processing.');
    try {
      const r = await callFn<BulkResult>('adminMarkWithdrawalsProcessing', { ids });
      toast.success(`${r.ok.length} moved to processing${r.failed.length ? ` · ${r.failed.length} skipped` : ''}`);
      clear?.();
    } catch (e: any) { toast.error(e.message); }
  }

  async function confirmPaid() {
    if (!payTargets) return;
    setWorking(true);
    try {
      const r = await callFn<BulkResult>('adminMarkWithdrawalsPaid', { ids: payTargets.map((w) => w.id), reference: reference.trim() });
      if (r.ok.length) toast.success(`${r.ok.length} withdrawal${r.ok.length === 1 ? '' : 's'} marked paid`);
      r.failed.forEach((f) => toast.error(`${f.id.slice(0, 8)}: ${f.reason}`));
      setPayTargets(null);
      setReference('');
    } catch (e: any) { toast.error(e.message); } finally { setWorking(false); }
  }

  async function confirmReject() {
    if (!rejectTarget) return;
    setWorking(true);
    try {
      await callFn('adminRejectWithdrawal', { id: rejectTarget.id, reason: reason.trim() });
      toast.success('Rejected — amount returned to the member’s wallet');
      setRejectTarget(null);
      setReason('');
    } catch (e: any) { toast.error(e.message); } finally { setWorking(false); }
  }

  const columns: Column<Withdrawal>[] = [
    {
      key: 'member', header: 'Member',
      sortValue: (w) => person(w.uid)?.fullName ?? w.accountName ?? '',
      cell: (w) => (
        <div className="min-w-0">
          <p className="truncate font-semibold">{person(w.uid)?.fullName ?? w.accountName ?? '—'}</p>
          <p className="truncate text-xs text-muted-foreground">{person(w.uid)?.email ?? w.uid}</p>
        </div>
      ),
    },
    {
      key: 'bank', header: 'Pay to',
      sortValue: (w) => w.bankName ?? '',
      cell: (w) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{w.accountName}</p>
          <button
            onClick={(e) => { e.stopPropagation(); navigator.clipboard.writeText(w.accountNumber ?? ''); toast.success('Account number copied'); }}
            className="group inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            title="Copy account number"
          >
            <span className="font-mono tabular">{w.accountNumber}</span> · {w.bankName}
            <Copy className="h-3 w-3 opacity-0 group-hover:opacity-100" />
          </button>
        </div>
      ),
    },
    { key: 'amount', header: 'Amount', align: 'right', sortValue: (w) => w.amount ?? 0, cell: (w) => <span className="font-semibold">{naira(w.amount, true)}</span> },
    { key: 'created', header: 'Requested', hideBelow: 'md', sortValue: (w) => toDate(w.createdAt)?.getTime() ?? 0, cell: (w) => <span className="text-xs text-muted-foreground">{dateTime(w.createdAt)}</span> },
    {
      key: 'status', header: 'Status', sortValue: (w) => w.status ?? '',
      cell: (w) => (
        <div>
          <StatusBadge status={w.status} />
          {w.status === 'paid' && w.paymentReference && <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">{w.paymentReference}</p>}
          {w.status === 'rejected' && w.rejectionReason && <p className="mt-0.5 max-w-[180px] truncate text-[11px] text-muted-foreground" title={w.rejectionReason}>{w.rejectionReason}</p>}
        </div>
      ),
    },
    {
      key: 'actions', header: '', align: 'right',
      cell: (w) => canProcess && open(w) ? (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <Button size="sm" variant="success" onClick={() => setPayTargets([w])}><CheckCircle2 /> Paid</Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button size="icon" variant="ghost" className="h-8 w-8" aria-label="More"><MoreHorizontal /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {w.status === 'pending' && <DropdownMenuItem onClick={() => markProcessing([w])}><Send /> Mark processing</DropdownMenuItem>}
              <DropdownMenuItem onClick={() => { navigator.clipboard.writeText(`${w.accountName}\n${w.accountNumber}\n${w.bankName}\n${w.amount}`); toast.success('Bank details copied'); }}><Copy /> Copy bank details</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem destructive onClick={() => setRejectTarget(w)}><XCircle /> Reject & refund</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ) : null,
    },
  ];

  const payTotal = (payTargets ?? []).reduce((s, w) => s + (w.amount ?? 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Withdrawals"
        description="Pay members to their bank. Export to CSV for bulk upload, then mark as paid with the bank reference."
        action={canExport && (
          <Button variant="outline" onClick={() => exportWithSerial(docs)} disabled={!docs.length}>
            <FileDown /> Bank CSV ({docs.length})
          </Button>
        )}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard tone={tab === 'pending' ? 'alert' : 'default'} label={tab === 'all' ? 'Total requested' : `${TABS.find((t) => t.v === tab)?.label} · total`} value={naira(total)} hint={`${docs.length} request${docs.length === 1 ? '' : 's'}`} icon={Wallet} loading={loading} />
        <StatCard label="Largest" value={naira(docs.reduce((m, w) => Math.max(m, w.amount ?? 0), 0))} loading={loading} />
        <StatCard label="Oldest open" value={(() => {
          const o = docs.filter(open).map((w) => toDate(w.createdAt)?.getTime() ?? Date.now());
          if (!o.length) return '—';
          const days = Math.floor((Date.now() - Math.min(...o)) / 86400000);
          return days === 0 ? 'Today' : `${days} day${days === 1 ? '' : 's'}`;
        })()} hint="waiting" loading={loading} />
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>{TABS.map((t) => <TabsTrigger key={t.v} value={t.v}>{t.label}</TabsTrigger>)}</TabsList>
      </Tabs>

      <DataTable
        rows={docs}
        columns={columns}
        getId={(w) => w.id}
        loading={loading}
        error={error}
        search={(w) => [person(w.uid)?.fullName, person(w.uid)?.email, w.accountName, w.accountNumber, w.bankName, w.id].join(' ')}
        searchPlaceholder="Name, account number, bank, reference"
        selectable={canProcess || canExport}
        isSelectable={(w) => canExport || open(w)}
        initialSort={{ key: 'created', dir: tab === 'pending' ? 'asc' : 'desc' }}
        exportName={`felhomes-withdrawals-${tab}`}
        exportColumns={bankColumns}
        canExport={canExport}
        bulkActions={(rows, clear) => (
          <>
            {canExport && <Button size="sm" variant="outline" onClick={() => exportWithSerial(rows)}><FileDown /> Bank CSV</Button>}
            {canProcess && rows.some((r) => r.status === 'pending') && <Button size="sm" variant="outline" onClick={() => markProcessing(rows, clear)}><Send /> Mark processing</Button>}
            {canProcess && rows.some(open) && <Button size="sm" variant="success" onClick={() => setPayTargets(rows.filter(open))}><CheckCircle2 /> Mark paid</Button>}
          </>
        )}
        empty={<EmptyState icon={Wallet} title={tab === 'pending' ? 'Nothing to pay' : 'No withdrawals'} message={tab === 'pending' ? 'New member withdrawal requests will appear here.' : 'Try another tab.'} />}
        footer={<span className="tabular">Total shown: <b className="text-foreground">{naira(total)}</b></span>}
      />

      <ValidationWarningDialog
        open={!!payTargets}
        onOpenChange={(o) => !o && setPayTargets(null)}
        title={payTargets && payTargets.length > 1 ? `Mark ${payTargets.length} withdrawals as paid?` : 'Mark withdrawal as paid?'}
        description={`Confirm you have sent ${naira(payTotal, true)} from the bank. Members are notified and this can’t be undone.`}
        confirmLabel="Confirm paid"
        confirmVariant="success"
        loading={working}
        onConfirm={confirmPaid}
      >
        <div className="space-y-2">
          <Label htmlFor="ref">Bank / batch reference <span className="font-normal text-muted-foreground">(recommended)</span></Label>
          <Input id="ref" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="e.g. NIP batch 2026-12-06-01" />
        </div>
      </ValidationWarningDialog>

      <ValidationWarningDialog
        open={!!rejectTarget}
        onOpenChange={(o) => !o && setRejectTarget(null)}
        title="Reject and refund?"
        description={`${naira(rejectTarget?.amount, true)} goes back to ${person(rejectTarget?.uid)?.fullName ?? 'the member'}’s wallet. They’ll see your reason.`}
        confirmLabel={working ? 'Rejecting…' : 'Reject & refund'}
        confirmVariant="destructive"
        loading={working}
        confirmDisabled={reason.trim().length < 3}
        onConfirm={confirmReject}
      >
        <div className="space-y-2">
          <Label htmlFor="reason">Reason</Label>
          <Textarea id="reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Account name doesn’t match the member’s name" />
        </div>
      </ValidationWarningDialog>
      {working && <Loader2 className="hidden" />}
    </div>
  );
}
