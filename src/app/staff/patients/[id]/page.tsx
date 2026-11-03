'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CalendarPlus, FileSignature, MessageSquarePlus, ShieldAlert, Share2 } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import * as React from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/auth/auth-provider';
import { AppointmentCard } from '@/components/clinic/appointment-card';
import { BookDialog } from '@/components/clinic/book-dialog';
import { DocumentRow, UploadDialog } from '@/components/clinic/documents';
import { AnswersView } from '@/components/clinic/form-renderer';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Input, Textarea } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { QueryError } from '@/components/ui/query-error';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { api, ApiError, errorMessage } from '@/lib/api';
import { can, scopeFor, type DocumentCategory } from '@/lib/shared';
import type { Appointment, Chart, Doc, EncounterListItem, IntakeSubmissionView, Thread, VisitSummary } from '@/lib/types';
import { age, fmtDate, fmtDateTime, fmtTime } from '@/lib/utils';

export default function ChartPage() {
  const { id } = useParams<{ id: string }>();
  const q = useQuery({ queryKey: ['patient', id], queryFn: () => api<Chart>(`/patients/${id}`), retry: false });
  if (q.isLoading) return <Skeleton className="h-80" />;
  if (q.error instanceof ApiError && q.error.code === 'NO_CARE_RELATIONSHIP') return <BreakGlass patientId={id} onGranted={() => void q.refetch()} />;
  if (!q.data) return <QueryError error={q.error} title="Couldn’t open this chart" onRetry={() => void q.refetch()} retrying={q.isRefetching} />;
  return <ChartView chart={q.data} />;
}

function BreakGlass({ patientId, onGranted }: { patientId: string; onGranted: () => void }) {
  const [reason, setReason] = React.useState('');
  const grant = useMutation({
    mutationFn: () => api(`/patients/${patientId}/break-glass`, { method: 'POST', body: { reason } }),
    onSuccess: () => (toast.warning('Emergency access granted for 60 minutes. Every action is flagged in the audit log.'), onGranted()),
    onError: (err) => toast.error(errorMessage(err)),
  });
  return (
    <Card className="mx-auto max-w-lg p-6">
      <ShieldAlert className="size-10 text-warning" aria-hidden />
      <h1 className="mt-3 text-xl font-semibold">No care relationship</h1>
      <p className="mt-1 text-sm text-muted-foreground">You haven&apos;t seen this patient in the last 12 months and aren&apos;t assigned to them. In an emergency you can open the chart for 60 minutes.</p>
      <form className="mt-5 grid gap-3" onSubmit={(e) => (e.preventDefault(), grant.mutate())}>
        <Field label="Reason for emergency access" htmlFor="bg-reason" hint="Required, at least 15 characters. Reviewed by the clinic admin. Don't include clinical details." error={reason.length > 0 && reason.trim().length < 15 ? 'Describe the emergency in at least 15 characters' : undefined}>
          <Textarea id="bg-reason" value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        <Button type="submit" variant="destructive" loading={grant.isPending} disabled={reason.trim().length < 15}>
          <AlertTriangle /> Break the glass
        </Button>
      </form>
    </Card>
  );
}

function ChartView({ chart }: { chart: Chart }) {
  const { user } = useAuth();
  const role = user!.role;
  const clinical = can(role, 'clinical.read');
  const intake = can(role, 'intake.read');
  return (
    <div className="space-y-5">
      {chart.access.via === 'breakGlass' && (
        <div role="alert" className="flex items-center gap-2 rounded-lg border border-warning/50 bg-warning/15 px-4 py-2 text-sm">
          <AlertTriangle className="size-4" aria-hidden /> Emergency access until {chart.access.breakGlassExpiresAt ? fmtTime(chart.access.breakGlassExpiresAt) : ''}. Every view is flagged in the audit log and shown to the patient.
        </div>
      )}
      <div className="flex flex-wrap items-start gap-4">
        <div className="flex size-14 items-center justify-center rounded-full bg-accent text-lg font-semibold text-accent-foreground" aria-hidden>
          {chart.firstName[0]}
          {chart.lastName[0]}
        </div>
        <div className="flex-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            {chart.firstName} {chart.lastName}
          </h1>
          <p className="text-sm text-muted-foreground">
            {fmtDate(`${chart.dob}T12:00:00Z`)} · {age(chart.dob)} years {chart.hasPortalAccount ? '' : '· no portal account'}
          </p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {chart.careTeam.map((c) => (
              <Badge key={c.providerId} variant="secondary">
                {c.reason}: {c.name}
              </Badge>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {can(role, 'appointments.write') && (
            <BookDialog
              patient={{ id: chart.id, firstName: chart.firstName, lastName: chart.lastName, dob: chart.dob, phoneLast4: null, hasPortalAccount: chart.hasPortalAccount, nextAppointment: null }}
              trigger={
                <Button variant="outline">
                  <CalendarPlus /> Book
                </Button>
              }
            />
          )}
          {can(role, 'messages.write') && chart.hasPortalAccount && <MessagePatient patientId={chart.id} />}
        </div>
      </div>
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="visits">Visits</TabsTrigger>
          {intake && <TabsTrigger value="intake">Intake</TabsTrigger>}
          {clinical && <TabsTrigger value="notes">Notes</TabsTrigger>}
          {can(role, 'summaries.read') && <TabsTrigger value="summaries">Summaries</TabsTrigger>}
          <TabsTrigger value="documents">Documents</TabsTrigger>
        </TabsList>
        <TabsContent value="overview">
          <Overview chart={chart} />
        </TabsContent>
        <TabsContent value="visits">
          <Visits patientId={chart.id} />
        </TabsContent>
        {intake && (
          <TabsContent value="intake">
            <Intake patientId={chart.id} />
          </TabsContent>
        )}
        {clinical && (
          <TabsContent value="notes">
            <Notes patientId={chart.id} />
          </TabsContent>
        )}
        {can(role, 'summaries.read') && (
          <TabsContent value="summaries">
            <Summaries patientId={chart.id} />
          </TabsContent>
        )}
        <TabsContent value="documents">
          <Documents patientId={chart.id} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Overview({ chart }: { chart: Chart }) {
  const row = (label: string, value: React.ReactNode) => (
    <div>
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="text-sm">{value || '—'}</dd>
    </div>
  );
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <Card className="p-5">
        <h2 className="mb-3 font-semibold">Contact</h2>
        <dl className="grid gap-3">
          {row('Phone', chart.phone)}
          {row('Email', chart.email)}
          {row('Address', chart.address && `${chart.address.line1}${chart.address.line2 ? `, ${chart.address.line2}` : ''}, ${chart.address.city}, ${chart.address.state} ${chart.address.zip}`)}
        </dl>
      </Card>
      <Card className="p-5">
        <h2 className="mb-3 font-semibold">Insurance</h2>
        <dl className="grid gap-3">
          {row('Carrier', chart.insurance?.carrier)}
          {row('Member ID', chart.insurance?.memberId)}
          {row('Group', chart.insurance?.groupNumber)}
        </dl>
      </Card>
      <Card className="p-5">
        <h2 className="mb-3 font-semibold">Emergency contact</h2>
        <dl className="grid gap-3">
          {row('Name', chart.emergencyContact && `${chart.emergencyContact.name} (${chart.emergencyContact.relationship})`)}
          {row('Phone', chart.emergencyContact?.phone)}
        </dl>
      </Card>
    </div>
  );
}

function Visits({ patientId }: { patientId: string }) {
  const { user } = useAuth();
  const router = useRouter();
  const q = useQuery({ queryKey: ['patient', patientId, 'appointments'], queryFn: () => api<Appointment[]>(`/patients/${patientId}/appointments`) });
  const openNote = async (appointmentId: string) => {
    try {
      const e = await api<{ id: string }>('/encounters', { method: 'POST', body: { appointmentId } });
      router.push(`/staff/encounters/${e.id}`);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };
  if (q.isLoading) return <Skeleton className="h-40" />;
  if (q.isError) return <QueryError error={q.error} onRetry={() => q.refetch()} retrying={q.isRefetching} />;
  if (!q.data?.length) return <EmptyState icon={CalendarPlus} title="No visits" description="This patient has no appointments yet." />;
  return (
    <div className="grid gap-3">
      {q.data.map((a) => (
        <AppointmentCard
          key={a.id}
          a={a}
          staff
          actions={
            user?.providerId === a.provider.id && a.status !== 'CANCELLED' ? (
              <Button size="sm" variant="secondary" onClick={() => void openNote(a.id)}>
                <FileSignature /> Visit note
              </Button>
            ) : undefined
          }
        />
      ))}
    </div>
  );
}

function Intake({ patientId }: { patientId: string }) {
  const q = useQuery({ queryKey: ['patient', patientId, 'intake'], queryFn: () => api<IntakeSubmissionView[]>(`/patients/${patientId}/intake`) });
  if (q.isLoading) return <Skeleton className="h-40" />;
  if (q.isError) return <QueryError error={q.error} onRetry={() => q.refetch()} retrying={q.isRefetching} />;
  if (!q.data?.length) return <EmptyState icon={FileSignature} title="No forms yet" description="Forms the patient completes before visits appear here." />;
  return (
    <div className="grid gap-3">
      {q.data.map((s) => (
        <Card key={s.id} className="p-5">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-semibold">
              {s.form.name} <span className="text-xs font-normal text-muted-foreground">v{s.form.version}</span>
            </h3>
            <p className="text-xs text-muted-foreground">
              For {fmtDateTime(s.appointment.startsAt)} · completed {fmtDateTime(s.completedAt)}
              {s.signatureFileId ? ' · signed' : ''}
            </p>
          </div>
          <AnswersView schema={s.form.schema} answers={s.answers} />
        </Card>
      ))}
    </div>
  );
}

function Notes({ patientId }: { patientId: string }) {
  const q = useQuery({ queryKey: ['patient', patientId, 'encounters'], queryFn: () => api<EncounterListItem[]>(`/patients/${patientId}/encounters`) });
  if (q.isLoading) return <Skeleton className="h-40" />;
  if (q.isError) return <QueryError error={q.error} onRetry={() => q.refetch()} retrying={q.isRefetching} />;
  if (!q.data?.length) return <EmptyState icon={FileSignature} title="No visit notes" description="Notes appear after a provider starts one from an appointment." />;
  return (
    <ul className="grid gap-3">
      {q.data.map((e) => (
        <li key={e.id}>
          <Link href={`/staff/encounters/${e.id}`}>
            <Card className="p-4 hover:bg-accent/40">
              <div className="flex flex-wrap items-center gap-2">
                <p className="flex-1 font-medium">
                  {e.appointment.service.name} · {fmtDate(e.appointment.startsAt)}
                </p>
                {e.version > 1 && <Badge variant="outline">Amended v{e.version}</Badge>}
                <Badge variant={e.status === 'SIGNED' ? 'success' : 'warning'}>{e.status === 'SIGNED' ? 'Signed' : 'Draft'}</Badge>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {e.provider.displayName}
                {e.assessment ? ` · ${e.assessment}` : ''}
              </p>
            </Card>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Summaries({ patientId }: { patientId: string }) {
  const q = useQuery({ queryKey: ['patient', patientId, 'summaries'], queryFn: () => api<VisitSummary[]>(`/patients/${patientId}/visit-summaries`) });
  if (q.isLoading) return <Skeleton className="h-40" />;
  if (q.isError) return <QueryError error={q.error} onRetry={() => q.refetch()} retrying={q.isRefetching} />;
  if (!q.data?.length) return <EmptyState icon={Share2} title="No summaries" description="Summaries are written from a signed note and shared with the patient." />;
  return (
    <div className="grid gap-3">
      {q.data.map((s) => (
        <Card key={s.id} className="p-4">
          <div className="flex flex-wrap items-center gap-2">
            <p className="flex-1 font-medium">
              {s.service} · {fmtDate(s.visitDate)}
            </p>
            <Badge variant={s.sharedAt ? (s.readAt ? 'success' : 'default') : 'outline'}>{s.sharedAt ? (s.readAt ? 'Read by patient' : 'Shared') : 'Not shared'}</Badge>
          </div>
          <p className="mt-2 whitespace-pre-wrap text-sm">{s.content}</p>
        </Card>
      ))}
    </div>
  );
}

function Documents({ patientId }: { patientId: string }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const key = ['patient', patientId, 'documents'];
  const q = useQuery({ queryKey: key, queryFn: () => api<Doc[]>(`/patients/${patientId}/documents`) });
  const nonClinical = scopeFor(user!.role, 'documents.write') === 'nonClinical';
  const categories: DocumentCategory[] = nonClinical ? ['ID', 'INSURANCE', 'OTHER'] : ['LAB', 'CLINICAL', 'ID', 'INSURANCE', 'OTHER'];
  const share = useMutation({
    mutationFn: ({ id, shared }: { id: string; shared: boolean }) => api(`/documents/${id}`, { method: 'PATCH', body: { sharedWithPatient: shared } }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: key }),
    onError: (err) => toast.error(errorMessage(err)),
  });
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{nonClinical ? 'Front desk sees non-clinical documents only (ID, insurance, consent, other).' : 'Download links last 5 minutes; every open is audited.'}</p>
        {can(user!.role, 'documents.write') && <UploadDialog endpoint={`/patients/${patientId}/documents`} categories={categories} invalidate={key} allowShare />}
      </div>
      {q.isLoading ? (
        <Skeleton className="h-32" />
      ) : q.isError ? (
        <QueryError error={q.error} onRetry={() => q.refetch()} retrying={q.isRefetching} />
      ) : !q.data?.length ? (
        <EmptyState icon={Share2} title="No documents" description="Uploads from the patient and the clinic appear here." />
      ) : (
        <Card>
          <ul className="divide-y">
            {q.data.map((d) => (
              <DocumentRow
                key={d.id}
                doc={d}
                actions={
                  d.category !== 'CONSENT' && (
                    <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <input type="checkbox" className="size-3.5 accent-[var(--primary)]" checked={d.sharedWithPatient} disabled={share.isPending} onChange={(e) => share.mutate({ id: d.id, shared: e.target.checked })} />
                      Shared with patient
                    </label>
                  )
                }
              />
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

function MessagePatient({ patientId }: { patientId: string }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [subject, setSubject] = React.useState('');
  const [body, setBody] = React.useState('');
  const send = useMutation({
    mutationFn: () => api<Thread>('/threads', { method: 'POST', body: { subject, body, patientId } }),
    onSuccess: (t) => router.push(`/staff/messages?thread=${t.id}`),
    onError: (err) => toast.error(errorMessage(err)),
  });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <MessageSquarePlus /> Message
      </Button>
      <DialogContent title="Message the patient" description="The patient gets a notification that says only “you have a new message”.">
        <form className="grid gap-4" onSubmit={(e) => (e.preventDefault(), send.mutate())}>
          <Field label="Subject" htmlFor="m-subject">
            <Input id="m-subject" value={subject} onChange={(e) => setSubject(e.target.value)} required />
          </Field>
          <Field label="Message" htmlFor="m-body">
            <Textarea id="m-body" rows={5} value={body} onChange={(e) => setBody(e.target.value)} required />
          </Field>
          <div className="flex justify-end">
            <Button type="submit" loading={send.isPending} disabled={!subject.trim() || !body.trim()}>
              Send
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
