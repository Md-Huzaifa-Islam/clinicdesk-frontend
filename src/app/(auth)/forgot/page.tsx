'use client';

import Link from 'next/link';
import * as React from 'react';
import { AuthCard } from '@/components/auth/auth-card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { api, errorMessage } from '@/lib/api';

export default function ForgotPage() {
  const [email, setEmail] = React.useState('');
  const [done, setDone] = React.useState(false);
  const [error, setError] = React.useState<string>();
  const [busy, setBusy] = React.useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api('/auth/forgot', { method: 'POST', body: { email }, noRefresh: true });
      setDone(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  if (done) return <AuthCard title="Check your email" description="If an account exists for that address, we sent a reset link. It expires in 1 hour." footer={<Link className="text-primary hover:underline" href="/login">Back to sign in</Link>} />;
  return (
    <AuthCard title="Reset your password" description="We'll email you a link to choose a new one." footer={<Link className="text-primary hover:underline" href="/login">Back to sign in</Link>}>
      <form onSubmit={submit} className="grid gap-4">
        <Field label="Email" htmlFor="email" error={error}>
          <Input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Button type="submit" loading={busy}>
          Send reset link
        </Button>
      </form>
    </AuthCard>
  );
}
