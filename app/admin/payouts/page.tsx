'use client';

import { useState } from 'react';
import { limit, orderBy, where } from 'firebase/firestore';
import { Banknote, CheckCircle2, Copy, FileDown, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/page-header';
import { StatusBadge } from '@/components/shared/status-badge';
import { EmptyState } from '@/components/shared/empty-state';
import { ValidationWarningDialog } from '@/components/shared/validation-warning-dialog';
import { DataTable, type Column } from '@/components/data-table';
import { StatCard } from '@/components/stat-card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useFirestoreQuery } from '@/hooks/use-firestore-query';
import { useAuth } from '@/lib/auth';
import { callFn, type BulkResult } from '@/lib/functions';
import { downloadCsv, stamp, type CsvColumn } from '@/lib/csv';
import { dateTime, naira, toDate } from '@/lib/format';
import type { VendorPayout } from '@/lib/marketplace';

export default function PayoutsPage() {
  const { can } = useAuth();
  const canProcess = can('payouts.process');
  const [tab, setTab] = useState('pending');
  const [pay, setPay] = useState<VendorPayout[] | null>(null);
  const [reject, setReject] = useState<VendorPayout | null>(null);
  const [ref, setRef] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const constraints = tab === 'all' ? [orderBy('createdAt', 'desc'), limit(1000)] : [where('status', '==', tab), orderBy('createdAt', 'desc'), limit(1000)];
  const { docs, loading, error } = useFirestoreQuery<VendorPayout>('vendor_payouts', constraints, [tab]);
  const total = docs.reduce((s, p) => s + p.amount, 0);
  const open = (p: VendorPayout) => p.status === 'pending' || p.status === 'processing';

  const bankCsv: CsvColumn<VendorPayout>[] = [
    { header: 'S/N', value: () => '' },
    { header: 'Account Name', value: (p) => p.accountName }, { header: 'Account Number', value: (p) => p.accountNumber },
    { header: 'Bank Name', value: (p) => p.bankName }, { header: 'Bank Code', value: (p) => p.bankCode ?? '' },
    { header: 'Amount', value: (p) => p.amount.toFixed(2) }, { header: 'Narration', value: (p) => `Felhomes vendor payout ${p.id.slice(0, 8)}` },
    { header: 'Reference', value: (p) => p.id }, { header: 'Vendor', value: (p) => p.vendorName },
    { header: 'Requested', value: (p) => toDate(p.createdAt)?.toISOString() }, { header: 'Status', value: (p) => p.status },
  ];
  const exportBank = (rows: VendorPayout[]) => {
    let n = 0;
    downloadCsv(`felhomes-vendor-payouts-${tab}-${stamp()}`, rows, bankCsv.map((c) => (c.header === 'S/N' ? { ...c, value: () => ++n } : c)));
  };

  async function confirmPay() {
    if (!pay) return;
    setBusy(true);
    try {
      const r = await callFn<BulkResult>('adminMarkPayoutsPaid', { ids: pay.map((p) => p.id), reference: ref.trim() });
      if (r.ok.length) toast.success(`${r.ok.length} payout${r.ok.length === 1 ? '' : 's'} marked paid`);
      r.failed.forEach((f) => toast.error(`${f.id.slice(0, 8)}: ${f.reason}`));
      setPay(null); setRef('');
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }
  async function confirmReject() {
    if (!reject) return;
    setBusy(true);
    try {
      await callFn('adminRejectPayout', { id: reject.id, reason: reason.trim() });
      toast.success('Payout rejected — amount returned to the vendor balance');
      setReject(null); setReason('');
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }

  const columns: Column<VendorPayout>[] = [
    { key: 'vendor', header: 'Vendor', sortValue: (p) => p.vendorName ?? '', cell: (p) => <span className="font-semibold">{p.vendorName}</span> },
    {
      key: 'bank', header: 'Pay to', sortValue: (p) => p.bankName ?? '',
      cell: (p) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{p.accountName}</p>
          <button onClick={(e) => { e.stopPropagation(); navigator.clipboard.writeText(p.accountNumber ?? ''); toast.success('Account number copied'); }} className="group inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
            <span className="font-mono">{p.accountNumber}</span> · {p.bankName}<Copy className="h-3 w-3 opacity-0 group-hover:opacity-100" />
          </button>
        </div>
      ),
    },
    { key: 'amount', header: 'Amount', align: 'right', sortValue: (p) => p.amount, cell: (p) => <span className="font-semibold">{naira(p.amount, true)}</span> },
    { key: 'created', header: 'Requested', hideBelow: 'md', sortValue: (p) => toDate(p.createdAt)?.getTime() ?? 0, cell: (p) => <span className="text-xs text-muted-foreground">{dateTime(p.createdAt)}</span> },
    { key: 'status', header: 'Status', sortValue: (p) => p.status, cell: (p) => <div><StatusBadge status={p.status} />{p.paymentReference && <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">{p.paymentReference}</p>}</div> },
    {
      key: 'act', header: '', align: 'right',
      cell: (p) => canProcess && open(p) ? (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <Button size="sm" variant="outline" onClick={() => setReject(p)} aria-label="Reject"><XCircle /></Button>
          <Button size="sm" variant="success" onClick={() => setPay([p])}><CheckCircle2 /> Paid</Button>
        </div>
      ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Vendor payouts"
        description="Vendors request payouts from their delivered-order earnings. Pay them by bank, then record the reference."
        action={can('finance.export') && <Button variant="outline" onClick={() => exportBank(docs)} disabled={!docs.length}><FileDown /> Bank CSV ({docs.length})</Button>}
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Total shown" value={naira(total)} hint={`${docs.length} payout${docs.length === 1 ? '' : 's'}`} icon={Banknote} loading={loading} tone={tab === 'pending' && docs.length ? 'alert' : 'default'} />
      </div>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="pending">To pay</TabsTrigger>
          <TabsTrigger value="paid">Paid</TabsTrigger>
          <TabsTrigger value="rejected">Rejected</TabsTrigger>
          <TabsTrigger value="all">All</TabsTrigger>
        </TabsList>
      </Tabs>
      <DataTable
        rows={docs}
        columns={columns}
        getId={(p) => p.id}
        loading={loading}
        error={error}
        search={(p) => `${p.vendorName} ${p.accountName} ${p.accountNumber} ${p.bankName} ${p.id}`}
        selectable={canProcess || can('finance.export')}
        isSelectable={(p) => can('finance.export') || open(p)}
        initialSort={{ key: 'created', dir: tab === 'pending' ? 'asc' : 'desc' }}
        exportName={`felhomes-vendor-payouts-${tab}`}
        exportColumns={bankCsv}
        canExport={can('finance.export')}
        bulkActions={(rows) => (
          <>
            {can('finance.export') && <Button size="sm" variant="outline" onClick={() => exportBank(rows)}><FileDown /> Bank CSV</Button>}
            {canProcess && rows.some(open) && <Button size="sm" variant="success" onClick={() => setPay(rows.filter(open))}><CheckCircle2 /> Mark paid</Button>}
          </>
        )}
        empty={<EmptyState icon={Banknote} title="No payouts" message="Vendor payout requests show up here." />}
        footer={<span className="tabular">Total shown: <b className="text-foreground">{naira(total)}</b></span>}
      />
      <ValidationWarningDialog
        open={!!pay} onOpenChange={(o) => !o && setPay(null)}
        title={pay && pay.length > 1 ? `Mark ${pay.length} payouts as paid?` : 'Mark payout as paid?'}
        description={`Confirm ${naira((pay ?? []).reduce((s, p) => s + p.amount, 0), true)} has left the bank.`}
        confirmLabel="Confirm paid" confirmVariant="success" loading={busy} onConfirm={confirmPay}
      >
        <div className="space-y-2"><Label>Bank / batch reference</Label><Input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="e.g. NIP-2026-12-06-02" /></div>
      </ValidationWarningDialog>
      <ValidationWarningDialog
        open={!!reject} onOpenChange={(o) => !o && setReject(null)}
        title="Reject payout?" description={`${naira(reject?.amount, true)} returns to ${reject?.vendorName}’s available balance.`}
        confirmLabel="Reject" confirmVariant="destructive" loading={busy} confirmDisabled={reason.trim().length < 3} onConfirm={confirmReject}
      >
        <div className="space-y-2"><Label>Reason</Label><Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Account name doesn’t match the business" /></div>
      </ValidationWarningDialog>
    </div>
  );
}
