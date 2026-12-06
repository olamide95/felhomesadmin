'use client';

import { useState } from 'react';
import Link from 'next/link';
import { orderBy, where } from 'firebase/firestore';
import { Banknote, Clock, Landmark, Receipt, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth';
import { useVendor } from '@/lib/vendor';
import { callFn } from '@/lib/functions';
import { naira, dateTime } from '@/lib/format';
import { PageHeader } from '@/components/shared/page-header';
import { StatusBadge } from '@/components/shared/status-badge';
import { EmptyState } from '@/components/shared/empty-state';
import { StatCard } from '@/components/stat-card';
import { DataTable, type Column } from '@/components/data-table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useFirestoreQuery } from '@/hooks/use-firestore-query';
import type { VendorPayout } from '@/lib/marketplace';

export default function VendorEarnings() {
  const { user } = useAuth();
  const { wallet, priv, config, status, commissionPercent, loading: vLoading } = useVendor();
  const { docs, loading, error } = useFirestoreQuery<VendorPayout>('vendor_payouts', [where('ownerUid', '==', user!.uid), orderBy('createdAt', 'desc')], [user!.uid]);
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);

  const balance = wallet?.balance ?? 0;
  const hasBank = !!(priv?.accountNumber && priv?.bankName);
  const n = Number(amount);
  const invalid = !Number.isFinite(n) || n <= 0 ? 'Enter an amount' : n < config.minVendorPayout ? `Minimum is ${naira(config.minVendorPayout)}` : n > balance ? `You can withdraw up to ${naira(balance)}` : null;

  async function request() {
    if (invalid) return;
    setBusy(true);
    try {
      await callFn('vendorRequestPayout', { amount: n });
      toast.success('Payout requested — Felhomes finance will process it shortly.');
      setOpen(false); setAmount('');
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }

  const columns: Column<VendorPayout>[] = [
    { key: 'date', header: 'Requested', sortValue: (p) => p.createdAt?.seconds ?? 0, cell: (p) => dateTime(p.createdAt) },
    { key: 'amount', header: 'Amount', align: 'right', sortValue: (p) => p.amount, cell: (p) => <span className="font-semibold tabular">{naira(p.amount)}</span> },
    { key: 'bank', header: 'To', hideBelow: 'md', cell: (p) => <span className="text-sm">{p.bankName} · ••{String(p.accountNumber ?? '').slice(-4)}</span> },
    { key: 'status', header: 'Status', sortValue: (p) => p.status, cell: (p) => <div><StatusBadge status={p.status} />{p.rejectionReason && <p className="mt-1 text-[11px] text-destructive">{p.rejectionReason}</p>}</div> },
    { key: 'ref', header: 'Reference', hideBelow: 'md', cell: (p) => p.paymentReference ? <span className="font-mono text-xs">{p.paymentReference}</span> : <span className="text-muted-foreground">—</span> },
    { key: 'paid', header: 'Paid', hideBelow: 'lg', cell: (p) => p.paidAt ? dateTime(p.paidAt) : '—' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Earnings" description={`Money from delivered orders, after Felhomes' ${commissionPercent}% commission.`}
        action={<Button variant="gold" disabled={status !== 'active' || balance < config.minVendorPayout || !hasBank} onClick={() => { setAmount(String(Math.floor(balance))); setOpen(true); }}><Banknote /> Request payout</Button>} />

      {!hasBank && !vLoading && (
        <Card className="border-warning/40 bg-warning/5"><CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
          <span className="flex items-center gap-2"><Landmark className="h-4 w-4 text-warning" /> Add a payout account before requesting withdrawals.</span>
          <Button asChild size="sm" variant="outline"><Link href="/vendor/store?tab=bank">Add bank account</Link></Button>
        </CardContent></Card>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard tone="navy" label="Available to withdraw" value={naira(balance)} icon={Wallet} loading={vLoading} hint={`Minimum payout ${naira(config.minVendorPayout)}`} />
        <StatCard label="Awaiting delivery" value={naira(wallet?.pending ?? 0)} icon={Clock} loading={vLoading} hint="Released when orders are delivered" />
        <StatCard label="Payouts in progress" value={naira(wallet?.payoutPending ?? 0)} icon={Banknote} loading={vLoading} />
        <StatCard label="Paid out to date" value={naira(wallet?.paidOut ?? 0)} icon={Receipt} loading={vLoading} hint={`${naira(wallet?.lifetimeSales ?? 0)} total sales · ${naira(wallet?.lifetimeCommission ?? 0)} commission`} />
      </div>

      <div>
        <h2 className="mb-3 font-serif text-lg font-semibold">Payout history</h2>
        <DataTable rows={docs} columns={columns} getId={(p) => p.id} loading={loading} error={error} exportName="my-payouts"
          exportColumns={[{ header: 'Requested', value: (p) => p.createdAt?.toDate?.().toISOString() ?? '' }, { header: 'Amount', value: (p) => p.amount }, { header: 'Bank', value: (p) => p.bankName ?? '' }, { header: 'Account', value: (p) => p.accountNumber ?? '' }, { header: 'Status', value: (p) => p.status }, { header: 'Reference', value: (p) => p.paymentReference ?? '' }, { header: 'Paid', value: (p) => p.paidAt?.toDate?.().toISOString() ?? '' }, { header: 'Note', value: (p) => p.rejectionReason ?? '' }]}
          empty={<EmptyState icon={Banknote} title="No payouts yet" message="Once orders are delivered, request a payout to your bank account." />} />
      </div>

      <Dialog open={open} onOpenChange={(o) => !busy && setOpen(o)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Request payout</DialogTitle>
            <DialogDescription>Paid to {priv?.accountName} · {priv?.bankName} ••{String(priv?.accountNumber ?? '').slice(-4)}</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label>Amount (₦)</Label>
            <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} />
            <div className="flex justify-between text-xs"><span className={invalid ? 'text-destructive' : 'text-muted-foreground'}>{invalid ?? `Balance after: ${naira(balance - n)}`}</span><button className="font-semibold text-primary" onClick={() => setAmount(String(balance))}>Withdraw all</button></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={busy}>Cancel</Button>
            <Button onClick={request} loading={busy} disabled={!!invalid}>Request {Number.isFinite(n) && n > 0 ? naira(n) : ''}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
