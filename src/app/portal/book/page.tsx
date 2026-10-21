'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, MapPin, Sparkles, Video } from 'lucide-react';
import Link from 'next/link';
import * as React from 'react';
import { toast } from 'sonner';
import { SlotPicker } from '@/components/clinic/slot-picker';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Textarea } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { api, ApiError, errorMessage } from '@/lib/api';
import { useProviders, useServices } from '@/lib/queries';
import type { Appointment, Service, VisitMode } from '@/lib/types';
import { cn, fmtDateTime } from '@/lib/utils';

const STEPS = ['Service', 'Provider', 'Time', 'Confirm'];

export default function BookPage() {
  const services = useServices();
  const providers = useProviders();
  const qc = useQueryClient();
  const [step, setStep] = React.useState(0);
  const [service, setService] = React.useState<Service | null>(null);
  const [mode, setMode] = React.useState<VisitMode>('IN_PERSON');
  const [providerId, setProviderId] = React.useState<string>('any');
  const [slot, setSlot] = React.useState<string | null>(null);
  const [reason, setReason] = React.useState('');
  const [booked, setBooked] = React.useState<Appointment | null>(null);

  const book = useMutation({
    mutationFn: () => api<Appointment>('/appointments', { method: 'POST', body: { serviceId: service!.id, providerId, startsAt: slot, mode, reason: reason || undefined } }),
    onSuccess: (a) => {
      setBooked(a);
      void qc.invalidateQueries({ queryKey: ['me', 'appointments'] });
    },
    onError: (err) => {
      if (err instanceof ApiError && err.code === 'SLOT_TAKEN') {
        toast.error('Someone just booked that time. Please pick another.');
        setSlot(null);
        setStep(2);
        void qc.invalidateQueries({ queryKey: ['availability'] });
      } else toast.error(errorMessage(err));
    },
  });

  if (booked) {
    return (
      <Card className="mx-auto max-w-lg p-6 text-center">
        <CheckCircle2 className="mx-auto size-12 text-success" aria-hidden />
        <h1 className="mt-3 text-xl font-semibold">You&apos;re booked</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {booked.service.name} with {booked.provider.displayName}
          <br />
          {fmtDateTime(booked.startsAt)} · {booked.mode === 'TELEHEALTH' ? 'Video visit' : 'In person'}
        </p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button asChild>
            <Link href={`/portal/intake/${booked.id}`}>Complete your forms now</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/portal/appointments">See my visits</Link>
          </Button>
        </div>
      </Card>
    );
  }

  const offered = (providers.data ?? []).filter((p) => service?.providerIds.includes(p.id));

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-semibold tracking-tight">Book a visit</h1>
      <ol className="mt-4 flex gap-2" aria-label="Steps">
        {STEPS.map((s, i) => (
          <li key={s} aria-current={i === step ? 'step' : undefined} className={cn('flex-1 rounded-full py-1 text-center text-xs font-medium', i <= step ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}>
            {i + 1}. {s}
          </li>
        ))}
      </ol>
      {step > 0 && (
        <Button variant="ghost" size="sm" className="mt-3" onClick={() => setStep(step - 1)}>
          <ArrowLeft /> Back
        </Button>
      )}

      <div className="mt-4">
        {step === 0 && (
          <div className="grid gap-3">
            {services.isLoading && <Skeleton className="h-40" />}
            {(services.data ?? []).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setService(s);
                  setMode(s.mode === 'TELEHEALTH' ? 'TELEHEALTH' : 'IN_PERSON');
                  setProviderId('any');
                  setSlot(null);
                  setStep(1);
                }}
                className="rounded-xl border bg-card p-4 text-left hover:border-primary hover:bg-accent/40"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-semibold">{s.name}</span>
                  <span className="text-xs text-muted-foreground">{s.durationMin} min</span>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{s.description}</p>
                <p className="mt-2 flex items-center gap-1 text-xs text-accent-foreground">
                  {s.mode !== 'IN_PERSON' && <Video className="size-3" aria-hidden />}
                  {s.mode !== 'TELEHEALTH' && <MapPin className="size-3" aria-hidden />}
                  {s.mode === 'BOTH' ? 'In person or video' : s.mode === 'TELEHEALTH' ? 'Video only' : 'In person'}
                </p>
              </button>
            ))}
          </div>
        )}

        {step === 1 && service && (
          <div className="grid gap-4">
            {service.mode === 'BOTH' && (
              <fieldset>
                <legend className="mb-2 text-sm font-medium">How would you like to be seen?</legend>
                <div className="grid grid-cols-2 gap-2">
                  {(['IN_PERSON', 'TELEHEALTH'] as const).map((m) => (
                    <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={cn('flex items-center justify-center gap-2 rounded-lg border p-3 text-sm font-medium', mode === m ? 'border-primary bg-primary/10 text-primary' : 'bg-card')}>
                      {m === 'TELEHEALTH' ? <Video className="size-4" aria-hidden /> : <MapPin className="size-4" aria-hidden />}
                      {m === 'TELEHEALTH' ? 'Video visit' : 'In person'}
                    </button>
                  ))}
                </div>
              </fieldset>
            )}
            <p className="text-sm font-medium">Choose a provider</p>
            <button type="button" onClick={() => (setProviderId('any'), setStep(2))} className="flex items-center gap-3 rounded-xl border bg-card p-4 text-left hover:border-primary">
              <Sparkles className="size-5 text-primary" aria-hidden />
              <span>
                <span className="block font-semibold">First available</span>
                <span className="text-sm text-muted-foreground">The earliest time with any of our providers</span>
              </span>
            </button>
            {offered.map((p) => (
              <button key={p.id} type="button" onClick={() => (setProviderId(p.id), setStep(2))} className="flex items-center gap-3 rounded-xl border bg-card p-4 text-left hover:border-primary">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white" style={{ background: p.color }} aria-hidden>
                  {p.displayName.replace(/^Dr\.\s*/, '').split(' ').map((x) => x[0]).slice(0, 2).join('')}
                </span>
                <span>
                  <span className="block font-semibold">{p.displayName}</span>
                  <span className="text-sm text-muted-foreground">{p.specialty}</span>
                </span>
              </button>
            ))}
          </div>
        )}

        {step === 2 && service && (
          <Card className="p-4">
            <SlotPicker
              serviceId={service.id}
              providerId={providerId}
              value={slot}
              onPick={(s) => {
                setSlot(s);
                setStep(3);
              }}
            />
          </Card>
        )}

        {step === 3 && service && slot && (
          <Card className="grid gap-4 p-5">
            <div>
              <p className="text-sm text-muted-foreground">You&apos;re booking</p>
              <p className="text-lg font-semibold">{service.name}</p>
              <p className="text-sm">
                {fmtDateTime(slot)} · {mode === 'TELEHEALTH' ? 'Video visit' : 'In person'} · {providerId === 'any' ? 'First available provider' : offered.find((p) => p.id === providerId)?.displayName}
              </p>
            </div>
            <Field label="Reason for the visit (optional)" htmlFor="reason" hint="Only your care team can read this.">
              <Textarea id="reason" value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
            </Field>
            <Button loading={book.isPending} onClick={() => book.mutate()}>
              Confirm booking
            </Button>
          </Card>
        )}
      </div>
    </div>
  );
}
