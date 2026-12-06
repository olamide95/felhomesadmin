'use client';

import { useEffect, useMemo, useState } from 'react';
import { Database, Loader2, RefreshCw, Save } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/page-header';
import { ValidationWarningDialog } from '@/components/shared/validation-warning-dialog';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useFirestoreDoc } from '@/hooks/use-firestore-query';
import { callFn } from '@/lib/functions';
import { dateTime, num } from '@/lib/format';

type Field = { key: string; label: string; kind: 'money' | 'percent' | 'text' | 'bool'; hint?: string; live?: boolean };

const SECTIONS: { title: string; description: string; fields: Field[] }[] = [
  {
    title: 'Vendor marketplace',
    description: 'Applied by the server to vendor onboarding, orders and payouts.',
    fields: [
      { key: 'vendorOnboardingFee', label: 'Vendor onboarding fee', kind: 'money', live: true, hint: 'Paid by vendors via Paystack before review.' },
      { key: 'vendorCommissionPercent', label: 'Marketplace commission', kind: 'percent', live: true, hint: 'Taken from each order when it is delivered. Per-vendor overrides on the vendor page.' },
      { key: 'minVendorPayout', label: 'Minimum vendor payout', kind: 'money', live: true },
      { key: 'autoApproveVendors', label: 'Go live straight after payment', kind: 'bool', live: true, hint: 'Off: paid vendors wait for staff review (recommended).' },
      { key: 'requireProductApproval', label: 'Review new products before they go live', kind: 'bool', live: true },
    ],
  },
  {
    title: 'Membership & referrals',
    description: 'Reference values. The mobile app and payment server currently use built-in amounts (₦10,000 / ₦3,500 / ₦1,500); change both together.',
    fields: [
      { key: 'registrationFee', label: 'Registration fee', kind: 'money' },
      { key: 'sponsorCommission', label: 'Direct sponsor commission', kind: 'money' },
      { key: 'secondTierCommission', label: 'Second-tier commission', kind: 'money' },
      { key: 'propertyCommissionPercent', label: 'Property sale commission', kind: 'percent' },
      { key: 'rentalCommissionPercent', label: 'Rental referrer commission', kind: 'percent' },
    ],
  },
  {
    title: 'Rent-to-own & mortgages',
    description: 'Reference values for staff.',
    fields: [
      { key: 'rtoDepositPercent', label: 'Initial deposit', kind: 'percent' },
      { key: 'rtoInterest5Year', label: '5-year plan interest', kind: 'percent' },
      { key: 'rtoInterest10Year', label: '10-year plan interest', kind: 'percent' },
      { key: 'mortgageProcessingFee', label: 'Mortgage processing fee', kind: 'money' },
    ],
  },
  {
    title: 'Wallet & bank transfer',
    description: 'Limits and the account members transfer to.',
    fields: [
      { key: 'minFunding', label: 'Minimum wallet funding', kind: 'money' },
      { key: 'minWithdrawal', label: 'Minimum withdrawal', kind: 'money' },
      { key: 'wemaBankName', label: 'Bank name', kind: 'text' },
      { key: 'wemaBankAccount', label: 'Account number', kind: 'text' },
      { key: 'wemaAccountName', label: 'Account name', kind: 'text' },
      { key: 'supportEmail', label: 'Support email', kind: 'text' },
      { key: 'supportPhone', label: 'Support phone', kind: 'text' },
    ],
  },
];

const ALL_FIELDS = SECTIONS.flatMap((s) => s.fields);
const DEFAULTS: Record<string, unknown> = { vendorOnboardingFee: 50000, vendorCommissionPercent: 5, minVendorPayout: 5000, autoApproveVendors: false, requireProductApproval: false };

export default function SettingsPage() {
  const { data, loading } = useFirestoreDoc<Record<string, any>>('config/platform');
  const [form, setForm] = useState<Record<string, any>>({});
  const [saving, setSaving] = useState(false);
  const [rebuild, setRebuild] = useState(false);
  const [rebuilding, setRebuilding] = useState(false);

  useEffect(() => {
    if (!data) { if (!loading) setForm({ ...DEFAULTS }); return; }
    const f: Record<string, any> = {};
    for (const fld of ALL_FIELDS) f[fld.key] = data[fld.key] ?? DEFAULTS[fld.key] ?? (fld.kind === 'bool' ? false : '');
    setForm(f);
  }, [data, loading]);

  const dirty = useMemo(() => ALL_FIELDS.filter((f) => {
    const cur = data?.[f.key] ?? DEFAULTS[f.key] ?? (f.kind === 'bool' ? false : '');
    return String(form[f.key] ?? '') !== String(cur ?? '');
  }).map((f) => f.key), [form, data]);

  async function save() {
    const patch: Record<string, unknown> = {};
    for (const k of dirty) {
      const f = ALL_FIELDS.find((x) => x.key === k)!;
      patch[k] = f.kind === 'bool' ? !!form[k] : f.kind === 'text' ? String(form[k] ?? '') : Number(form[k]);
    }
    setSaving(true);
    try {
      const r = await callFn<{ changed: string[] }>('adminSaveSettings', { patch });
      toast.success(r.changed.length ? `Saved ${r.changed.length} change${r.changed.length === 1 ? '' : 's'}` : 'Nothing changed');
    } catch (e: any) { toast.error(e.message); } finally { setSaving(false); }
  }

  async function doRebuild() {
    setRebuilding(true);
    try {
      const r = await callFn<{ days: number; transactions: number; users: number }>('adminRebuildStats', {});
      toast.success(`Analytics rebuilt: ${num(r.transactions)} transactions, ${num(r.users)} members across ${r.days} days`);
      setRebuild(false);
    } catch (e: any) { toast.error(e.message); } finally { setRebuilding(false); }
  }

  return (
    <div className="space-y-6 pb-20">
      <PageHeader
        title="Settings"
        description="Platform rules and fees. Changes are validated on the server and recorded in the audit log."
        action={data?.updatedAt && <span className="text-xs text-muted-foreground">Last saved {dateTime(data.updatedAt)}</span>}
      />
      {loading ? <Skeleton className="h-96 w-full" /> : SECTIONS.map((s) => (
        <Card key={s.title}>
          <CardHeader><CardTitle>{s.title}</CardTitle><CardDescription>{s.description}</CardDescription></CardHeader>
          <CardContent className="grid gap-x-6 gap-y-5 md:grid-cols-2">
            {s.fields.map((f) => f.kind === 'bool' ? (
              <div key={f.key} className="flex items-start justify-between gap-4 rounded-lg border p-3 md:col-span-2">
                <div>
                  <Label className="flex items-center gap-2">{f.label}{f.live && <Badge variant="success">Live</Badge>}</Label>
                  {f.hint && <p className="mt-1 text-xs text-muted-foreground">{f.hint}</p>}
                </div>
                <Switch checked={!!form[f.key]} onCheckedChange={(v) => setForm({ ...form, [f.key]: v })} />
              </div>
            ) : (
              <div key={f.key} className="space-y-2">
                <Label className="flex items-center gap-2">{f.label}{f.live && <Badge variant="success">Live</Badge>}</Label>
                <div className="relative">
                  {f.kind === 'money' && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">₦</span>}
                  <Input
                    inputMode={f.kind === 'text' ? 'text' : 'decimal'}
                    className={f.kind === 'money' ? 'pl-7' : f.kind === 'percent' ? 'pr-8' : ''}
                    value={form[f.key] ?? ''}
                    onChange={(e) => setForm({ ...form, [f.key]: f.kind === 'text' ? e.target.value : e.target.value.replace(/[^\d.]/g, '') })}
                  />
                  {f.kind === 'percent' && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">%</span>}
                </div>
                {f.hint && <p className="text-xs text-muted-foreground">{f.hint}</p>}
              </div>
            ))}
          </CardContent>
        </Card>
      ))}

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Database className="h-4 w-4" /> Maintenance</CardTitle><CardDescription>Analytics are updated automatically. Rebuild once after the first deployment to include past data, or if numbers ever look off.</CardDescription></CardHeader>
        <CardContent>
          <Button variant="outline" onClick={() => setRebuild(true)}><RefreshCw /> Rebuild analytics from history</Button>
        </CardContent>
      </Card>

      {dirty.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 backdrop-blur lg:left-[248px]">
          <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <p className="text-sm"><b>{dirty.length}</b> unsaved change{dirty.length === 1 ? '' : 's'}</p>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setForm({ ...form, ...Object.fromEntries(dirty.map((k) => [k, data?.[k] ?? DEFAULTS[k] ?? ''])) })} disabled={saving}>Discard</Button>
              <Button onClick={save} loading={saving}>{!saving && <Save />} Save changes</Button>
            </div>
          </div>
        </div>
      )}

      <ValidationWarningDialog
        open={rebuild} onOpenChange={setRebuild}
        title="Rebuild analytics?"
        description="Recounts every transaction, member, payment and order. Safe to run any time; it can take a few minutes on large data sets."
        confirmLabel={rebuilding ? 'Rebuilding…' : 'Rebuild'} loading={rebuilding} onConfirm={doRebuild}
      >
        {rebuilding && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Working — keep this tab open.</p>}
      </ValidationWarningDialog>
    </div>
  );
}
