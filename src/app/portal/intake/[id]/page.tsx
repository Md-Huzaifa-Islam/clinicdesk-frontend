'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ClipboardList } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import * as React from 'react';
import { toast } from 'sonner';
import { FormRenderer } from '@/components/clinic/form-renderer';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { api, ApiError, errorMessage } from '@/lib/api';
import { validateAnswers, type FormAnswers } from '@/lib/shared';
import type { IntakeForAppointment, IntakeForm } from '@/lib/types';
import { fmtDateTime } from '@/lib/utils';

export default function IntakePage() {
  const { id } = useParams<{ id: string }>();
  const q = useQuery({ queryKey: ['intake', id], queryFn: () => api<IntakeForAppointment>(`/me/intake/${id}`) });
  if (q.isLoading) return <Skeleton className="h-64" />;
  if (!q.data) return <p className="text-destructive">{errorMessage(q.error)}</p>;
  const done = q.data.forms.filter((f) => f.submission).length;
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Before your visit</h1>
        <p className="text-sm text-muted-foreground">
          {fmtDateTime(q.data.appointment.startsAt)} · {done} of {q.data.forms.length} forms complete
        </p>
      </div>
      {!q.data.editable && <p className="rounded-lg border bg-muted p-3 text-sm">This visit is over, so the forms are read-only.</p>}
      {q.data.forms.map((f) => (
        <IntakeFormCard key={f.key} form={f} appointmentId={id} editable={q.data.editable} />
      ))}
      {done === q.data.forms.length && (
        <Card className="flex items-center gap-3 p-4">
          <CheckCircle2 className="size-6 text-success" aria-hidden />
          <p className="flex-1 text-sm">All set. Your care team will see your answers before the visit.</p>
          <Button asChild variant="outline" size="sm">
            <Link href="/portal/appointments">Back to visits</Link>
          </Button>
        </Card>
      )}
    </div>
  );
}

function IntakeFormCard({ form, appointmentId, editable }: { form: IntakeForm; appointmentId: string; editable: boolean }) {
  const qc = useQueryClient();
  const [open, setOpen] = React.useState(!form.submission && editable);
  const [values, setValues] = React.useState<FormAnswers>(form.submission?.answers ?? {});
  const [signature, setSignature] = React.useState<string | null>(null);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [busy, setBusy] = React.useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = Object.fromEntries(Object.entries(values).filter(([, v]) => v !== ''));
    const local = validateAnswers(form.schema, clean, { hasSignature: !!signature || !!form.submission?.hasSignature });
    setErrors(local);
    if (Object.keys(local).length) {
      document.getElementById(`${form.key}-${Object.keys(local)[0]}`)?.focus();
      return;
    }
    setBusy(true);
    try {
      await api('/intake-submissions', { method: 'POST', body: { appointmentId, templateId: form.templateId, answers: clean, ...(signature ? { signaturePng: signature } : {}) } });
      toast.success(`${form.name} saved`);
      setOpen(false);
      void qc.invalidateQueries({ queryKey: ['intake', appointmentId] });
      void qc.invalidateQueries({ queryKey: ['me', 'appointments'] });
    } catch (err) {
      if (err instanceof ApiError) setErrors(err.fieldErrors);
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center gap-3">
        <ClipboardList className="size-5 text-primary" aria-hidden />
        <div className="flex-1">
          <h2 className="font-semibold">{form.name}</h2>
          <p className="text-sm text-muted-foreground">{form.description}</p>
        </div>
        {form.submission ? <Badge variant="success">Completed</Badge> : <Badge variant="warning">To do</Badge>}
        {!open && (
          <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
            {form.submission ? (editable ? 'Review or edit' : 'View') : 'Start'}
          </Button>
        )}
      </div>
      {open && (
        <form onSubmit={submit} className="mt-5 border-t pt-5" noValidate>
          <FormRenderer
            schema={form.schema}
            values={values}
            errors={errors}
            idPrefix={form.key}
            onChange={(fid, v) => setValues((s) => ({ ...s, [fid]: v }))}
            onSignature={setSignature}
            hasSignature={form.submission?.hasSignature}
            disabled={!editable}
          />
          {editable && (
            <div className="mt-6 flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                Close
              </Button>
              <Button type="submit" loading={busy}>
                {form.submission ? 'Save changes' : 'Submit'}
              </Button>
            </div>
          )}
        </form>
      )}
    </Card>
  );
}
