'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, Pencil, Plus } from 'lucide-react';
import * as React from 'react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shell/staff-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { api, ApiError, errorMessage } from '@/lib/api';
import { useProviders } from '@/lib/queries';
import type { Service } from '@/lib/types';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default function ServicesPage() {
  const q = useQuery({ queryKey: ['admin', 'services'], queryFn: () => api<Service[]>('/admin/services') });
  const providers = useProviders();
  return (
    <div className="space-y-8">
      <div>
        <PageHeader title="Services" description="What patients can book, how long it takes, and the buffer after each visit (enforced by the database)." actions={<ServiceDialog />} />
        {q.isLoading ? (
          <Skeleton className="h-48" />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {q.data?.map((s) => (
              <Card key={s.id} className={`p-4 ${s.active ? '' : 'opacity-60'}`}>
                <div className="flex items-start gap-2">
                  <div className="flex-1">
                    <p className="font-semibold">{s.name}</p>
                    <p className="text-sm text-muted-foreground">{s.description}</p>
                  </div>
                  <ServiceDialog service={s} />
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
                  <Badge variant="secondary">
                    {s.durationMin} min + {s.bufferMin} buffer
                  </Badge>
                  <Badge variant="outline">{s.mode === 'BOTH' ? 'In person or video' : s.mode === 'TELEHEALTH' ? 'Video only' : 'In person'}</Badge>
                  {!s.active && <Badge variant="warning">Inactive</Badge>}
                </div>
                <p className="mt-2 text-xs text-muted-foreground">{s.providerIds.map((id) => providers.data?.find((p) => p.id === id)?.displayName).filter(Boolean).join(', ')}</p>
              </Card>
            ))}
          </div>
        )}
      </div>
      <HoursEditor />
    </div>
  );
}

function ServiceDialog({ service }: { service?: Service }) {
  const qc = useQueryClient();
  const providers = useProviders();
  const [open, setOpen] = React.useState(false);
  const init = () => ({ name: service?.name ?? '', description: service?.description ?? '', durationMin: service?.durationMin ?? 30, bufferMin: service?.bufferMin ?? 5, mode: service?.mode ?? 'BOTH', active: service?.active ?? true, providerIds: service?.providerIds ?? [] });
  const [f, setF] = React.useState(init);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const save = useMutation({
    mutationFn: () => api(service ? `/admin/services/${service.id}` : '/admin/services', { method: service ? 'PUT' : 'POST', body: f }),
    onSuccess: () => (setOpen(false), toast.success('Service saved'), void qc.invalidateQueries({ queryKey: ['admin', 'services'] }), void qc.invalidateQueries({ queryKey: ['services'] })),
    onError: (err) => (err instanceof ApiError && setErrors(err.fieldErrors), toast.error(errorMessage(err))),
  });
  return (
    <Dialog open={open} onOpenChange={(o) => (setOpen(o), o && (setF(init()), setErrors({})))}>
      {service ? (
        <Button size="icon" variant="ghost" aria-label={`Edit ${service.name}`} onClick={() => setOpen(true)}>
          <Pencil />
        </Button>
      ) : (
        <Button onClick={() => setOpen(true)}>
          <Plus /> New service
        </Button>
      )}
      <DialogContent title={service ? 'Edit service' : 'New service'}>
        <form className="grid gap-4" onSubmit={(e) => (e.preventDefault(), save.mutate())}>
          <Field label="Name" htmlFor="s-name" error={errors.name}>
            <Input id="s-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </Field>
          <Field label="Description" htmlFor="s-desc">
            <Textarea id="s-desc" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
          </Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Minutes" htmlFor="s-dur" error={errors.durationMin}>
              <Input id="s-dur" type="number" step={5} value={f.durationMin} onChange={(e) => setF({ ...f, durationMin: Number(e.target.value) })} />
            </Field>
            <Field label="Buffer" htmlFor="s-buf" error={errors.bufferMin}>
              <Input id="s-buf" type="number" value={f.bufferMin} onChange={(e) => setF({ ...f, bufferMin: Number(e.target.value) })} />
            </Field>
            <Field label="Mode" htmlFor="s-mode">
              <NativeSelect id="s-mode" value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value as Service['mode'] })}>
                <option value="BOTH">Both</option>
                <option value="IN_PERSON">In person</option>
                <option value="TELEHEALTH">Video</option>
              </NativeSelect>
            </Field>
          </div>
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Providers</legend>
            {errors.providerIds && <p className="text-xs text-destructive">{errors.providerIds}</p>}
            <div className="grid gap-1.5">
              {providers.data?.map((p) => (
                <label key={p.id} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={f.providerIds.includes(p.id)} onChange={(e) => setF({ ...f, providerIds: e.target.checked ? [...f.providerIds, p.id] : f.providerIds.filter((x) => x !== p.id) })} />
                  {p.displayName}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Bookable
          </label>
          <div className="flex justify-end">
            <Button type="submit" loading={save.isPending}>
              Save
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface Day {
  enabled: boolean;
  start: string;
  end: string;
  breakStart: string;
  breakEnd: string;
}

function HoursEditor() {
  const providers = useProviders();
  const [providerId, setProviderId] = React.useState('');
  const pid = providerId || providers.data?.[0]?.id || '';
  const q = useQuery({ queryKey: ['admin', 'hours', pid], queryFn: () => api<{ weekday: number; start: string; end: string; breakStart: string | null; breakEnd: string | null }[]>(`/admin/providers/${pid}/hours`), enabled: !!pid });
  const [days, setDays] = React.useState<Day[] | null>(null);
  React.useEffect(() => {
    if (q.data) setDays(DAYS.map((_, i) => { const h = q.data.find((x) => x.weekday === i + 1); return { enabled: !!h, start: h?.start ?? '09:00', end: h?.end ?? '17:00', breakStart: h?.breakStart ?? '', breakEnd: h?.breakEnd ?? '' }; }));
  }, [q.data]);
  const save = useMutation({
    mutationFn: () => api(`/admin/providers/${pid}/hours`, { method: 'PUT', body: { days: days!.map((d, i) => ({ ...d, weekday: i + 1 })).filter((d) => d.enabled).map(({ enabled: _e, ...d }) => ({ ...d, breakStart: d.breakStart || null, breakEnd: d.breakEnd || null })) } }),
    onSuccess: () => toast.success('Working hours saved'),
    onError: (err) => toast.error(err instanceof ApiError ? JSON.stringify(err.fieldErrors) || err.message : errorMessage(err)),
  });
  const set = (i: number, patch: Partial<Day>) => setDays(days!.map((d, j) => (j === i ? { ...d, ...patch } : d)));
  return (
    <div>
      <PageHeader title="Working hours" description="Wall-clock times in the clinic time zone (daylight saving handled by the availability engine)." actions={<NativeSelect aria-label="Provider" className="w-56" value={pid} onChange={(e) => setProviderId(e.target.value)}>{providers.data?.map((p) => <option key={p.id} value={p.id}>{p.displayName}</option>)}</NativeSelect>} />
      {!days ? (
        <Skeleton className="h-64" />
      ) : (
        <Card className="overflow-x-auto p-4">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr>
                <th className="py-1 font-medium">Day</th>
                <th className="py-1 font-medium">Open</th>
                <th className="py-1 font-medium">Close</th>
                <th className="py-1 font-medium">Break from</th>
                <th className="py-1 font-medium">Break to</th>
              </tr>
            </thead>
            <tbody>
              {days.map((d, i) => (
                <tr key={DAYS[i]}>
                  <td className="py-1.5 pr-3">
                    <label className="flex items-center gap-2">
                      <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={d.enabled} onChange={(e) => set(i, { enabled: e.target.checked })} /> {DAYS[i]}
                    </label>
                  </td>
                  {(['start', 'end', 'breakStart', 'breakEnd'] as const).map((k) => (
                    <td key={k} className="py-1.5 pr-3">
                      <Input aria-label={`${DAYS[i]} ${k}`} type="time" step={900} disabled={!d.enabled} value={d[k]} onChange={(e) => set(i, { [k]: e.target.value })} className="w-32" />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-3 flex items-center justify-between">
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <Clock className="size-3" aria-hidden /> Existing bookings are kept; new slots follow these hours.
            </p>
            <Button loading={save.isPending} onClick={() => save.mutate()}>
              Save hours
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
