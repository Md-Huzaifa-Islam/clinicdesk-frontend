'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarPlus, CalendarX2 } from 'lucide-react';
import Link from 'next/link';
import * as React from 'react';
import { toast } from 'sonner';
import { AppointmentCard } from '@/components/clinic/appointment-card';
import { SlotPicker } from '@/components/clinic/slot-picker';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { QueryError } from '@/components/ui/query-error';
import { Skeleton } from '@/components/ui/skeleton';
import { api, errorMessage } from '@/lib/api';
import { usePolicies } from '@/lib/queries';
import type { Appointment } from '@/lib/types';
import { fmtDateTime } from '@/lib/utils';

export default function AppointmentsPage() {
  const qc = useQueryClient();
  const policies = usePolicies();
  const q = useQuery({ queryKey: ['me', 'appointments'], queryFn: () => api<Appointment[]>('/me/appointments') });
  const [moving, setMoving] = React.useState<Appointment | null>(null);
  const refresh = () => void qc.invalidateQueries({ queryKey: ['me', 'appointments'] });
  const cancel = useMutation({
    mutationFn: (id: string) => api(`/appointments/${id}`, { method: 'PATCH', body: { action: 'cancel' } }),
    onSuccess: () => (toast.success('Appointment cancelled'), refresh()),
    onError: (err) => toast.error(errorMessage(err)),
  });
  const now = Date.now();
  const all = q.data ?? [];
  const upcoming = all.filter((a) => ['BOOKED', 'CHECKED_IN'].includes(a.status) && new Date(a.endsAt).getTime() > now).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const past = all.filter((a) => !upcoming.includes(a));
  const window = policies.data?.cancellationWindowHours ?? 24;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">My visits</h1>
          <p className="text-sm text-muted-foreground">You can change or cancel online up to {window} hours before a visit. After that, please call the clinic.</p>
        </div>
        <Button asChild>
          <Link href="/portal/book">
            <CalendarPlus /> Book
          </Link>
        </Button>
      </div>
      {q.isLoading && <Skeleton className="h-40" />}
      {q.isError && <QueryError error={q.error} title="Couldn’t load your appointments" onRetry={() => q.refetch()} retrying={q.isRefetching} />}
      <section aria-labelledby="upcoming" className="space-y-3">
        <h2 id="upcoming" className="font-semibold">
          Upcoming
        </h2>
        {q.isSuccess && upcoming.length === 0 && <EmptyState icon={CalendarX2} title="Nothing booked" description="When you book a visit it shows up here." />}
        {upcoming.map((a) => (
          <AppointmentCard
            key={a.id}
            a={a}
            actions={
              a.canChange ? (
                <>
                  <Button size="sm" variant="outline" onClick={() => setMoving(a)}>
                    Reschedule
                  </Button>
                  <ConfirmDialog
                    trigger={
                      <Button size="sm" variant="ghost" className="text-destructive">
                        Cancel
                      </Button>
                    }
                    title="Cancel this visit?"
                    description={`${a.service.name} on ${fmtDateTime(a.startsAt)} with ${a.provider.displayName}.`}
                    confirmLabel="Cancel visit"
                    onConfirm={() => cancel.mutateAsync(a.id)}
                  />
                </>
              ) : a.status === 'BOOKED' ? (
                <span className="self-center text-xs text-muted-foreground">Inside the {window}-hour window: call to change</span>
              ) : null
            }
          />
        ))}
      </section>
      {past.length > 0 && (
        <section aria-labelledby="past" className="space-y-3">
          <h2 id="past" className="font-semibold">
            Past and cancelled
          </h2>
          {past.map((a) => (
            <AppointmentCard key={a.id} a={a} />
          ))}
        </section>
      )}
      <Dialog open={!!moving} onOpenChange={(o) => !o && setMoving(null)}>
        {moving && (
          <DialogContent title="Pick a new time" description={`${moving.service.name} with ${moving.provider.displayName}`} className="max-w-xl">
            <SlotPicker
              serviceId={moving.service.id}
              providerId={moving.provider.id}
              value={null}
              onPick={async (startsAt) => {
                try {
                  await api(`/appointments/${moving.id}`, { method: 'PATCH', body: { action: 'reschedule', startsAt } });
                  toast.success(`Moved to ${fmtDateTime(startsAt)}`);
                  setMoving(null);
                  refresh();
                } catch (err) {
                  toast.error(errorMessage(err));
                }
              }}
            />
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
