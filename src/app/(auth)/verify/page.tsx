'use client';

import { CheckCircle2, XCircle } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import * as React from 'react';
import { AuthCard } from '@/components/auth/auth-card';
import { Button } from '@/components/ui/button';
import { api, errorMessage } from '@/lib/api';

function Verify() {
  const token = useSearchParams().get('token');
  const [state, setState] = React.useState<{ ok: boolean; message?: string } | null>(null);
  const ran = React.useRef(false);
  React.useEffect(() => {
    if (ran.current || !token) return;
    ran.current = true;
    api('/auth/verify', { method: 'POST', body: { token }, noRefresh: true })
      .then(() => setState({ ok: true }))
      .catch((err) => setState({ ok: false, message: errorMessage(err) }));
  }, [token]);
  if (!token) return <AuthCard title="Missing link" description="Open the link from your confirmation email." />;
  if (!state) return <AuthCard title="Confirming your email…" />;
  return (
    <AuthCard title={state.ok ? 'Email confirmed' : 'Link not valid'} description={state.ok ? 'Your account is ready. Sign in to get started.' : state.message}>
      <div className="flex justify-center py-3">{state.ok ? <CheckCircle2 className="size-12 text-success" aria-hidden /> : <XCircle className="size-12 text-destructive" aria-hidden />}</div>
      <Button asChild className="w-full">
        <Link href="/login">Go to sign in</Link>
      </Button>
    </AuthCard>
  );
}

export default function VerifyPage() {
  return (
    <React.Suspense>
      <Verify />
    </React.Suspense>
  );
}
