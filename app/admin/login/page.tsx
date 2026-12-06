'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { useAuth, friendlyAuthError } from '@/lib/auth';
import { AuthFrame } from '@/components/shell/auth-frame';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';

function LoginForm() {
  const { signIn, resetPassword, user, isAdmin, loading } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get('next');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!loading && user && isAdmin) {
      router.replace(next && next.startsWith('/admin') ? next : '/admin');
    }
  }, [loading, user, isAdmin, router, next]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await signIn(email, password);
    } catch (err) {
      setError(friendlyAuthError(err));
      setBusy(false);
    }
  }

  async function forgot() {
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setError('Enter your email above first.');
      return;
    }
    try {
      await resetPassword(email);
      toast.success(`If ${email} has an account, a reset link is on its way.`);
    } catch (err) {
      setError(friendlyAuthError(err));
    }
  }

  return (
    <AuthFrame
      eyebrow="Operations console"
      headline="Run Felhomes from one place."
      sub="Money, members, listings and the marketplace — with every action tied to a role and recorded."
      points={['Role-based privileges for every team', 'Withdrawals, receipts and payouts with an audit trail', 'Live revenue and activity']}
    >
      <h2 className="font-serif text-3xl font-semibold tracking-tight">Staff sign in</h2>
      <p className="mt-1.5 text-sm text-muted-foreground">Use the email your administrator invited.</p>
      <form onSubmit={submit} className="mt-8 space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">Work email</Label>
          <Input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <button type="button" onClick={forgot} className="text-xs font-semibold text-primary hover:underline">Forgot password?</button>
          </div>
          <Input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        {error && <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
        <Button type="submit" className="w-full" size="lg" loading={busy || (!!user && loading)}>Sign in</Button>
      </form>
      <p className="mt-8 text-center text-xs text-muted-foreground">
        Selling on Felhomes? <a href="/vendor/login" className="font-semibold text-primary hover:underline">Vendor sign in</a>
      </p>
    </AuthFrame>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
