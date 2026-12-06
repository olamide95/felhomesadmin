'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { CheckCircle2, ChevronDown, Clock, CreditCard, Lock, PartyPopper, ShieldCheck, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { db } from '@/lib/firebase';
import { useAuth } from '@/lib/auth';
import { useVendor, onboardingChecklist } from '@/lib/vendor';
import { callFn } from '@/lib/functions';
import { naira, dateTime } from '@/lib/format';
import { PageHeader } from '@/components/shared/page-header';
import { StoreProfileForm, VerificationForm, PayoutAccountForm } from '@/components/marketplace/store-forms';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

function Step({ n, title, done, open, onToggle, children, locked }: {
  n: number; title: string; done: boolean; open: boolean; onToggle: () => void; children: React.ReactNode; locked?: boolean;
}) {
  return (
    <Card className={cn(open && 'ring-1 ring-primary/15')}>
      <button onClick={onToggle} disabled={locked} className="flex w-full items-center gap-4 p-5 text-left disabled:cursor-not-allowed">
        <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold', done ? 'bg-success text-white' : 'bg-navy-soft text-navy')}>
          {done ? <CheckCircle2 className="h-5 w-5" /> : locked ? <Lock className="h-4 w-4" /> : n}
        </span>
        <span className="flex-1">
          <span className="block font-bold">{title}</span>
          <span className="text-xs text-muted-foreground">{done ? 'Complete' : locked ? 'Finish the steps above first' : 'Required'}</span>
        </span>
        {!locked && <ChevronDown className={cn('h-5 w-5 text-muted-foreground transition-transform', open && 'rotate-180')} />}
      </button>
      {open && !locked && <CardContent className="border-t pt-5">{children}</CardContent>}
    </Card>
  );
}

function Onboarding() {
  const router = useRouter();
  const params = useSearchParams();
  const { user } = useAuth();
  const { vendor, priv, status, config } = useVendor();
  const steps = onboardingChecklist(vendor, priv);
  const firstOpen = steps.findIndex((s) => !s.done);
  const [open, setOpen] = useState<string | null>(steps[firstOpen]?.key ?? null);
  const [paying, setPaying] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [resubmitting, setResubmitting] = useState(false);
  const verifiedRef = useRef(false);
  const readyToPay = steps.slice(0, 3).every((s) => s.done);

  // Coming back from Paystack: confirm on the server.
  useEffect(() => {
    if (verifiedRef.current) return;
    if (params.get('cancelled')) {
      verifiedRef.current = true;
      toast.info('Payment cancelled. You can try again when ready.');
      router.replace('/vendor/onboarding');
      return;
    }
    const reference = params.get('reference') ?? params.get('trxref');
    if (!reference) return;
    verifiedRef.current = true;
    setVerifying(true);
    callFn<{ status: string; message?: string }>('paystackVerify', { reference })
      .then((r) => {
        if (r.status === 'success') toast.success('Payment received — your application is with our team.');
        else if (r.status === 'pending') toast.info('Your bank is still confirming the payment. This page updates on its own.');
        else toast.error(r.message ? `Payment not completed: ${r.message}` : 'Payment was not completed.');
      })
      .catch((e) => toast.error(e.message))
      .finally(() => { setVerifying(false); router.replace('/vendor/onboarding'); });
  }, [params, router]);

  async function pay() {
    if (!vendor) return;
    setPaying(true);
    try {
      const r = await callFn<{ authorizationUrl: string }>('paystackInitialize', {
        purpose: 'vendor_onboarding',
        context: { type: 'vendor', id: vendor.id },
        description: `Vendor onboarding — ${vendor.name}`,
        callbackUrl: `${window.location.origin}/vendor/onboarding`,
      });
      window.location.assign(r.authorizationUrl);
    } catch (e: any) {
      toast.error(e.message);
      setPaying(false);
    }
  }

  async function resubmit() {
    if (!vendor) return;
    setResubmitting(true);
    try {
      await updateDoc(doc(db, 'vendors', vendor.id), { status: 'pending_review', updatedAt: serverTimestamp() });
      toast.success('Resubmitted for review');
    } catch (e: any) { toast.error(e.message); } finally { setResubmitting(false); }
  }

  if (!vendor || !user) return null;

  const banner = status === 'pending_review' ? (
    <Card className="border-gold/30 bg-gold-soft/50">
      <CardContent className="flex items-start gap-4 p-5">
        <Clock className="mt-0.5 h-6 w-6 shrink-0 text-gold-dark" />
        <div>
          <p className="font-bold">Your application is being reviewed</p>
          <p className="mt-1 text-sm text-muted-foreground">Fee received{vendor.onboardingPaidAt ? ` on ${dateTime(vendor.onboardingPaidAt)}` : ''}. Our team checks your details, usually within one working day. You&apos;ll get access to your dashboard here automatically once approved. You can still update the details below.</p>
        </div>
      </CardContent>
    </Card>
  ) : status === 'rejected' ? (
    <Card className="border-destructive/30 bg-destructive/5">
      <CardContent className="flex flex-wrap items-start gap-4 p-5">
        <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-destructive" />
        <div className="min-w-0 flex-1">
          <p className="font-bold">Your application needs changes</p>
          <p className="mt-1 text-sm">{vendor.rejectionReason ?? 'Please review your details.'}</p>
          <p className="mt-1 text-xs text-muted-foreground">Fix the details below, then resubmit. You won&apos;t be charged again.</p>
        </div>
        {vendor.onboardingFeePaid && <Button onClick={resubmit} loading={resubmitting} disabled={!readyToPay}>Resubmit for review</Button>}
      </CardContent>
    </Card>
  ) : null;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader
        eyebrow="Vendor onboarding"
        title={status === 'pending_payment' ? 'Get your store approved' : status === 'pending_review' ? 'Almost there' : 'Update your application'}
        description={status === 'pending_payment' ? 'Complete these four steps. Your store goes live as soon as Felhomes approves it.' : undefined}
      />
      {banner}
      {verifying && <Card><CardContent className="p-5 text-sm">Confirming your payment with Paystack…</CardContent></Card>}

      <div className="space-y-3">
        <Step n={1} title="Store profile" done={steps[0].done} open={open === 'profile'} onToggle={() => setOpen(open === 'profile' ? null : 'profile')}>
          <StoreProfileForm vendor={vendor} submitLabel="Save & continue" onSaved={() => setOpen('kyc')} />
        </Step>
        <Step n={2} title="Business verification" done={steps[1].done} open={open === 'kyc'} onToggle={() => setOpen(open === 'kyc' ? null : 'kyc')}>
          <VerificationForm vendorId={vendor.id} priv={priv} onSaved={() => setOpen('bank')} />
        </Step>
        <Step n={3} title="Payout account" done={steps[2].done} open={open === 'bank'} onToggle={() => setOpen(open === 'bank' ? null : 'bank')}>
          <PayoutAccountForm vendorId={vendor.id} priv={priv} onSaved={() => setOpen('fee')} />
        </Step>
        <Step n={4} title="Onboarding fee" done={steps[3].done} open={open === 'fee' || (readyToPay && !steps[3].done && open === null)} locked={!readyToPay && !steps[3].done} onToggle={() => setOpen(open === 'fee' ? null : 'fee')}>
          {steps[3].done ? (
            <p className="flex items-center gap-2 text-sm text-success"><PartyPopper className="h-4 w-4" /> Paid {vendor.onboardingFeeAmount ? naira(vendor.onboardingFeeAmount) : ''}. Thank you!</p>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-4 rounded-xl bg-navy p-5 text-white">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-white/60">One-time fee</p>
                  <p className="mt-1 font-serif text-4xl font-semibold">{naira(config.vendorOnboardingFee)}</p>
                </div>
                <ul className="space-y-1 text-sm text-white/80">
                  <li className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-gold" /> Verified badge in the app</li>
                  <li className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-gold" /> Unlimited products</li>
                  <li className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-gold" /> {config.vendorCommissionPercent}% only on delivered orders</li>
                </ul>
              </div>
              <Button size="lg" variant="gold" className="w-full" onClick={pay} loading={paying}>{!paying && <CreditCard />} Pay {naira(config.vendorOnboardingFee)} with Paystack</Button>
              <p className="text-center text-xs text-muted-foreground">Card, bank transfer or USSD. You&apos;ll come back here after paying.</p>
            </div>
          )}
        </Step>
      </div>
    </div>
  );
}

export default function OnboardingPage() {
  return <Suspense><Onboarding /></Suspense>;
}
