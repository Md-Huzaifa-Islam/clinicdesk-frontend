'use client';

import { useQueryClient } from '@tanstack/react-query';
import { CalendarPlus } from 'lucide-react';
import * as React from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/auth/auth-provider';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { NativeSelect } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { api, errorMessage } from '@/lib/api';
import { useProviders, useServices } from '@/lib/queries';
import type { PatientHit, VisitMode } from '@/lib/types';
import { fmtDateTime } from '@/lib/utils';
import { PatientPicker } from './patient-picker';
import { SlotPicker } from './slot-picker';

/** Staff booking (phone call, follow-up). Providers can only book on their own schedule. */
export function BookDialog({ patient: fixed, trigger }: { patient?: PatientHit | null; trigger?: React.ReactNode }) {
  const { user } = useAuth();
  const services = useServices();
  const providers = useProviders();
  const qc = useQueryClient();
  const [open, setOpen] = React.useState(false);
  const [patient, setPatient] = React.useState<PatientHit | null>(fixed ?? null);
  const [serviceId, setServiceId] = React.useState('');
  const [providerId, setProviderId] = React.useState(user?.role === 'PROVIDER' ? (user.providerId ?? '') : 'any');
  const [mode, setMode] = React.useState<VisitMode>('IN_PERSON');
  const service = services.data?.find((s) => s.id === serviceId);
  const offered = (providers.data ?? []).filter((p) => service?.providerIds.includes(p.id));

  const book = async (startsAt: string) => {
    try {
      const a = await api<{ startsAt: string; provider: { displayName: string } }>('/appointments', { method: 'POST', body: { serviceId, providerId, startsAt, mode: service?.mode === 'TELEHEALTH' ? 'TELEHEALTH' : mode, patientId: patient!.id } });
      toast.success(`Booked ${fmtDateTime(a.startsAt)} with ${a.provider.displayName}`);
      void qc.invalidateQueries({ queryKey: ['calendar'] });
      void qc.invalidateQueries({ queryKey: ['patient'] });
      setOpen(false);
    } catch (err) {
      toast.error(errorMessage(err));
      void qc.invalidateQueries({ queryKey: ['availability'] });
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <span onClick={() => setOpen(true)}>
        {trigger ?? (
          <Button>
            <CalendarPlus /> Book
          </Button>
        )}
      </span>
      <DialogContent title="Book an appointment" className="max-w-2xl">
        <div className="grid gap-4">
          {!fixed && (
            <Field label="Patient" htmlFor="book-patient">
              <PatientPicker value={patient} onChange={setPatient} />
            </Field>
          )}
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Service" htmlFor="book-service">
              <NativeSelect id="book-service" value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
                <option value="">Choose…</option>
                {services.data?.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Provider" htmlFor="book-provider">
              <NativeSelect id="book-provider" value={providerId} disabled={user?.role === 'PROVIDER'} onChange={(e) => setProviderId(e.target.value)}>
                <option value="any">First available</option>
                {offered.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.displayName}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Visit type" htmlFor="book-mode">
              <NativeSelect id="book-mode" value={service?.mode === 'TELEHEALTH' ? 'TELEHEALTH' : service?.mode === 'IN_PERSON' ? 'IN_PERSON' : mode} disabled={service?.mode !== 'BOTH'} onChange={(e) => setMode(e.target.value as VisitMode)}>
                <option value="IN_PERSON">In person</option>
                <option value="TELEHEALTH">Video</option>
              </NativeSelect>
            </Field>
          </div>
          {patient && service ? <SlotPicker serviceId={service.id} providerId={providerId} value={null} onPick={(s) => void book(s)} /> : <p className="text-sm text-muted-foreground">Pick a patient and a service to see open times.</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
