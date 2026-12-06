'use client';

import { useRef, useState } from 'react';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { Camera, CheckCircle2, FileText, ImagePlus, Loader2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { db, storage } from '@/lib/firebase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { VendorAvatar } from '@/components/vendor-avatar';
import { uploadImage } from '@/components/marketplace/product-form';
import { NG_BANKS, VENDOR_CATEGORIES, type Vendor, type VendorPrivate } from '@/lib/marketplace';

// ── Store profile (public, shown in the app) ─────────────────────────────────

export function StoreProfileForm({ vendor, onSaved, submitLabel = 'Save profile' }: { vendor: Vendor; onSaved?: () => void; submitLabel?: string }) {
  const [f, setF] = useState({
    name: vendor.name ?? '', tagline: vendor.tagline ?? '', description: vendor.description ?? '',
    category: vendor.category ?? 'other', location: vendor.location ?? '', tags: (vendor.tags ?? []).join(', '),
  });
  const [logo, setLogo] = useState(vendor.logoUrl ?? null);
  const [cover, setCover] = useState(vendor.coverUrl ?? null);
  const [up, setUp] = useState<'logo' | 'cover' | null>(null);
  const [busy, setBusy] = useState(false);
  const logoRef = useRef<HTMLInputElement>(null);
  const coverRef = useRef<HTMLInputElement>(null);

  async function upload(kind: 'logo' | 'cover', file?: File) {
    if (!file) return;
    setUp(kind);
    try {
      const url = await uploadImage(`vendors/${vendor.id}/${kind}`, file);
      if (kind === 'logo') setLogo(url); else setCover(url);
    } catch (e: any) { toast.error(e.message); } finally { setUp(null); }
  }

  const errors = {
    name: f.name.trim().length < 2,
    description: f.description.trim().length < 30,
    location: f.location.trim().length < 2,
  };

  async function save() {
    if (Object.values(errors).some(Boolean)) return toast.error('Fill in the store name, location and a description of at least 30 characters.');
    setBusy(true);
    try {
      await updateDoc(doc(db, 'vendors', vendor.id), {
        name: f.name.trim(),
        tagline: f.tagline.trim(),
        description: f.description.trim(),
        category: f.category,
        location: f.location.trim(),
        tags: f.tags.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 10),
        logoUrl: logo,
        coverUrl: cover,
        updatedAt: serverTimestamp(),
      });
      toast.success('Store profile saved');
      onSaved?.();
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-xl border">
        <button type="button" onClick={() => coverRef.current?.click()} className="group relative block h-32 w-full bg-gradient-to-r from-navy to-navy-deep">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {cover && <img src={cover} alt="" className="h-full w-full object-cover" />}
          <span className="absolute inset-0 flex items-center justify-center gap-2 bg-black/0 text-sm font-semibold text-white opacity-0 transition group-hover:bg-black/30 group-hover:opacity-100">
            {up === 'cover' ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />} {cover ? 'Change cover' : 'Add cover photo'}
          </span>
        </button>
        <div className="flex items-end gap-4 px-4 pb-4">
          <button type="button" onClick={() => logoRef.current?.click()} className="group relative -mt-8 rounded-xl border-4 border-card">
            <VendorAvatar v={{ name: f.name, logoUrl: logo }} size={72} />
            <span className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/40 text-white opacity-0 transition group-hover:opacity-100">
              {up === 'logo' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
            </span>
          </button>
          <div className="min-w-0 pb-1">
            <p className="truncate font-semibold">{f.name || 'Your store'}</p>
            <p className="truncate text-xs text-muted-foreground">{f.tagline || 'Add a short tagline'}</p>
          </div>
        </div>
        <input ref={logoRef} type="file" accept="image/*" hidden onChange={(e) => upload('logo', e.target.files?.[0])} />
        <input ref={coverRef} type="file" accept="image/*" hidden onChange={(e) => upload('cover', e.target.files?.[0])} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2"><Label>Store name</Label><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={80} /></div>
        <div className="space-y-2"><Label>Tagline</Label><Input value={f.tagline} onChange={(e) => setF({ ...f, tagline: e.target.value })} maxLength={90} placeholder="e.g. Genuine roofing sheets, delivered fast" /></div>
        <div className="space-y-2">
          <Label>Category</Label>
          <Select value={f.category} onValueChange={(v) => setF({ ...f, category: v })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{VENDOR_CATEGORIES.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-2"><Label>City / area</Label><Input value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} maxLength={80} /></div>
        <div className="space-y-2 sm:col-span-2">
          <Label>About your store</Label>
          <Textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} maxLength={1500} className="min-h-[110px]" placeholder="What you sell, brands you carry, where you deliver, how long you’ve been in business…" />
          <p className={`text-xs ${errors.description ? 'text-muted-foreground' : 'text-success'}`}>{f.description.trim().length}/30 characters minimum</p>
        </div>
        <div className="space-y-2 sm:col-span-2"><Label>Search tags <span className="font-normal text-muted-foreground">(comma separated)</span></Label><Input value={f.tags} onChange={(e) => setF({ ...f, tags: e.target.value })} placeholder="cement, blocks, tiles" /></div>
      </div>
      <div className="flex justify-end"><Button onClick={save} loading={busy} disabled={up !== null}>{submitLabel}</Button></div>
    </div>
  );
}

// ── Verification (private) ───────────────────────────────────────────────────

function DocUpload({ label, value, folder, onChange }: { label: string; value?: string; folder: string; onChange: (url: string) => void }) {
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  async function pick(file?: File) {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) return toast.error('Files must be under 10MB.');
    if (!(file.type.startsWith('image/') || file.type === 'application/pdf')) return toast.error('Upload a photo or PDF.');
    setBusy(true);
    try {
      const r = ref(storage, `${folder}/${Date.now()}_${file.name.replace(/[^\w.-]/g, '_')}`);
      await uploadBytes(r, file, { contentType: file.type });
      onChange(await getDownloadURL(r));
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <button type="button" onClick={() => inputRef.current?.click()} className="flex w-full items-center gap-3 rounded-lg border border-dashed px-3 py-3 text-left text-sm transition-colors hover:border-primary/40">
        {busy ? <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /> : value ? <CheckCircle2 className="h-5 w-5 text-success" /> : <Upload className="h-5 w-5 text-muted-foreground" />}
        <span className="flex-1">{value ? 'Uploaded — tap to replace' : 'Upload photo or PDF'}</span>
        {value && <a href={value} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="text-xs font-semibold text-primary"><FileText className="mr-1 inline h-3.5 w-3.5" />View</a>}
      </button>
      <input ref={inputRef} type="file" accept="image/*,application/pdf" hidden onChange={(e) => pick(e.target.files?.[0])} />
    </div>
  );
}

export function VerificationForm({ vendorId, priv, onSaved }: { vendorId: string; priv: VendorPrivate | null; onSaved?: () => void }) {
  const [f, setF] = useState({
    contactName: priv?.contactName ?? '', phone: priv?.phone ?? '', email: priv?.email ?? '',
    businessAddress: priv?.businessAddress ?? '', cacNumber: priv?.cacNumber ?? '',
  });
  const [cacDocUrl, setCac] = useState(priv?.cacDocUrl ?? '');
  const [idDocUrl, setId] = useState(priv?.idDocUrl ?? '');
  const [busy, setBusy] = useState(false);
  const ok = f.contactName.trim().length >= 3 && f.phone.replace(/\D/g, '').length >= 10 && f.businessAddress.trim().length >= 8 && /^(RC|BN|IT)?\s?\d{4,}$/i.test(f.cacNumber.trim()) && !!idDocUrl;

  async function save() {
    if (!ok) return toast.error('Complete every field and upload the owner’s ID.');
    setBusy(true);
    try {
      await setDoc(doc(db, 'vendor_private', vendorId), {
        contactName: f.contactName.trim(), phone: f.phone.trim(), email: f.email.trim(),
        businessAddress: f.businessAddress.trim(), cacNumber: f.cacNumber.trim().toUpperCase(),
        cacDocUrl: cacDocUrl || null, idDocUrl, updatedAt: serverTimestamp(),
      }, { merge: true });
      toast.success('Verification details saved');
      onSaved?.();
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2"><Label>Owner / contact name</Label><Input value={f.contactName} onChange={(e) => setF({ ...f, contactName: e.target.value })} /></div>
        <div className="space-y-2"><Label>Business phone</Label><Input type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></div>
        <div className="space-y-2"><Label>Business email</Label><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
        <div className="space-y-2"><Label>CAC registration number</Label><Input value={f.cacNumber} onChange={(e) => setF({ ...f, cacNumber: e.target.value })} placeholder="RC 1234567 or BN 1234567" /></div>
        <div className="space-y-2 sm:col-span-2"><Label>Business address</Label><Input value={f.businessAddress} onChange={(e) => setF({ ...f, businessAddress: e.target.value })} placeholder="Shop / warehouse address" /></div>
        <DocUpload label="CAC certificate (recommended)" value={cacDocUrl} folder={`vendors/${vendorId}/kyc`} onChange={setCac} />
        <DocUpload label="Owner’s ID (NIN slip, passport or driver’s licence)" value={idDocUrl} folder={`vendors/${vendorId}/kyc`} onChange={setId} />
      </div>
      <p className="text-xs text-muted-foreground">Only Felhomes staff can see these details. They&apos;re used to verify your business.</p>
      <div className="flex justify-end"><Button onClick={save} loading={busy}>Save verification</Button></div>
    </div>
  );
}

// ── Payout bank account (private) ────────────────────────────────────────────

export function PayoutAccountForm({ vendorId, priv, onSaved }: { vendorId: string; priv: VendorPrivate | null; onSaved?: () => void }) {
  const [bankCode, setBankCode] = useState(priv?.bankCode ?? NG_BANKS.find((b) => b.name === priv?.bankName)?.code ?? '');
  const [accountNumber, setAcct] = useState(priv?.accountNumber ?? '');
  const [accountName, setName] = useState(priv?.accountName ?? '');
  const [busy, setBusy] = useState(false);
  const bank = NG_BANKS.find((b) => b.code === bankCode);
  const ok = !!bank && /^\d{10}$/.test(accountNumber) && accountName.trim().length >= 3;

  async function save() {
    if (!ok) return toast.error('Pick your bank, enter the 10-digit account number and the account name.');
    setBusy(true);
    try {
      await setDoc(doc(db, 'vendor_private', vendorId), {
        bankName: bank!.name, bankCode: bank!.code, accountNumber, accountName: accountName.trim(), updatedAt: serverTimestamp(),
      }, { merge: true });
      toast.success('Payout account saved');
      onSaved?.();
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2 sm:col-span-2">
          <Label>Bank</Label>
          <Select value={bankCode} onValueChange={setBankCode}>
            <SelectTrigger><SelectValue placeholder="Choose your bank" /></SelectTrigger>
            <SelectContent className="max-h-72">{NG_BANKS.map((b) => <SelectItem key={b.code} value={b.code}>{b.name}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-2"><Label>Account number</Label><Input inputMode="numeric" maxLength={10} value={accountNumber} onChange={(e) => setAcct(e.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="0123456789" className="font-mono" /></div>
        <div className="space-y-2"><Label>Account name</Label><Input value={accountName} onChange={(e) => setName(e.target.value)} placeholder="As shown by your bank" /></div>
      </div>
      <p className="text-xs text-muted-foreground">Use an account in your business or owner&apos;s name. Payouts to mismatched names may be rejected.</p>
      <div className="flex justify-end"><Button onClick={save} loading={busy}>Save account</Button></div>
    </div>
  );
}
