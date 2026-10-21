'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import QRCode from 'qrcode';
import * as React from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/auth/auth-provider';
import { OtpInput } from '@/components/auth/otp-input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { api, ApiError, errorMessage } from '@/lib/api';
import type { Demographics } from '@/lib/types';
import { fmtDate } from '@/lib/utils';

type Form = Record<string, string>;

function toForm(d: Demographics): Form {
  return {
    phone: d.phone ?? '',
    line1: d.address?.line1 ?? '',
    line2: d.address?.line2 ?? '',
    city: d.address?.city ?? '',
    state: d.address?.state ?? '',
    zip: d.address?.zip ?? '',
    carrier: d.insurance?.carrier ?? '',
    memberId: d.insurance?.memberId ?? '',
    groupNumber: d.insurance?.groupNumber ?? '',
    ecName: d.emergencyContact?.name ?? '',
    ecRelationship: d.emergencyContact?.relationship ?? '',
    ecPhone: d.emergencyContact?.phone ?? '',
  };
}

export default function ProfilePage() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['me', 'profile'], queryFn: () => api<Demographics>('/me/profile') });
  const [form, setForm] = React.useState<Form | null>(null);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  React.useEffect(() => {
    if (q.data && !form) setForm(toForm(q.data));
  }, [q.data, form]);

  const save = useMutation({
    mutationFn: (f: Form) =>
      api<Demographics>('/me/profile', {
        method: 'PATCH',
        body: {
          phone: f.phone || null,
          address: f.line1 ? { line1: f.line1, line2: f.line2 || undefined, city: f.city, state: f.state.toUpperCase(), zip: f.zip } : null,
          insurance: f.carrier ? { carrier: f.carrier, memberId: f.memberId, groupNumber: f.groupNumber || undefined } : null,
          emergencyContact: f.ecName ? { name: f.ecName, relationship: f.ecRelationship, phone: f.ecPhone } : null,
        },
      }),
    onSuccess: (d) => {
      setErrors({});
      qc.setQueryData(['me', 'profile'], d);
      toast.success('Profile saved');
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        const map: Record<string, string> = { 'address.line1': 'line1', 'address.city': 'city', 'address.state': 'state', 'address.zip': 'zip', 'insurance.memberId': 'memberId', 'emergencyContact.name': 'ecName', 'emergencyContact.relationship': 'ecRelationship', 'emergencyContact.phone': 'ecPhone', phone: 'phone' };
        setErrors(Object.fromEntries(Object.entries(err.fieldErrors).map(([k, v]) => [map[k] ?? k, v])));
      }
      toast.error(errorMessage(err));
    },
  });

  if (q.isLoading || !form) return <Skeleton className="h-96" />;
  const d = q.data!;
  const input = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <Field label={label} htmlFor={name} error={errors[name]}>
      <Input id={name} value={form[name]} aria-invalid={!!errors[name]} onChange={(e) => setForm({ ...form, [name]: e.target.value })} {...props} />
    </Field>
  );

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">My profile</h1>
        <p className="text-sm text-muted-foreground">
          {d.firstName} {d.lastName} · born {fmtDate(`${d.dob}T12:00:00Z`)} · {d.email}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">To change your name or date of birth, please contact the front desk.</p>
      </div>
      <form className="space-y-6" onSubmit={(e) => (e.preventDefault(), save.mutate(form))} noValidate>
        <Card className="grid gap-4 p-5">
          <h2 className="font-semibold">Contact</h2>
          {input('phone', 'Mobile phone', { type: 'tel', autoComplete: 'tel' })}
          {input('line1', 'Street address', { autoComplete: 'address-line1' })}
          {input('line2', 'Apartment, suite (optional)', { autoComplete: 'address-line2' })}
          <div className="grid grid-cols-[1fr_5rem_7rem] gap-3">
            {input('city', 'City', { autoComplete: 'address-level2' })}
            {input('state', 'State', { maxLength: 2, autoComplete: 'address-level1' })}
            {input('zip', 'ZIP', { autoComplete: 'postal-code', inputMode: 'numeric' })}
          </div>
        </Card>
        <Card className="grid gap-4 p-5">
          <h2 className="font-semibold">Insurance</h2>
          {input('carrier', 'Insurance company')}
          <div className="grid grid-cols-2 gap-3">
            {input('memberId', 'Member ID')}
            {input('groupNumber', 'Group number (optional)')}
          </div>
        </Card>
        <Card className="grid gap-4 p-5">
          <h2 className="font-semibold">Emergency contact</h2>
          <div className="grid grid-cols-2 gap-3">
            {input('ecName', 'Name')}
            {input('ecRelationship', 'Relationship')}
          </div>
          {input('ecPhone', 'Phone', { type: 'tel' })}
        </Card>
        <div className="flex justify-end">
          <Button type="submit" loading={save.isPending}>
            Save changes
          </Button>
        </div>
      </form>
      <MfaCard />
    </div>
  );
}

function MfaCard() {
  const { user, refreshUser } = useAuth();
  const [setup, setSetup] = React.useState<{ secret: string; qr: string } | null>(null);
  const [code, setCode] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const run = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await fn();
      await refreshUser();
      toast.success(done);
      setSetup(null);
      setCode('');
      setPassword('');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card className="p-5">
      <div className="flex items-center gap-3">
        <ShieldCheck className="size-5 text-primary" aria-hidden />
        <h2 className="flex-1 font-semibold">Two-step verification</h2>
        <Badge variant={user?.mfaEnabled ? 'success' : 'secondary'}>{user?.mfaEnabled ? 'On' : 'Off'}</Badge>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">Ask for a code from your phone each time you sign in. Recommended.</p>
      {!user?.mfaEnabled && !setup && (
        <Button
          className="mt-4"
          variant="outline"
          loading={busy}
          onClick={async () => {
            const s = await api<{ secret: string; otpauthUrl: string }>('/auth/mfa/setup', { method: 'POST', body: {} });
            setSetup({ secret: s.secret, qr: await QRCode.toDataURL(s.otpauthUrl, { margin: 1, width: 176 }) });
          }}
        >
          Turn on
        </Button>
      )}
      {setup && (
        <form className="mt-4 grid gap-3" onSubmit={(e) => (e.preventDefault(), void run(() => api('/auth/mfa/enable', { method: 'POST', body: { code } }), 'Two-step verification is on'))}>
          <img src={setup.qr} alt="QR code for your authenticator app" className="size-44 rounded-lg border bg-white p-2" />
          <code className="break-all text-xs text-muted-foreground">{setup.secret}</code>
          <Field label="Code from your app" htmlFor="mfa-code">
            <OtpInput id="mfa-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
          </Field>
          <Button type="submit" loading={busy} disabled={code.length !== 6}>
            Confirm
          </Button>
        </form>
      )}
      {user?.mfaEnabled && (
        <form className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end" onSubmit={(e) => (e.preventDefault(), void run(() => api('/auth/mfa/disable', { method: 'POST', body: { password, code } }), 'Two-step verification is off'))}>
          <Field label="Password" htmlFor="mfa-pw">
            <Input id="mfa-pw" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          <Field label="Current code" htmlFor="mfa-off-code">
            <OtpInput id="mfa-off-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
          </Field>
          <Button type="submit" variant="outline" loading={busy} disabled={!password || code.length !== 6}>
            Turn off
          </Button>
        </form>
      )}
    </Card>
  );
}
