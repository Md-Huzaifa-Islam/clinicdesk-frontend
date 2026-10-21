'use client';

import { useQuery } from '@tanstack/react-query';
import { DateTime } from 'luxon';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import type { Availability } from '@/lib/types';
import { CLINIC_TZ, cn, fmtTime } from '@/lib/utils';

/** A week of free slots from the availability engine (clinic time zone). */
export function SlotPicker({ serviceId, providerId, value, onPick }: { serviceId: string; providerId: string; value: string | null; onPick: (startsAt: string, providerIds: string[]) => void }) {
  const [weekStart, setWeekStart] = React.useState(() => DateTime.now().setZone(CLINIC_TZ).startOf('day'));
  const from = weekStart.toISODate()!;
  const to = weekStart.plus({ days: 6 }).toISODate()!;
  const q = useQuery({
    queryKey: ['availability', serviceId, providerId, from],
    queryFn: () => api<Availability>(`/availability?serviceId=${serviceId}${providerId !== 'any' ? `&providerId=${providerId}` : ''}&from=${from}&to=${to}`),
  });
  const days = q.data?.days ?? [];
  const firstWithSlots = days.find((d) => d.slots.length)?.date;
  const [day, setDay] = React.useState<string | null>(null);
  const active = day && days.some((d) => d.date === day) ? day : (firstWithSlots ?? from);
  const slots = days.find((d) => d.date === active)?.slots ?? [];
  const today = DateTime.now().setZone(CLINIC_TZ).startOf('day');

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <Button variant="outline" size="icon" aria-label="Previous week" disabled={weekStart <= today} onClick={() => setWeekStart(weekStart.minus({ days: 7 }))}>
          <ChevronLeft />
        </Button>
        <p className="text-sm font-medium">
          {weekStart.toFormat('MMM d')} – {weekStart.plus({ days: 6 }).toFormat('MMM d')}
        </p>
        <Button variant="outline" size="icon" aria-label="Next week" onClick={() => setWeekStart(weekStart.plus({ days: 7 }))}>
          <ChevronRight />
        </Button>
      </div>
      {q.isLoading ? (
        <Skeleton className="h-40" />
      ) : (
        <>
          <div role="tablist" aria-label="Day" className="grid grid-cols-7 gap-1">
            {days.map((d) => {
              const dt = DateTime.fromISO(d.date, { zone: CLINIC_TZ });
              const selected = d.date === active;
              return (
                <button
                  key={d.date}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  disabled={!d.slots.length}
                  onClick={() => setDay(d.date)}
                  className={cn('flex flex-col items-center rounded-lg border px-1 py-2 text-xs disabled:opacity-40', selected ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:bg-accent')}
                >
                  <span>{dt.toFormat('ccc')}</span>
                  <span className="text-base font-semibold">{dt.day}</span>
                  <span className={selected ? 'text-primary-foreground/80' : 'text-muted-foreground'}>{d.slots.length || '–'}</span>
                </button>
              );
            })}
          </div>
          <div role="tabpanel" className="mt-4">
            {slots.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No open times this week. Try the next week.</p>
            ) : (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {slots.map((s) => (
                  <button
                    key={s.startsAt}
                    type="button"
                    aria-pressed={value === s.startsAt}
                    onClick={() => onPick(s.startsAt, s.providerIds)}
                    className={cn('rounded-md border px-2 py-2 text-sm font-medium tabular-nums', value === s.startsAt ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:border-primary hover:bg-accent')}
                  >
                    {fmtTime(s.startsAt)}
                  </button>
                ))}
              </div>
            )}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">Times shown in clinic time ({CLINIC_TZ.replace('_', ' ')}).</p>
        </>
      )}
    </div>
  );
}
