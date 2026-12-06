'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { limit, orderBy, where } from 'firebase/firestore';
import { ArrowLeft, Ban, Mail, Phone, RotateCcw, ShieldCheck, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { StatusBadge } from '@/components/shared/status-badge';
import { ValidationWarningDialog } from '@/components/shared/validation-warning-dialog';
import { DataTable } from '@/components/data-table';
import { StatCard } from '@/components/stat-card';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs as Seg, TabsList as SegList, TabsTrigger as SegTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { useFirestoreDoc, useFirestoreQuery } from '@/hooks/use-firestore-query';
import { useAuth } from '@/lib/auth';
import { callFn } from '@/lib/functions';
import { date, dateTime, naira, toDate } from '@/lib/format';
import { flowLabel } from '@/lib/finance';

export default function MemberDetail() {
  const { uid } = useParams<{ uid: string }>();
  const { can } = useAuth();
  const { data: m, loading } = useFirestoreDoc<any>(`users/${uid}`);
  const { data: w } = useFirestoreDoc<any>(can('finance.view') || can('users.view') ? `wallets/${uid}` : null);
  const txs = useFirestoreQuery<any>('transactions', [where('uid', '==', uid), orderBy('createdAt', 'desc'), limit(200)], [uid]);
  const wds = useFirestoreQuery<any>('withdrawal_requests', [where('uid', '==', uid), orderBy('createdAt', 'desc'), limit(100)], [uid], can('withdrawals.view'));
  const [dialog, setDialog] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [adj, setAdj] = useState(false);
  const [adjDir, setAdjDir] = useState<'credit' | 'debit'>('credit');
  const [adjAmount, setAdjAmount] = useState('');
  const [adjReason, setAdjReason] = useState('');
  const [adjConfirm, setAdjConfirm] = useState('');

  if (loading) return <Skeleton className="h-64 w-full" />;
  if (!m) return <p className="py-20 text-center text-muted-foreground">Member not found. <Link href="/admin/users" className="text-primary">Back</Link></p>;

  async function toggle() {
    setBusy(true);
    try {
      await callFn('adminSetUserStatus', { uid, suspended: !m.suspended, reason: reason.trim() });
      toast.success(m.suspended ? 'Member reinstated' : 'Member suspended and signed out');
      setDialog(false); setReason('');
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }

  const adjN = Number(adjAmount);
  const adjInvalid = !Number.isFinite(adjN) || adjN <= 0 ? 'Enter an amount'
    : adjDir === 'debit' && adjN > (w?.balance ?? 0) ? `Balance is only ${naira(w?.balance ?? 0)}`
      : adjReason.trim().length < 5 ? 'Give a clear reason'
        : adjConfirm.trim().toUpperCase() !== adjDir.toUpperCase() ? `Type ${adjDir.toUpperCase()} to confirm` : null;

  async function adjust() {
    if (adjInvalid) return;
    setBusy(true);
    try {
      await callFn('adminAdjustWallet', { uid, direction: adjDir, amount: adjN, reason: adjReason.trim() });
      toast.success(`${naira(adjN)} ${adjDir === 'credit' ? 'credited to' : 'debited from'} ${m.fullName}'s wallet`);
      setAdj(false); setAdjAmount(''); setAdjReason(''); setAdjConfirm('');
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }

  return (
    <div className="space-y-6">
      <Link href="/admin/users" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Members</Link>
      <Card>
        <CardContent className="flex flex-wrap items-center gap-4 p-5">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-navy text-lg font-bold text-white">{(m.fullName ?? '?').slice(0, 2).toUpperCase()}</span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-serif text-2xl font-semibold">{m.fullName}</h1>
              <StatusBadge status={m.suspended ? 'suspended' : m.registrationFeePaid ? 'active' : 'pending'} />
            </div>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
              {m.email && <a href={`mailto:${m.email}`} className="inline-flex items-center gap-1 hover:text-foreground"><Mail className="h-3.5 w-3.5" />{m.email}</a>}
              {m.phone && <a href={`tel:${m.phone}`} className="inline-flex items-center gap-1 hover:text-foreground"><Phone className="h-3.5 w-3.5" />{m.phone}</a>}
              <span>Joined {date(m.createdAt)}</span>
              <span>Code <b className="font-mono text-foreground">{m.referralCode}</b></span>
              {m.sponsorCode && <span>Sponsor <b className="font-mono text-foreground">{m.sponsorCode}</b></span>}
            </div>
            {m.suspended && m.suspensionReason && <p className="mt-2 text-sm text-destructive">Suspended: {m.suspensionReason}</p>}
          </div>
          {can('wallets.credit') && (
            <Button variant="gold" onClick={() => { setAdjDir('credit'); setAdj(true); }}><ShieldCheck /> Adjust wallet</Button>
          )}
          {can('users.manage') && (
            <Button variant={m.suspended ? 'default' : 'outline'} onClick={() => setDialog(true)}>{m.suspended ? <><RotateCcw /> Reinstate</> : <><Ban /> Suspend</>}</Button>
          )}
        </CardContent>
      </Card>
      {w && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard tone="navy" label="Wallet balance" value={naira(w.balance, true)} icon={Wallet} />
          <StatCard label="Pending withdrawals" value={naira(w.pendingWithdrawals)} />
          <StatCard label="Total earnings" value={naira(w.totalEarnings)} hint={`Sponsor ${naira(w.sponsorEarnings)} · Referral ${naira(w.referralEarnings)}`} />
          <StatCard label="Investment returns" value={naira(w.investmentReturns)} />
        </div>
      )}
      <Tabs defaultValue="tx">
        <TabsList>
          <TabsTrigger value="tx">Transactions ({txs.docs.length})</TabsTrigger>
          {can('withdrawals.view') && <TabsTrigger value="wd">Withdrawals ({wds.docs.length})</TabsTrigger>}
        </TabsList>
        <TabsContent value="tx">
          <DataTable
            rows={txs.docs} getId={(t) => t.id} loading={txs.loading} error={txs.error}
            search={(t) => `${t.title} ${t.description} ${t.reference}`}
            exportName={`member-${uid}-transactions`} canExport={can('finance.export')}
            columns={[
              { key: 'when', header: 'When', sortValue: (t) => toDate(t.createdAt)?.getTime() ?? 0, cell: (t) => <span className="text-xs text-muted-foreground">{dateTime(t.createdAt)}</span>, csv: (t) => toDate(t.createdAt)?.toISOString() },
              { key: 'what', header: 'Description', sortValue: (t) => t.title ?? '', cell: (t) => <div><p>{t.title ?? flowLabel(t.kind)}</p><p className="text-xs text-muted-foreground">{t.description}</p></div> },
              { key: 'amt', header: 'Amount', align: 'right', sortValue: (t) => (t.direction === 'debit' ? -1 : 1) * (t.amount ?? 0), cell: (t) => <span className={t.direction === 'credit' ? 'font-semibold text-success' : 'font-semibold'}>{t.direction === 'credit' ? '+' : '−'}{naira(t.amount, true)}</span> },
              { key: 'st', header: 'Status', cell: (t) => <StatusBadge status={t.status ?? 'completed'} /> },
            ]}
          />
        </TabsContent>
        <TabsContent value="wd">
          <DataTable
            rows={wds.docs} getId={(t) => t.id} loading={wds.loading} error={wds.error}
            columns={[
              { key: 'when', header: 'Requested', sortValue: (t) => toDate(t.createdAt)?.getTime() ?? 0, cell: (t) => <span className="text-xs text-muted-foreground">{dateTime(t.createdAt)}</span> },
              { key: 'to', header: 'To', cell: (t) => <span className="text-xs">{t.accountName} · {t.accountNumber} · {t.bankName}</span> },
              { key: 'amt', header: 'Amount', align: 'right', sortValue: (t) => t.amount ?? 0, cell: (t) => <span className="font-semibold">{naira(t.amount, true)}</span> },
              { key: 'st', header: 'Status', cell: (t) => <StatusBadge status={t.status} /> },
            ]}
          />
        </TabsContent>
      </Tabs>
      <Dialog open={adj} onOpenChange={(o) => !busy && setAdj(o)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Adjust {m.fullName}&apos;s wallet</DialogTitle>
            <DialogDescription>Super Admin only. The member is notified, it appears in their transactions, and it&apos;s recorded in the audit log.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Seg value={adjDir} onValueChange={(v) => { setAdjDir(v as 'credit' | 'debit'); setAdjConfirm(''); }}>
              <SegList className="w-full"><SegTrigger value="credit" className="flex-1">Credit</SegTrigger><SegTrigger value="debit" className="flex-1">Debit</SegTrigger></SegList>
            </Seg>
            <div className="space-y-1.5">
              <Label>Amount (₦)</Label>
              <Input inputMode="decimal" value={adjAmount} onChange={(e) => setAdjAmount(e.target.value.replace(/[^\d.]/g, ''))} />
              <p className="text-xs text-muted-foreground">Current balance {naira(w?.balance ?? 0)}{Number.isFinite(adjN) && adjN > 0 ? ` → ${naira((w?.balance ?? 0) + (adjDir === 'credit' ? adjN : -adjN))}` : ''}</p>
            </div>
            <div className="space-y-1.5"><Label>Reason (shown to the member)</Label><Textarea value={adjReason} onChange={(e) => setAdjReason(e.target.value)} placeholder="e.g. Refund for duplicate charge on 3 Dec" /></div>
            <div className="space-y-1.5"><Label>Type <b>{adjDir.toUpperCase()}</b> to confirm</Label><Input value={adjConfirm} onChange={(e) => setAdjConfirm(e.target.value)} autoComplete="off" /></div>
            {adjInvalid && (adjAmount || adjReason) && <p className="text-xs text-destructive">{adjInvalid}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAdj(false)} disabled={busy}>Cancel</Button>
            <Button variant={adjDir === 'debit' ? 'destructive' : 'default'} onClick={adjust} loading={busy} disabled={!!adjInvalid}>{adjDir === 'credit' ? 'Credit' : 'Debit'} {Number.isFinite(adjN) && adjN > 0 ? naira(adjN) : ''}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ValidationWarningDialog
        open={dialog} onOpenChange={setDialog}
        title={m.suspended ? 'Reinstate this member?' : 'Suspend this member?'}
        description={m.suspended ? 'They can sign in to the app again.' : 'They are signed out of the app immediately and can’t sign in. Their wallet is untouched.'}
        confirmLabel={m.suspended ? 'Reinstate' : 'Suspend'} confirmVariant={m.suspended ? 'default' : 'destructive'} loading={busy}
        confirmDisabled={!m.suspended && reason.trim().length < 3} onConfirm={toggle}
      >
        {!m.suspended && <div className="space-y-2"><Label>Reason (internal)</Label><Textarea value={reason} onChange={(e) => setReason(e.target.value)} /></div>}
      </ValidationWarningDialog>
    </div>
  );
}
