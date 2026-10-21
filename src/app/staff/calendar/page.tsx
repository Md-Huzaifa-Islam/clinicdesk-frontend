'use client';

import type { DatesSetArg, EventClickArg, EventContentArg } from '@fullcalendar/core';
import interactionPlugin from '@fullcalendar/interaction';
import luxonPlugin from '@fullcalendar/luxon3';
import FullCalendar from '@fullcalendar/react';
import timeGridPlugin from '@fullcalendar/timegrid';
import dayGridPlugin from '@fullcalendar/daygrid';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { UserPlus } from 'lucide-react';
import * as React from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/auth/auth-provider';
import { AppointmentPanel } from '@/components/clinic/appointment-panel';
import { BookDialog } from '@/components/clinic/book-dialog';
import { PatientPicker } from '@/components/clinic/patient-picker';
import { PageHeader } from '@/components/shell/staff-shell';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { NativeSelect } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { api, errorMessage } from '@/lib/api';
import { useProviders, useServices } from '@/lib/queries';
import type { Appointment, PatientHit } from '@/lib/types';
import { CLINIC_TZ } from '@/lib/utils';

export default function CalendarPage() {
  const { user } = useAuth();
  const providers = useProviders();
  const [range, setRange] = React.useState<{ from: string; to: string } | null>(null);
  const [providerId, setProviderId] = React.useState('');
  const [selected, setSelected] = React.useState<string | null>(null);
  const isProvider = user?.role === 'PROVIDER';
  const q = useQuery({
    queryKey: ['calendar', range, providerId],
    queryFn: () => api<Appointment[]>(`/appointments?from=${encodeURIComponent(range!.from)}&to=${encodeURIComponent(range!.to)}${providerId ? `&providerId=${providerId}` : ''}`),
    enabled: !!range,
    refetchInterval: 60_000,
  });
  const onDates = React.useCallback((arg: DatesSetArg) => setRange({ from: arg.start.toISOString(), to: arg.end.toISOString() }), []);
  const events = (q.data ?? []).map((a) => ({
    id: a.id,
    title: a.patient?.name ?? 'Patient',
    start: a.startsAt,
    end: a.endsAt,
    backgroundColor: a.status === 'NO_SHOW' ? '#94a3b8' : a.provider.color,
    borderColor: a.status === 'CHECKED_IN' ? '#16a34a' : a.provider.color,
    extendedProps: { a },
  }));

  return (
    <div>
      <PageHeader
        title={isProvider ? 'My schedule' : 'Clinic calendar'}
        description={`Times in ${CLINIC_TZ.replace('_', ' ')}. Click a visit for check-in, chart and notes.`}
        actions={
          <>
            {!isProvider && (
              <NativeSelect aria-label="Filter by provider" className="w-52" value={providerId} onChange={(e) => setProviderId(e.target.value)}>
                <option value="">All providers</option>
                {providers.data?.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.displayName}
                  </option>
                ))}
              </NativeSelect>
            )}
            {!isProvider && <WalkInDialog />}
            <BookDialog />
          </>
        }
      />
      {!isProvider && (
        <div className="mb-3 flex flex-wrap gap-3 text-xs text-muted-foreground" aria-label="Legend">
          {providers.data?.map((p) => (
            <span key={p.id} className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full" style={{ background: p.color }} aria-hidden /> {p.displayName}
            </span>
          ))}
        </div>
      )}
      <div className="rounded-xl border bg-card p-2 sm:p-3">
        <FullCalendar
          plugins={[timeGridPlugin, dayGridPlugin, interactionPlugin, luxonPlugin]}
          timeZone={CLINIC_TZ}
          initialView={typeof window !== 'undefined' && window.innerWidth < 768 ? 'timeGridDay' : 'timeGridWeek'}
          headerToolbar={{ left: 'prev,next today', center: 'title', right: 'timeGridDay,timeGridWeek,dayGridMonth' }}
          slotMinTime="07:30:00"
          slotMaxTime="19:00:00"
          slotDuration="00:15:00"
          slotLabelInterval="01:00"
          allDaySlot={false}
          nowIndicator
          height="auto"
          weekends
          events={events}
          datesSet={onDates}
          eventClick={(e: EventClickArg) => setSelected(e.event.id)}
          eventContent={(arg: EventContentArg) => {
            const a = arg.event.extendedProps.a as Appointment;
            return (
              <div className="overflow-hidden px-1 leading-tight">
                <p className="truncate font-semibold">{arg.event.title}</p>
                <p className="truncate opacity-90">
                  {a.service.name}
                  {a.mode === 'TELEHEALTH' ? ' · video' : ''}
                  {a.status === 'CHECKED_IN' ? ' · here' : ''}
                  {a.status === 'NO_SHOW' ? ' · no-show' : ''}
                </p>
              </div>
            );
          }}
        />
      </div>
      <AppointmentPanel id={selected} onClose={() => setSelected(null)} />
    </div>
  );
}

function WalkInDialog() {
  const services = useServices();
  const providers = useProviders();
  const qc = useQueryClient();
  const [open, setOpen] = React.useState(false);
  const [patient, setPatient] = React.useState<PatientHit | null>(null);
  const [serviceId, setServiceId] = React.useState('');
  const [providerId, setProviderId] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const service = services.data?.find((s) => s.id === serviceId);
  const submit = async () => {
    setBusy(true);
    try {
      await api('/appointments/walk-in', { method: 'POST', body: { patientId: patient!.id, serviceId, providerId } });
      toast.success('Walk-in checked in');
      void qc.invalidateQueries({ queryKey: ['calendar'] });
      setOpen(false);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <UserPlus /> Walk-in
      </Button>
      <DialogContent title="Walk-in" description="Starts now and checks the patient in. The provider must be free.">
        <div className="grid gap-4">
          <Field label="Patient" htmlFor="wi-patient">
            <PatientPicker value={patient} onChange={setPatient} />
          </Field>
          <Field label="Service" htmlFor="wi-service">
            <NativeSelect id="wi-service" value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
              <option value="">Choose…</option>
              {services.data?.filter((s) => s.mode !== 'TELEHEALTH').map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Provider" htmlFor="wi-provider">
            <NativeSelect id="wi-provider" value={providerId} onChange={(e) => setProviderId(e.target.value)}>
              <option value="">Choose…</option>
              {providers.data?.filter((p) => service?.providerIds.includes(p.id)).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.displayName}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <div className="flex justify-end">
            <Button disabled={!patient || !serviceId || !providerId} loading={busy} onClick={() => void submit()}>
              Check in now
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
