'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CalendarClock, History, Lock, PenLine, Send } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import * as React from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/auth/auth-provider';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { NativeSelect, Textarea } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { api, errorMessage } from '@/lib/api';
import type { Encounter, Soap } from '@/lib/types';
import { cn, fmtDate, fmtDateTime } from '@/lib/utils';

const SECTIONS: { key: keyof Soap; label: string; hint: string }[] = [
  { key: 'subjective', label: 'Subjective', hint: 'History, symptoms in the patient’s words' },
  { key: 'objective', label: 'Objective', hint: 'Vitals, exam, results' },
  { key: 'assessment', label: 'Assessment', hint: 'Diagnosis or impression' },
  { key: 'plan', label: 'Plan', hint: 'Treatment, orders, follow-up' },
];

export default function EncounterPage() {
  const { id } = useParams<{ id: string }>();
  const q = useQuery({ queryKey: ['encounter', id], queryFn: () => api<Encounter>(`/encounters/${id}`) });
  if (q.isLoading) return <Skeleton className="h-96" />;
  if (!q.data) return <p className="text-destructive">{errorMessage(q.error)}</p>;
  return <Editor key={q.data.id + q.data.status} e={q.data} />;
}

function Editor({ e }: { e: Encounter }) {
  const { user } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();
  const author = user?.providerId === e.provider.id;
  const editable = author && e.status === 'DRAFT';
  const [soap, setSoap] = React.useState<Soap>(e.soap);
  const [saved, setSaved] = React.useState<'saved' | 'saving' | 'dirty'>('saved');
  const latest = e.versions[e.versions.length - 1]?.id === e.id;

  const save = useMutation({
    mutationFn: (s: Soap) => api<Encounter>(`/encounters/${e.id}`, { method: 'PATCH', body: { soap: s } }),
    onMutate: () => setSaved('saving'),
    onSuccess: () => setSaved('saved'),
    onError: (err) => (setSaved('dirty'), toast.error(errorMessage(err))),
  });
  // Autosave a moment after typing stops.
  React.useEffect(() => {
    if (!editable || saved !== 'dirty') return;
    const t = window.setTimeout(() => save.mutate(soap), 1200);
    return () => window.clearTimeout(t);
  }, [soap, saved, editable, save]);

  const sign = async () => {
    if (saved !== 'saved') await save.mutateAsync(soap);
    try {
      await api(`/encounters/${e.id}/sign`, { method: 'POST' });
      toast.success('Note signed and locked');
      void qc.invalidateQueries({ queryKey: ['encounter', e.id] });
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <Button asChild variant="ghost" size="sm">
        <Link href={`/staff/patients/${e.patient.id}`}>
          <ArrowLeft /> {e.patient.name}
        </Link>
      </Button>
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex-1">
          <h1 className="text-2xl font-semibold tracking-tight">Visit note</h1>
          <p className="text-sm text-muted-foreground">
            {e.patient.name} · {e.appointment.service.name} · {fmtDateTime(e.appointment.startsAt)} · {e.provider.displayName}
          </p>
          {e.amendReason && <p className="mt-1 text-sm">Amendment (v{e.version}): {e.amendReason}</p>}
        </div>
        <Badge variant={e.status === 'SIGNED' ? 'success' : 'warning'}>
          {e.status === 'SIGNED' ? (
            <>
              <Lock className="size-3" aria-hidden /> Signed {e.signedAt ? fmtDateTime(e.signedAt) : ''}
            </>
          ) : (
            'Draft'
          )}
        </Badge>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_16rem]">
        <Card className="grid gap-4 p-5">
          {SECTIONS.map((s) => (
            <Field key={s.key} label={s.label} htmlFor={`soap-${s.key}`} hint={s.hint}>
              <Textarea
                id={`soap-${s.key}`}
                rows={s.key === 'plan' || s.key === 'subjective' ? 4 : 3}
                readOnly={!editable}
                className={cn(!editable && 'bg-muted/40')}
                value={soap[s.key]}
                onChange={(ev) => {
                  setSoap({ ...soap, [s.key]: ev.target.value });
                  setSaved('dirty');
                }}
              />
            </Field>
          ))}
          <div className="flex flex-wrap items-center gap-2 border-t pt-4">
            {editable && (
              <>
                <span className="text-xs text-muted-foreground" aria-live="polite">
                  {saved === 'saving' ? 'Saving…' : saved === 'dirty' ? 'Unsaved changes' : 'All changes saved'}
                </span>
                <ConfirmDialog
                  trigger={
                    <Button className="ml-auto">
                      <PenLine /> Sign note
                    </Button>
                  }
                  title="Sign and lock this note?"
                  description="A signed note can never be edited. Corrections become a new amended version."
                  confirmLabel="Sign"
                  destructive={false}
                  onConfirm={sign}
                />
              </>
            )}
            {author && e.status === 'SIGNED' && latest && <AmendDialog id={e.id} onDone={(newId) => router.push(`/staff/encounters/${newId}`)} />}
            {!author && <p className="text-xs text-muted-foreground">Read-only: only the author can change this note.</p>}
          </div>
        </Card>
        <div className="space-y-4">
          <Card className="p-4">
            <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold">
              <History className="size-4" aria-hidden /> Versions
            </h2>
            <ol className="grid gap-1 text-sm">
              {e.versions.map((v) => (
                <li key={v.id}>
                  <Link href={`/staff/encounters/${v.id}`} aria-current={v.id === e.id ? 'page' : undefined} className={cn('block rounded px-2 py-1 hover:bg-accent', v.id === e.id && 'bg-accent font-medium')}>
                    v{v.version} · {v.status === 'SIGNED' ? `signed ${v.signedAt ? fmtDate(v.signedAt) : ''}` : 'draft'}
                  </Link>
                </li>
              ))}
            </ol>
          </Card>
          {author && e.status === 'SIGNED' && <FollowUp patientId={e.patient.id} encounterId={e.id} />}
        </div>
      </div>
      {author && e.status === 'SIGNED' && <SummaryCard e={e} />}
      {!author && e.summary && (
        <Card className="p-5">
          <h2 className="font-semibold">Visit summary</h2>
          <p className="mt-2 whitespace-pre-wrap text-sm">{e.summary.content}</p>
        </Card>
      )}
    </div>
  );
}

function AmendDialog({ id, onDone }: { id: string; onDone: (id: string) => void }) {
  const [open, setOpen] = React.useState(false);
  const [reason, setReason] = React.useState('');
  const amend = useMutation({
    mutationFn: () => api<Encounter>(`/encounters/${id}/amend`, { method: 'POST', body: { reason } }),
    onSuccess: (e) => onDone(e.id),
    onError: (err) => toast.error(errorMessage(err)),
  });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button variant="outline" onClick={() => setOpen(true)}>
        Amend
      </Button>
      <DialogContent title="Amend this note" description="Creates a new version prefilled with this one. The signed version stays exactly as it is.">
        <form className="grid gap-3" onSubmit={(ev) => (ev.preventDefault(), amend.mutate())}>
          <Field label="Reason for the amendment" htmlFor="amend-reason">
            <Textarea id="amend-reason" value={reason} onChange={(ev) => setReason(ev.target.value)} />
          </Field>
          <div className="flex justify-end">
            <Button type="submit" loading={amend.isPending} disabled={reason.trim().length < 5}>
              Create amendment
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function SummaryCard({ e }: { e: Encounter }) {
  const qc = useQueryClient();
  const [content, setContent] = React.useState(e.summary?.content ?? '');
  const share = useMutation({
    mutationFn: async () => {
      if (e.summary && !e.summary.sharedAt) return api(`/visit-summaries/${e.summary.id}/share`, { method: 'POST' });
      return api('/visit-summaries', { method: 'POST', body: { encounterId: e.id, content, share: true } });
    },
    onSuccess: () => (toast.success('Summary shared with the patient'), void qc.invalidateQueries({ queryKey: ['encounter', e.id] })),
    onError: (err) => toast.error(errorMessage(err)),
  });
  return (
    <Card className="p-5">
      <div className="flex items-center gap-2">
        <h2 className="flex-1 font-semibold">Visit summary for the patient</h2>
        {e.summary?.sharedAt && <Badge variant={e.summary.readAt ? 'success' : 'default'}>{e.summary.readAt ? `Read ${fmtDateTime(e.summary.readAt)}` : `Shared ${fmtDateTime(e.summary.sharedAt)}`}</Badge>}
      </div>
      <p className="mt-1 text-sm text-muted-foreground">Plain language. The patient reads it in the portal; the notification never includes it.</p>
      {e.summary?.sharedAt ? (
        <p className="mt-3 whitespace-pre-wrap text-sm">{e.summary.content}</p>
      ) : (
        <form className="mt-3 grid gap-3" onSubmit={(ev) => (ev.preventDefault(), share.mutate())}>
          <label htmlFor="summary" className="sr-only">
            Summary
          </label>
          <Textarea id="summary" rows={4} value={content} readOnly={!!e.summary} onChange={(ev) => setContent(ev.target.value)} placeholder="What we found, what to do next, when to call us." />
          <div>
            <Button type="submit" loading={share.isPending} disabled={!content.trim()}>
              <Send /> Share with patient
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}

function FollowUp({ patientId, encounterId }: { patientId: string; encounterId: string }) {
  const [months, setMonths] = React.useState('3');
  const [note, setNote] = React.useState('');
  const order = useMutation({
    mutationFn: () => api<{ dueDate: string }>('/recalls', { method: 'POST', body: { patientId, encounterId, dueInMonths: Number(months), note } }),
    onSuccess: (r) => (toast.success(`Follow-up due ${fmtDate(`${r.dueDate}T12:00:00Z`)} added to recalls`), setNote('')),
    onError: (err) => toast.error(errorMessage(err)),
  });
  return (
    <Card className="p-4">
      <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold">
        <CalendarClock className="size-4" aria-hidden /> Order follow-up
      </h2>
      <form className="grid gap-2" onSubmit={(ev) => (ev.preventDefault(), order.mutate())}>
        <Field label="In" htmlFor="fu-months">
          <NativeSelect id="fu-months" value={months} onChange={(ev) => setMonths(ev.target.value)}>
            {[1, 2, 3, 6, 12].map((m) => (
              <option key={m} value={m}>
                {m} month{m > 1 ? 's' : ''}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Note" htmlFor="fu-note">
          <Textarea id="fu-note" rows={2} value={note} onChange={(ev) => setNote(ev.target.value)} />
        </Field>
        <Button type="submit" size="sm" variant="outline" loading={order.isPending} disabled={!note.trim()}>
          Add recall
        </Button>
      </form>
    </Card>
  );
}
