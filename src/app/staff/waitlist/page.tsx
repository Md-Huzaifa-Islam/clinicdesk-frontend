'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BellRing, ClipboardList, Plus } from 'lucide-react';
import Link from 'next/link';
import * as React from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/auth/auth-provider';
import { BookDialog } from '@/components/clinic/book-dialog';
import { PatientPicker } from '@/components/clinic/patient-picker';
import { PageHeader } from '@/components/shell/staff-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { NativeSelect, Textarea } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { QueryError } from '@/components/ui/query-error';
import { Skeleton } from '@/components/ui/skeleton';
import { api, errorMessage } from '@/lib/api';
import { useProviders, useServices } from '@/lib/queries';
import { can } from '@/lib/shared';
import type { PatientHit, WaitlistEntry } from '@/lib/types';
import { fmtDateTime, relative } from '@/lib/utils';

export default function WaitlistPage() {
  const { user } = useAuth();
  const providers = useProviders();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['waitlist'], queryFn: () => api<WaitlistEntry[]>('/waitlist') });
  const resolve = useMutation({
    mutationFn: (id: string) => api(`/waitlist/${id}`, { method: 'DELETE' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['waitlist'] }),
    onError: (err) => toast.error(errorMessage(err)),
  });
  const write = !!user && can(user.role, 'appointments.write') && user.role !== 'PROVIDER';
  return (
    <div>
      <PageHeader title="Waitlist" description="Patients who want an earlier time. When a matching visit is cancelled the entry is flagged and the front desk is notified." actions={write ? <AddDialog /> : undefined} />
      {q.isLoading ? (
        <Skeleton className="h-48" />
      ) : q.isError ? (
        <QueryError error={q.error} onRetry={() => q.refetch()} retrying={q.isRefetching} />
      ) : !q.data?.length ? (
        <EmptyState icon={ClipboardList} title="Waitlist is empty" description="Add patients who want to be called if a slot opens." />
      ) : (
        <div className="grid gap-3">
          {q.data.map((w) => (
            <Card key={w.id} className={`flex flex-wrap items-center gap-3 p-4 ${w.slotOpenAt ? 'border-success/50' : ''}`}>
              <div className="min-w-0 flex-1">
                <Link href={`/staff/patients/${w.patient.id}`} className="font-medium text-primary hover:underline">
                  {w.patient.name}
                </Link>
                <p className="text-sm text-muted-foreground">
                  {w.service.name}
                  {w.providerId ? ` · ${providers.data?.find((p) => p.id === w.providerId)?.displayName ?? ''}` : ' · any provider'} · added {relative(w.createdAt)}
                </p>
                {w.note && <p className="text-sm">{w.note}</p>}
              </div>
              {w.slotOpenAt && (
                <Badge variant="success">
                  <BellRing className="size-3" aria-hidden /> Slot opened {fmtDateTime(w.slotOpenAt)}
                </Badge>
              )}
              {write && (
                <>
                  <BookDialog patient={{ id: w.patient.id, firstName: w.patient.name.split(' ')[0]!, lastName: w.patient.name.split(' ').slice(1).join(' '), dob: '', phoneLast4: null, hasPortalAccount: true, nextAppointment: null }} trigger={<Button size="sm">Book</Button>} />
                  <Button size="sm" variant="ghost" onClick={() => resolve.mutate(w.id)}>
                    Remove
                  </Button>
                </>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function AddDialog() {
  const services = useServices();
  const providers = useProviders();
  const qc = useQueryClient();
  const [open, setOpen] = React.useState(false);
  const [patient, setPatient] = React.useState<PatientHit | null>(null);
  const [serviceId, setServiceId] = React.useState('');
  const [providerId, setProviderId] = React.useState('');
  const [note, setNote] = React.useState('');
  const add = useMutation({
    mutationFn: () => api('/waitlist', { method: 'POST', body: { patientId: patient!.id, serviceId, providerId: providerId || undefined, note: note || undefined } }),
    onSuccess: () => (setOpen(false), toast.success('Added to the waitlist'), void qc.invalidateQueries({ queryKey: ['waitlist'] })),
    onError: (err) => toast.error(errorMessage(err)),
  });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button onClick={() => setOpen(true)}>
        <Plus /> Add
      </Button>
      <DialogContent title="Add to waitlist">
        <form className="grid gap-4" onSubmit={(e) => (e.preventDefault(), add.mutate())}>
          <Field label="Patient" htmlFor="wl-p">
            <PatientPicker value={patient} onChange={setPatient} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Service" htmlFor="wl-s">
              <NativeSelect id="wl-s" value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
                <option value="">Choose…</option>
                {services.data?.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Provider" htmlFor="wl-pr">
              <NativeSelect id="wl-pr" value={providerId} onChange={(e) => setProviderId(e.target.value)}>
                <option value="">Any</option>
                {providers.data?.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.displayName}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </div>
          <Field label="Note" htmlFor="wl-n">
            <Textarea id="wl-n" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. mornings only" />
          </Field>
          <div className="flex justify-end">
            <Button type="submit" loading={add.isPending} disabled={!patient || !serviceId}>
              Add
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
