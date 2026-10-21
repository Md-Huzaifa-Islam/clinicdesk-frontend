'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { MailCheck } from 'lucide-react';
import Link from 'next/link';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { AuthCard } from '@/components/auth/auth-card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { api } from '@/lib/api';
import { applyApiError } from '@/lib/forms';
import { signupSchema } from '@/lib/shared';

type Values = z.input<typeof signupSchema>;

export default function SignupPage() {
  const [sent, setSent] = React.useState<string | null>(null);
  const form = useForm<Values>({ resolver: zodResolver(signupSchema), defaultValues: { firstName: '', lastName: '', email: '', password: '', dob: '', phone: '' } });
  const e = form.formState.errors;
  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await api('/auth/signup', { method: 'POST', body: { ...values, phone: values.phone || undefined }, noRefresh: true });
      setSent(values.email);
    } catch (err) {
      applyApiError(err, form.setError, ['firstName', 'lastName', 'email', 'password', 'dob', 'phone']);
    }
  });

  if (sent) {
    return (
      <AuthCard title="Check your email" description={`We sent a confirmation link to ${sent}. Open it to finish setting up your account.`}>
        <div className="flex justify-center py-4 text-primary">
          <MailCheck className="size-12" aria-hidden />
        </div>
        <p className="text-center text-sm text-muted-foreground">
          In this demo, emails land in the <Link className="text-primary hover:underline" href="/dev/outbox">dev outbox</Link>.
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Create your patient account" description="Book visits, fill in forms and message your care team." footer={<>Already have an account? <Link className="font-medium text-primary hover:underline" href="/login">Sign in</Link></>}>
      <form onSubmit={onSubmit} className="grid gap-4" noValidate>
        <div className="grid grid-cols-2 gap-3">
          <Field label="First name" htmlFor="firstName" error={e.firstName?.message}>
            <Input id="firstName" autoComplete="given-name" aria-invalid={!!e.firstName} {...form.register('firstName')} />
          </Field>
          <Field label="Last name" htmlFor="lastName" error={e.lastName?.message}>
            <Input id="lastName" autoComplete="family-name" aria-invalid={!!e.lastName} {...form.register('lastName')} />
          </Field>
        </div>
        <Field label="Date of birth" htmlFor="dob" error={e.dob?.message}>
          <Input id="dob" type="date" autoComplete="bday" aria-invalid={!!e.dob} {...form.register('dob')} />
        </Field>
        <Field label="Email" htmlFor="email" error={e.email?.message}>
          <Input id="email" type="email" autoComplete="email" aria-invalid={!!e.email} {...form.register('email')} />
        </Field>
        <Field label="Mobile phone (optional)" htmlFor="phone" error={e.phone?.message} hint="For appointment reminders. We never text medical details.">
          <Input id="phone" type="tel" autoComplete="tel" aria-invalid={!!e.phone} {...form.register('phone')} />
        </Field>
        <Field label="Password" htmlFor="password" error={e.password?.message} hint="At least 8 characters with a letter, a number and a symbol.">
          <Input id="password" type="password" autoComplete="new-password" aria-invalid={!!e.password} {...form.register('password')} />
        </Field>
        <Button type="submit" loading={form.formState.isSubmitting}>
          Create account
        </Button>
      </form>
    </AuthCard>
  );
}
