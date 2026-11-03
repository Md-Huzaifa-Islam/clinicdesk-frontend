'use client';

import { useQuery } from '@tanstack/react-query';
import * as React from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { PageHeader } from '@/components/shell/staff-shell';
import { Card } from '@/components/ui/card';
import { NativeSelect } from '@/components/ui/input';
import { QueryError } from '@/components/ui/query-error';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import type { Analytics } from '@/lib/types';

const BLUE = 'var(--primary)';
const GREEN = 'var(--success)';

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card className="p-4">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </Card>
  );
}

export default function AnalyticsPage() {
  const [days, setDays] = React.useState('30');
  const q = useQuery({ queryKey: ['analytics', days], queryFn: () => api<Analytics>(`/admin/analytics?days=${days}`) });
  const a = q.data;
  const tele = a ? a.modeSplit.telehealth / Math.max(1, a.modeSplit.telehealth + a.modeSplit.inPerson) : 0;
  return (
    <div>
      <PageHeader
        title="Analytics"
        description="Aggregates only: no patient data on this page."
        actions={
          <NativeSelect aria-label="Period" className="w-36" value={days} onChange={(e) => setDays(e.target.value)}>
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
          </NativeSelect>
        }
      />
      {q.isError && !a ? (
        <QueryError error={q.error} title="Couldn’t load analytics" onRetry={() => q.refetch()} retrying={q.isRefetching} />
      ) : !a ? (
        <Skeleton className="h-96" />
      ) : (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Stat label="Visits" value={a.totals.appointments.toLocaleString()} hint={`${a.totals.completed} completed`} />
            <Stat label="No-show rate" value={`${a.noShowRate}%`} hint={`${a.totals.noShows} missed`} />
            <Stat label="Telehealth" value={`${Math.round(tele * 100)}%`} hint={`${a.modeSplit.telehealth} video / ${a.modeSplit.inPerson} in person`} />
            <Stat label="Intake completion" value={`${a.intakeCompletionRate}%`} hint="All forms done before the visit" />
            <Stat label="Avg. message reply" value={a.messageResponse.averageMinutes === null ? '—' : a.messageResponse.averageMinutes >= 90 ? `${(a.messageResponse.averageMinutes / 60).toFixed(1)} h` : `${a.messageResponse.averageMinutes} min`} hint={`${a.messageResponse.replies} replies`} />
          </div>
          <Card className="p-4">
            <h2 className="mb-3 font-semibold">Appointments per day</h2>
            <div className="h-72">
              <ResponsiveContainer>
                <BarChart data={a.appointmentsPerDay}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="date" tickFormatter={(d: string) => d.slice(5)} fontSize={11} stroke="var(--muted-foreground)" />
                  <YAxis allowDecimals={false} fontSize={11} stroke="var(--muted-foreground)" />
                  <Tooltip contentStyle={{ background: 'var(--popover)', border: '1px solid var(--border)', borderRadius: 8 }} />
                  <Legend />
                  <Bar dataKey="inPerson" name="In person" stackId="a" fill={BLUE} />
                  <Bar dataKey="telehealth" name="Telehealth" stackId="a" fill={GREEN} radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card className="p-4">
            <h2 className="mb-3 font-semibold">Provider utilization</h2>
            <p className="mb-3 text-xs text-muted-foreground">Booked visit minutes ÷ working minutes in the period.</p>
            <ul className="grid gap-3">
              {a.utilization.map((u) => (
                <li key={u.providerId}>
                  <div className="flex justify-between text-sm">
                    <span>{u.name}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {u.utilization}% · {Math.round(u.bookedMinutes / 60)} of {Math.round(u.availableMinutes / 60)} h
                    </span>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-muted" role="progressbar" aria-valuenow={u.utilization} aria-valuemin={0} aria-valuemax={100} aria-label={`${u.name} utilization`}>
                    <div className="h-2 rounded-full bg-primary" style={{ width: `${Math.min(100, u.utilization)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}
    </div>
  );
}
