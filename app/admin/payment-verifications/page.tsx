'use client';

import { useState } from 'react';
import { limit, orderBy, where } from 'firebase/firestore';
import { CheckCircle2, ExternalLink, FileText, ReceiptText, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/page-header';
import { StatusBadge } from '@/components/shared/status-badge';
import { EmptyState } from '@/components/shared/empty-state';
import { DataTable, type Column } from '@/components/data-table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useFirestoreQuery } from '@/hooks/use-firestore-query';
import { useAuth } from '@/lib/auth';
import { callFn } from '@/lib/functions';
import { date, dateTime, naira, toDate } from '@/lib/format';

interface Verification {
  id: string;
  uid?: string;
  userFullName?: string;
  userEmail?: string;
  kind?: string;
  kindLabel?: string;
  amount?: number;
  bankName?: string;
  senderAccountName?: string;
  senderAccountNumber?: string;
  transferDate?: any;
  notes?: string;
  receiptUrl?: string;
  status?: string;
  rejectionReason?: string;
  approvalNote?: string;
  createdAt?: any;
  reviewedAt?: any;
}

const isPdf = (url?: string) => !!url && /\.pdf/i.test(decodeURIComponent(url.split('?')[0]));

export default function ReceiptsPage() {
  const { can } = useAuth();
  const canVerify = can('payments.verify');
  const canCredit = can('wallets.credit');
  const [tab, setTab] = useState('pending');
  const [open, setOpen] = useState<Verification | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<'approve' | 'reject' | null>(null);

  const constraints = tab === 'all'
    ? [orderBy('createdAt', 'desc'), limit(500)]
    : [where('status', '==', tab), orderBy('createdAt', 'desc'), limit(500)];
  const { docs, loading, error } = useFirestoreQuery<Verification>('payment_verifications', constraints, [tab]);

  async function decide(decision: 'approve' | 'reject') {
    if (!open) return;
    if (decision === 'reject' && note.trim().length < 3) return toast.error('Write a short reason for the member.');
    setBusy(decision);
    try {
      await callFn('adminReviewPaymentVerification', { id: open.id, decision, note: note.trim() });
      toast.success(decision === 'approve'
        ? open.kind === 'registrationFee' ? 'Approved — account activated and commissions paid' : `Approved — ${naira(open.amount)} credited`
        : 'Receipt rejected');
      setOpen(null);
      setNote('');
    } catch (e: any) { toast.error(e.message); } finally { setBusy(null); }
  }

  const columns: Column<Verification>[] = [
    {
      key: 'member', header: 'Member', sortValue: (v) => v.userFullName ?? '',
      cell: (v) => (
        <div className="min-w-0">
          <p className="truncate font-semibold">{v.userFullName || '—'}</p>
          <p className="truncate text-xs text-muted-foreground">{v.userEmail}</p>
        </div>
      ),
    },
    { key: 'kind', header: 'For', sortValue: (v) => v.kindLabel ?? v.kind ?? '', cell: (v) => <Badge variant={v.kind === 'registrationFee' ? 'gold' : 'navy'}>{v.kindLabel ?? v.kind}</Badge> },
    {
      key: 'sender', header: 'Sent from', hideBelow: 'md', sortValue: (v) => v.senderAccountName ?? '',
      cell: (v) => (
        <div className="min-w-0 text-xs">
          <p className="truncate font-medium text-foreground">{v.senderAccountName}</p>
          <p className="truncate text-muted-foreground">{v.bankName} · {v.senderAccountNumber}</p>
        </div>
      ),
    },
    { key: 'amount', header: 'Amount', align: 'right', sortValue: (v) => v.amount ?? 0, cell: (v) => <span className="font-semibold">{naira(v.amount, true)}</span> },
    { key: 'created', header: 'Submitted', hideBelow: 'lg', sortValue: (v) => toDate(v.createdAt)?.getTime() ?? 0, cell: (v) => <span className="text-xs text-muted-foreground">{dateTime(v.createdAt)}</span> },
    { key: 'status', header: 'Status', sortValue: (v) => v.status ?? '', cell: (v) => <StatusBadge status={v.status} /> },
    {
      key: 'act', header: '', align: 'right',
      cell: (v) => <Button size="sm" variant={v.status === 'pending' && canVerify ? 'default' : 'outline'} onClick={(e) => { e.stopPropagation(); setOpen(v); setNote(''); }}>{v.status === 'pending' && canVerify ? 'Review' : 'View'}</Button>,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Bank receipts" description="Bank-transfer payments members submitted for confirmation. Approving credits the wallet (or activates the account) instantly." />
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="pending">To verify</TabsTrigger>
          <TabsTrigger value="approved">Approved</TabsTrigger>
          <TabsTrigger value="rejected">Rejected</TabsTrigger>
          <TabsTrigger value="all">All</TabsTrigger>
        </TabsList>
      </Tabs>
      <DataTable
        rows={docs}
        columns={columns}
        getId={(v) => v.id}
        loading={loading}
        error={error}
        onRowClick={(v) => { setOpen(v); setNote(''); }}
        search={(v) => [v.userFullName, v.userEmail, v.senderAccountName, v.senderAccountNumber, v.bankName, v.kindLabel].join(' ')}
        searchPlaceholder="Member, sender, bank"
        initialSort={{ key: 'created', dir: tab === 'pending' ? 'asc' : 'desc' }}
        exportName={`felhomes-receipts-${tab}`}
        canExport={can('finance.export')}
        exportColumns={[
          { header: 'Member', value: (v) => v.userFullName }, { header: 'Email', value: (v) => v.userEmail },
          { header: 'For', value: (v) => v.kindLabel ?? v.kind }, { header: 'Amount', value: (v) => v.amount },
          { header: 'Sender name', value: (v) => v.senderAccountName }, { header: 'Sender account', value: (v) => v.senderAccountNumber },
          { header: 'Bank', value: (v) => v.bankName }, { header: 'Transfer date', value: (v) => toDate(v.transferDate)?.toISOString() ?? v.transferDate },
          { header: 'Submitted', value: (v) => toDate(v.createdAt)?.toISOString() }, { header: 'Status', value: (v) => v.status },
          { header: 'Receipt', value: (v) => v.receiptUrl },
        ]}
        empty={<EmptyState icon={ReceiptText} title={tab === 'pending' ? 'No receipts waiting' : 'Nothing here'} message="Receipts members upload from the app appear here." />}
      />

      <Dialog open={!!open} onOpenChange={(o) => !o && !busy && setOpen(null)}>
        <DialogContent className="max-w-3xl">
          {open && (
            <>
              <DialogHeader>
                <DialogTitle>{open.kindLabel ?? open.kind} · {naira(open.amount, true)}</DialogTitle>
                <DialogDescription>{open.userFullName} · {open.userEmail}</DialogDescription>
              </DialogHeader>
              <div className="grid gap-5 md:grid-cols-[1.2fr_1fr]">
                <div className="overflow-hidden rounded-lg border bg-secondary/50">
                  {!open.receiptUrl ? (
                    <div className="flex h-72 items-center justify-center text-sm text-muted-foreground">No receipt attached</div>
                  ) : isPdf(open.receiptUrl) ? (
                    <a href={open.receiptUrl} target="_blank" rel="noreferrer" className="flex h-72 flex-col items-center justify-center gap-2 text-sm font-semibold text-primary">
                      <FileText className="h-8 w-8" /> Open PDF receipt
                    </a>
                  ) : (
                    <a href={open.receiptUrl} target="_blank" rel="noreferrer" title="Open full size">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={open.receiptUrl} alt="Receipt" className="max-h-[420px] w-full object-contain" />
                    </a>
                  )}
                </div>
                <div className="space-y-4 text-sm">
                  <dl className="grid grid-cols-[110px_1fr] gap-x-3 gap-y-2">
                    <dt className="text-muted-foreground">Amount</dt><dd className="font-semibold tabular">{naira(open.amount, true)}</dd>
                    <dt className="text-muted-foreground">Sender</dt><dd>{open.senderAccountName || '—'}</dd>
                    <dt className="text-muted-foreground">Account</dt><dd className="font-mono">{open.senderAccountNumber || '—'}</dd>
                    <dt className="text-muted-foreground">Bank</dt><dd>{open.bankName || '—'}</dd>
                    <dt className="text-muted-foreground">Transfer date</dt><dd>{date(open.transferDate)}</dd>
                    <dt className="text-muted-foreground">Submitted</dt><dd>{dateTime(open.createdAt)}</dd>
                    <dt className="text-muted-foreground">Status</dt><dd><StatusBadge status={open.status} /></dd>
                  </dl>
                  {open.notes && <p className="rounded-lg bg-secondary px-3 py-2 text-xs">“{open.notes}”</p>}
                  {open.status === 'rejected' && open.rejectionReason && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">Rejected: {open.rejectionReason}</p>}
                  {open.receiptUrl && (
                    <a href={open.receiptUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
                      Open original <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  {open.status === 'pending' && canVerify && (
                    <div className="space-y-2 border-t pt-4">
                      <p className="text-xs text-muted-foreground">Check the amount arrived in the Felhomes account before approving.</p>
                      <Label htmlFor="note">Note <span className="font-normal text-muted-foreground">(required to reject)</span></Label>
                      <Textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Transfer not found on statement" className="min-h-[70px]" />
                    </div>
                  )}
                </div>
              </div>
              {open.status === 'pending' && canVerify && (
                <DialogFooter>
                  <Button variant="outline" onClick={() => decide('reject')} loading={busy === 'reject'} disabled={!!busy}><XCircle /> Reject</Button>
                  {!canCredit && <p className="mr-auto self-center text-xs text-muted-foreground">Approving credits a wallet — Super Admin only.</p>}
                  <Button variant="success" onClick={() => decide('approve')} loading={busy === 'approve'} disabled={!!busy || !canCredit}>
                    <CheckCircle2 /> {open.kind === 'registrationFee' ? 'Approve & activate' : `Approve & credit ${naira(open.amount)}`}
                  </Button>
                </DialogFooter>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
