'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createUserWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { toast } from 'sonner';
import { auth, db } from '@/lib/firebase';
import { useAuth, friendlyAuthError } from '@/lib/auth';
import { useVendor } from '@/lib/vendor';
import { AuthFrame } from '@/components/shell/auth-frame';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { VENDOR_CATEGORIES } from '@/lib/marketplace';
import { naira } from '@/lib/format';

export default function VendorSignup() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const { config } = useVendor();
  const [f, setF] = useState({ contactName: '', email: '', phone: '', password: '', storeName: '', category: 'buildingMaterials', location: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  const needsAccount = !user;
  const valid =
    f.storeName.trim().length >= 2 && f.location.trim().length >= 2 && f.phone.replace(/\D/g, '').length >= 10 &&
    (!needsAccount || (f.contactName.trim().length >= 3 && /^\S+@\S+\.\S+$/.test(f.email) && f.password.length >= 8));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) return;
    setError('');
    setBusy(true);
    try {
      let uid = user?.uid;
      let email = user?.email ?? f.email.trim();
      if (!uid) {
        const cred = await createUserWithEmailAndPassword(auth, f.email.trim(), f.password);
        await updateProfile(cred.user, { displayName: f.contactName.trim() }).catch(() => undefined);
        uid = cred.user.uid;
        email = cred.user.email ?? email;
      }
      await setDoc(doc(db, 'vendors', uid), {
        name: f.storeName.trim(),
        tagline: '',
        description: '',
        category: f.category,
        location: f.location.trim(),
        logoUrl: null,
        coverUrl: null,
        tags: [],
        ownerUid: uid,
        status: 'pending_payment',
        isActive: false,
        isVerified: false,
        isFeatured: false,
        rating: 0,
        reviewCount: 0,
        productCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'vendor_private', uid), {
        contactName: f.contactName.trim() || user?.displayName || '',
        email,
        phone: f.phone.trim(),
        updatedAt: serverTimestamp(),
      }, { merge: true });
      toast.success('Store created — let’s get you approved');
      router.replace('/vendor/onboarding');
    } catch (err) {
      setError(friendlyAuthError(err));
      setBusy(false);
    }
  }

  return (
    <AuthFrame
      eyebrow="Open a Felhomes store"
      headline="Your store, in front of every Felhomes member."
      sub={`Create your store, verify your business, pay the one-time ${naira(config.vendorOnboardingFee)} onboarding fee and start selling once approved.`}
      points={['Takes about 10 minutes', `${config.vendorCommissionPercent}% commission only on delivered orders`, 'Payouts to any Nigerian bank']}
    >
      <h2 className="font-serif text-3xl font-semibold tracking-tight">{needsAccount ? 'Open your store' : 'Create your store'}</h2>
      <p className="mt-1.5 text-sm text-muted-foreground">
        {needsAccount ? 'Start with your details and the store basics.' : <>Signed in as <b>{user?.email}</b>. <button className="font-semibold text-primary hover:underline" onClick={() => signOut()}>Use another account</button></>}
      </p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        {needsAccount && (
          <>
            <div className="space-y-2"><Label>Your full name</Label><Input value={f.contactName} onChange={set('contactName')} autoComplete="name" required /></div>
            <div className="space-y-2"><Label>Email</Label><Input type="email" value={f.email} onChange={set('email')} autoComplete="email" required /></div>
            <div className="space-y-2"><Label>Password</Label><Input type="password" value={f.password} onChange={set('password')} autoComplete="new-password" minLength={8} required /><p className="text-xs text-muted-foreground">At least 8 characters.</p></div>
          </>
        )}
        <div className="space-y-2"><Label>Phone number</Label><Input type="tel" value={f.phone} onChange={set('phone')} autoComplete="tel" placeholder="0803 000 0000" required /></div>
        <div className="border-t pt-4" />
        <div className="space-y-2"><Label>Store name</Label><Input value={f.storeName} onChange={set('storeName')} placeholder="e.g. Adeyemi Building Supplies" required /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>What you sell</Label>
            <Select value={f.category} onValueChange={(v) => setF({ ...f, category: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{VENDOR_CATEGORIES.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-2"><Label>City / area</Label><Input value={f.location} onChange={set('location')} placeholder="Ikeja, Lagos" required /></div>
        </div>
        {error && <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
        <Button type="submit" className="w-full" size="lg" loading={busy} disabled={!valid}>Continue</Button>
        <p className="text-center text-xs text-muted-foreground">By continuing you agree to the Felhomes vendor terms.</p>
      </form>
      {needsAccount && <p className="mt-6 text-center text-sm text-muted-foreground">Already have a store? <Link href="/vendor/login" className="font-semibold text-primary hover:underline">Sign in</Link></p>}
    </AuthFrame>
  );
}
