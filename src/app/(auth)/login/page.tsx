'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound, ShieldCheck, Smartphone } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import QRCode from 'qrcode';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { AuthCard } from '@/components/auth/auth-card';
import { useAuth } from '@/components/auth/auth-provider';
import { OtpInput } from '@/components/auth/otp-input';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { api, ApiError, errorMessage, homeFor, type MfaChallenge, type SessionResponse } from '@/lib/api';
import { loginSchema } from '@/lib/shared';

type Step = { kind: 'password' } | { kind: 'verify'; mfaToken: string } | { kind: 'setup'; mfaToken: string; secret: string; qr: string };

const DEMO = [
  { email: 'patient@clinicdesk.dev', label: 'Patient (Jordan Rivera)' },
  { email: 'doctor@clinicdesk.dev', label: 'Provider (Dr. Maya Patel)' },
  { email: 'frontdesk@clinicdesk.dev', label: 'Front desk (Fran Miller)' },
  { email: 'admin@clinicdesk.dev', label: 'Clinic admin (Alex Morgan)' },
];

const REASONS: Record<string, string> = {
  idle: 'You were signed out after a period of inactivity, to protect your information.',
  expired: 'Your session ended. Please sign in again.',
};

export default function LoginPage() {
  return (
    <React.Suspense>
      <Login />
    </React.Suspense>
  );
}

function Login() {
  const { setSession, status, user } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const [step, setStep] = React.useState<Step>({ kind: 'password' });
  const [email, setEmail] = React.useState('');
  const [devTools, setDevTools] = React.useState(false);
  const reason = params.get('reason');

  const finish = React.useCallback(
    (res: SessionResponse) => {
      setSession(res);
      const next = params.get('next');
      router.replace(next && next.startsWith('/') && !next.startsWith('//') ? next : homeFor(res.user.role));
    },
    [params, router, setSession],
  );

  React.useEffect(() => {
    if (status === 'authenticated' && user && step.kind === 'password') router.replace(homeFor(user.role));
  }, [status, user, step.kind, router]);

  // The demo helper exists only when the API runs with ENABLE_DEV_TOOLS.
  React.useEffect(() => {
    fetch('/api/v1/dev/totp?email=admin@clinicdesk.dev')
      .then((r) => setDevTools(r.ok))
      .catch(() => setDevTools(false));
  }, []);

  const form = useForm({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } });

  const onPassword = form.handleSubmit(async (values) => {
    try {
      const res = await api<SessionResponse | MfaChallenge>('/auth/login', { method: 'POST', body: values, noRefresh: true });
      setEmail(values.email);
      if ('mfa' in res) {
        if (res.mfa === 'verify') setStep({ kind: 'verify', mfaToken: res.mfaToken });
        else {
          const setup = await api<{ secret: string; otpauthUrl: string }>('/auth/mfa/setup', { method: 'POST', body: { mfaToken: res.mfaToken }, noRefresh: true });
          setStep({ kind: 'setup', mfaToken: res.mfaToken, secret: setup.secret, qr: await QRCode.toDataURL(setup.otpauthUrl, { margin: 1, width: 192 }) });
        }
      } else finish(res);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'EMAIL_NOT_VERIFIED') toast.info(err.message);
      else form.setError('password', { message: errorMessage(err) });
    }
  });

  return (
    <>
      {reason && REASONS[reason] && (
        <div role="status" className="mb-4 rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-sm">
          {REASONS[reason]}
        </div>
      )}
      {step.kind === 'password' && (
        <AuthCard
          title="Sign in"
          description="Patients and Riverside Family Health staff."
          footer={
            <>
              New patient? <Link className="font-medium text-primary hover:underline" href="/signup">Create an account</Link>
            </>
          }
        >
          <form onSubmit={onPassword} className="grid gap-4" noValidate>
            <Field label="Email" htmlFor="email" error={form.formState.errors.email?.message}>
              <Input id="email" type="email" autoComplete="username" aria-invalid={!!form.formState.errors.email} {...form.register('email')} />
            </Field>
            <Field label="Password" htmlFor="password" error={form.formState.errors.password?.message}>
              <Input id="password" type="password" autoComplete="current-password" aria-invalid={!!form.formState.errors.password} {...form.register('password')} />
            </Field>
            <div className="flex items-center justify-between">
              <Link href="/forgot" className="text-sm text-primary hover:underline">
                Forgot password?
              </Link>
              <Button type="submit" loading={form.formState.isSubmitting}>
                Continue
              </Button>
            </div>
          </form>
          {devTools && (
            <div className="mt-6 rounded-lg border border-dashed bg-muted/50 p-3">
              <p className="mb-2 text-xs font-semibold text-muted-foreground">Demo accounts (password Demo1234!)</p>
              <div className="grid gap-1">
                {DEMO.map((d) => (
                  <button
                    key={d.email}
                    type="button"
                    className="rounded-md px-2 py-1 text-left text-sm hover:bg-accent"
                    onClick={() => {
                      form.setValue('email', d.email);
                      form.setValue('password', 'Demo1234!');
                    }}
                  >
                    <span className="font-medium">{d.label}</span> <span className="text-muted-foreground">{d.email}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </AuthCard>
      )}
      {step.kind === 'verify' && <VerifyStep email={email} mfaToken={step.mfaToken} devTools={devTools} onDone={finish} onBack={() => setStep({ kind: 'password' })} />}
      {step.kind === 'setup' && <SetupStep step={step} onDone={finish} />}
    </>
  );
}

function VerifyStep({ email, mfaToken, devTools, onDone, onBack }: { email: string; mfaToken: string; devTools: boolean; onDone: (r: SessionResponse) => void; onBack: () => void }) {
  const [code, setCode] = React.useState('');
  const [error, setError] = React.useState<string>();
  const [busy, setBusy] = React.useState(false);
  const [demo, setDemo] = React.useState<{ code: string; validForSeconds: number } | null>(null);

  React.useEffect(() => {
    if (!devTools || !email.endsWith('@clinicdesk.dev')) return;
    let stop = false;
    const load = () =>
      fetch(`/api/v1/dev/totp?email=${encodeURIComponent(email)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => !stop && setDemo(d))
        .catch(() => undefined);
    void load();
    const t = window.setInterval(load, 5_000);
    return () => {
      stop = true;
      window.clearInterval(t);
    };
  }, [devTools, email]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      onDone(await api<SessionResponse>('/auth/mfa/verify', { method: 'POST', body: { mfaToken, code }, noRefresh: true }));
    } catch (err) {
      setError(errorMessage(err));
      if (err instanceof ApiError && err.status === 401 && err.code !== 'MFA_INVALID') onBack();
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthCard title="Two-step verification" description="Enter the 6-digit code from your authenticator app.">
      <form onSubmit={submit} className="grid gap-4">
        <div className="flex justify-center text-primary">
          <Smartphone className="size-10" aria-hidden />
        </div>
        <Field label="Verification code" htmlFor="code" error={error}>
          <OtpInput id="code" autoFocus value={code} aria-invalid={!!error} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
        </Field>
        <Button type="submit" loading={busy} disabled={code.length !== 6}>
          Verify
        </Button>
        <Button type="button" variant="ghost" onClick={onBack}>
          Use a different account
        </Button>
        {demo && (
          <div className="rounded-lg border border-dashed bg-muted/50 p-3 text-sm">
            <p className="text-xs font-semibold text-muted-foreground">Dev only: current code for this seeded account</p>
            <div className="mt-1 flex items-center justify-between">
              <span className="font-mono text-lg tracking-widest">{demo.code}</span>
              <Button type="button" size="sm" variant="outline" onClick={() => setCode(demo.code)}>
                Use code
              </Button>
            </div>
          </div>
        )}
      </form>
    </AuthCard>
  );
}

function SetupStep({ step, onDone }: { step: { mfaToken: string; secret: string; qr: string }; onDone: (r: SessionResponse) => void }) {
  const [code, setCode] = React.useState('');
  const [error, setError] = React.useState<string>();
  const [busy, setBusy] = React.useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      onDone(await api<SessionResponse>('/auth/mfa/enable', { method: 'POST', body: { mfaToken: step.mfaToken, code }, noRefresh: true }));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <AuthCard title="Set up two-step verification" description="Staff accounts must use an authenticator app (Google Authenticator, 1Password, Authy…).">
      <form onSubmit={submit} className="grid gap-4">
        <div className="flex items-start gap-3 rounded-lg bg-accent/60 p-3 text-sm text-accent-foreground">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
          Scan the code, then enter the 6 digits your app shows.
        </div>
        <img src={step.qr} alt="QR code for your authenticator app" className="mx-auto size-48 rounded-lg border bg-white p-2" />
        <details className="text-sm">
          <summary className="cursor-pointer text-muted-foreground">
            <KeyRound className="mr-1 inline size-3.5" aria-hidden />
            Can&apos;t scan? Enter this key
          </summary>
          <code className="mt-2 block break-all rounded bg-muted p-2 font-mono text-xs">{step.secret}</code>
        </details>
        <Field label="Code from your app" htmlFor="setup-code" error={error}>
          <OtpInput id="setup-code" value={code} aria-invalid={!!error} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
        </Field>
        <Button type="submit" loading={busy} disabled={code.length !== 6}>
          Turn on and sign in
        </Button>
      </form>
    </AuthCard>
  );
}
