'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileSignature, UserRound, Video } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { useAuth } from '@/components/auth/auth-provider';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { api, errorMessage } from '@/lib/api';
import type { Appointment, Encounter } from '@/lib/types';
import { fmtDateTime, fmtTime } from '@/lib/utils';
import { ModeBadge, StatusBadge } from './status';

/** Details and front-desk/provider actions for one appointment. */
export function AppointmentPanel({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { user } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['appointment', id], queryFn: () => api<Appointment>(`/appointments/${id}`), enabled: !!id });
  const action = useMutation({
    mutationFn: ({ path, body, method = 'POST' }: { path: string; body?: object; method?: 'POST' | 'PATCH' }) => api<Appointment>(`/appointments/${id}${path}`, { method, body }),
    onSuccess: (a) => {
      toast.success(`Status: ${a.status.replace('_', ' ').toLowerCase()}`);
      void qc.invalidateQueries({ queryKey: ['calendar'] });
      void qc.invalidateQueries({ queryKey: ['appointment', id] });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  const startNote = async () => {
    try {
      const e = await api<Encounter>('/encounters', { method: 'POST', body: { appointmentId: id } });
      router.push(`/staff/encounters/${e.id}`);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };
  const a = q.data;
  const active = a && ['BOOKED', 'CHECKED_IN'].includes(a.status);
  const mine = a && user?.providerId === a.provider.id;
  const canDesk = user?.role === 'FRONT_DESK' || user?.role === 'ADMIN';
  return (
    <Dialog open={!!id} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={a ? a.service.name : 'Appointment'} description={a ? `${fmtDateTime(a.startsAt)} – ${fmtTime(a.endsAt)}` : undefined}>
        {!a ? (
          <Skeleton className="h-40" />
        ) : (
          <div className="grid gap-4">
            <div className="flex flex-wrap gap-1.5">
              <StatusBadge status={a.status} />
              <ModeBadge mode={a.mode} />
              {a.walkIn && <span className="text-xs text-muted-foreground">Walk-in</span>}
            </div>
            <dl className="grid grid-cols-[7rem_1fr] gap-y-1.5 text-sm">
              <dt className="text-muted-foreground">Patient</dt>
              <dd className="font-medium">{a.patient?.name}</dd>
              <dt className="text-muted-foreground">Provider</dt>
              <dd>{a.provider.displayName}</dd>
              <dt className="text-muted-foreground">Forms</dt>
              <dd>{a.intake ? `${a.intake.completed} of ${a.intake.required} complete` : '—'}</dd>
              {a.reason && (
                <>
                  <dt className="text-muted-foreground">Reason</dt>
                  <dd>{a.reason}</dd>
                </>
              )}
            </dl>
            <div className="flex flex-wrap gap-2 border-t pt-4">
              <Button asChild variant="outline" size="sm">
                <Link href={`/staff/patients/${a.patientId}`}>
                  <UserRound /> Open chart
                </Link>
              </Button>
              {a.status === 'BOOKED' && (canDesk || mine) && (
                <Button size="sm" onClick={() => action.mutate({ path: '/check-in' })} loading={action.isPending}>
                  Check in
                </Button>
              )}
              {active && (canDesk || mine) && new Date(a.startsAt) < new Date() && (
                <Button size="sm" variant="outline" onClick={() => action.mutate({ path: '/no-show' })}>
                  Mark no-show
                </Button>
              )}
              {active && (canDesk || mine) && (
                <Button size="sm" variant="outline" onClick={() => action.mutate({ path: '/complete' })}>
                  Complete
                </Button>
              )}
              {mine && a.status !== 'CANCELLED' && (
                <Button size="sm" variant="secondary" onClick={() => void startNote()}>
                  <FileSignature /> Visit note
                </Button>
              )}
              {mine && active && a.mode === 'TELEHEALTH' && (
                <Button asChild size="sm" variant={a.joinOpen ? 'default' : 'outline'}>
                  <Link href={`/staff/visit/${a.id}`}>
                    <Video /> {a.joinOpen ? 'Join video' : 'Video room'}
                  </Link>
                </Button>
              )}
              {active && (canDesk || mine) && (
                <ConfirmDialog
                  trigger={
                    <Button size="sm" variant="ghost" className="text-destructive">
                      Cancel
                    </Button>
                  }
                  title="Cancel this appointment?"
                  description="The patient gets a notification, and matching waitlist entries are flagged."
                  confirmLabel="Cancel appointment"
                  onConfirm={() => action.mutateAsync({ path: '', method: 'PATCH', body: { action: 'cancel' } })}
                />
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
