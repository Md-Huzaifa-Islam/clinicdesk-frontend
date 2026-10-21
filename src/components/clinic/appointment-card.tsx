'use client';

import { CalendarClock, ClipboardList, Video } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { Appointment } from '@/lib/types';
import { fmtDateTime, fmtTime } from '@/lib/utils';
import { ModeBadge, StatusBadge } from './status';

/** `staff` hides the patient-portal links (join, forms); staff get their own actions. */
export function AppointmentCard({ a, actions, staff }: { a: Appointment; actions?: React.ReactNode; staff?: boolean }) {
  const upcoming = !staff && ['BOOKED', 'CHECKED_IN'].includes(a.status) && new Date(a.endsAt) > new Date();
  const formsDue = upcoming && a.intake && a.intake.completed < a.intake.required;
  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
          <CalendarClock className="size-5" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{a.service.name}</p>
          <p className="text-sm text-muted-foreground">
            {fmtDateTime(a.startsAt)} – {fmtTime(a.endsAt)} · {a.provider.displayName}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <StatusBadge status={a.status} />
            <ModeBadge mode={a.mode} />
            {a.intake && a.intake.required > 0 && (
              <Badge variant={a.intake.completed >= a.intake.required ? 'success' : 'warning'}>
                <ClipboardList className="size-3" aria-hidden /> Forms {a.intake.completed}/{a.intake.required}
              </Badge>
            )}
          </div>
        </div>
      </div>
      {(upcoming || actions) && (
        <div className="mt-4 flex flex-wrap gap-2">
          {upcoming && a.mode === 'TELEHEALTH' && (
            <Button asChild size="sm" variant={a.joinOpen ? 'default' : 'outline'} disabled={!a.joinOpen}>
              {a.joinOpen ? (
                <Link href={`/portal/visit/${a.id}`}>
                  <Video /> Join visit
                </Link>
              ) : (
                <span aria-disabled="true" title={`Opens at ${a.joinOpensAt ? fmtTime(a.joinOpensAt) : ''}`}>
                  <Video /> Join opens {a.joinOpensAt ? fmtTime(a.joinOpensAt) : ''}
                </span>
              )}
            </Button>
          )}
          {formsDue && (
            <Button asChild size="sm" variant="secondary">
              <Link href={`/portal/intake/${a.id}`}>
                <ClipboardList /> Complete forms
              </Link>
            </Button>
          )}
          {upcoming && !formsDue && a.intake && a.intake.required > 0 && (
            <Button asChild size="sm" variant="ghost">
              <Link href={`/portal/intake/${a.id}`}>Review forms</Link>
            </Button>
          )}
          {actions}
        </div>
      )}
    </Card>
  );
}
