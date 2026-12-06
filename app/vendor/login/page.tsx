'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { useAuth, friendlyAuthError } from '@/lib/auth';
import { AuthFrame } from '@/components/shell/auth-frame';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';

function Form() {
  const { signIn, resetPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await signIn(email, password);
      // The vendor layout routes to the dashboard or onboarding.
    } catch (err) {
      setError(friendlyAuthError(err));
      setBusy(false);
    }
  }

  return (
    <AuthFrame
      eyebrow="Felhomes vendor portal"
      headline="Sell to Nigeria’s home builders and buyers."
      sub="List building materials, furniture, fittings and more to Felhomes members — they pay from their wallets, you get paid to your bank."
      points={['Your own store inside the Felhomes app', 'Orders, stock and payouts in one dashboard', 'Paid straight to your bank account']}
    >
      <h2 className="font-serif text-3xl font-semibold tracking-tight">Vendor sign in</h2>
      <p className="mt-1.5 text-sm text-muted-foreground">Manage your store, orders and payouts.</p>
      <form onSubmit={submit} className="mt-8 space-y-4">
        <div className="space-y-2"><Label htmlFor="email">Email</Label><Input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus /></div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <button type="button" className="text-xs font-semibold text-primary hover:underline" onClick={async () => {
              if (!/^\S+@\S+\.\S+$/.test(email)) return setError('Enter your email above first.');
              try { await resetPassword(email); toast.success('Check your email for a reset link.'); } catch (err) { setError(friendlyAuthError(err)); }
            }}>Forgot password?</button>
          </div>
          <Input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        {error && <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
        <Button type="submit" className="w-full" size="lg" loading={busy}>Sign in</Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">New vendor? <Link href="/vendor/signup" className="font-semibold text-primary hover:underline">Open your store</Link></p>
    </AuthFrame>
  );
}

export default function VendorLogin() {
  return <Suspense><Form /></Suspense>;
}
