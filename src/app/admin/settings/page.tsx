'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as React from 'react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shell/staff-shell';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { api, ApiError, errorMessage } from '@/lib/api';
import { usePolicies } from '@/lib/queries';
import type { Policies } from '@/lib/types';

export default function SettingsPage() {
  const q = usePolicies();
  const qc = useQueryClient();
  const [p, setP] = React.useState<Policies | null>(null);
  const [reminders, setReminders] = React.useState('');
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  React.useEffect(() => {
    if (q.data && !p) {
      setP(q.data);
      setReminders(q.data.reminderHoursBefore.join(', '));
    }
  }, [q.data, p]);
  const save = useMutation({
    mutationFn: () => api<Policies>('/admin/settings/policies', { method: 'PUT', body: { ...p, reminderHoursBefore: reminders.split(',').map((s) => Number(s.trim())).filter((n) => n > 0) } }),
    onSuccess: (d) => (qc.setQueryData(['policies'], d), setErrors({}), toast.success('Policies saved')),
    onError: (err) => (err instanceof ApiError && setErrors(err.fieldErrors), toast.error(errorMessage(err))),
  });
  if (!p) return <Skeleton className="h-80" />;
  const num = (k: keyof Policies, label: string, hint: string) => (
    <Field label={label} htmlFor={k} hint={hint} error={errors[k]}>
      <Input id={k} type="number" min={0} value={String(p[k])} onChange={(e) => setP({ ...p, [k]: Number(e.target.value) })} />
    </Field>
  );
  return (
    <div className="max-w-2xl">
      <PageHeader title="Clinic policies" description="Applied by the API: booking limits, the cancellation window and automated reminders." />
      <form onSubmit={(e) => (e.preventDefault(), save.mutate())}>
        <Card className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label="Clinic name" htmlFor="clinicName" error={errors.clinicName}>
            <Input id="clinicName" value={p.clinicName} onChange={(e) => setP({ ...p, clinicName: e.target.value })} />
          </Field>
          <Field label="Time zone" htmlFor="timezone" hint="IANA name, e.g. America/New_York">
            <Input id="timezone" value={p.timezone} onChange={(e) => setP({ ...p, timezone: e.target.value })} />
          </Field>
          {num('cancellationWindowHours', 'Cancellation window (hours)', 'Patients can change or cancel online until this long before a visit')}
          {num('minBookingNoticeHours', 'Minimum booking notice (hours)', 'Earliest online booking from now')}
          {num('maxBookingDays', 'Booking horizon (days)', 'How far ahead patients can book')}
          {num('intakeReminderHoursBefore', 'Intake reminder (hours before)', 'Sent if forms are incomplete')}
          <Field label="Appointment reminders (hours before)" htmlFor="reminders" hint="Comma-separated, e.g. 48, 2" error={errors.reminderHoursBefore}>
            <Input id="reminders" value={reminders} onChange={(e) => setReminders(e.target.value)} />
          </Field>
          <div className="flex items-end justify-end sm:col-span-2">
            <Button type="submit" loading={save.isPending}>
              Save policies
            </Button>
          </div>
        </Card>
      </form>
    </div>
  );
}
