'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { Search, UserPlus, UsersRound } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import * as React from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/auth/auth-provider';
import { useDebounced } from '@/components/clinic/patient-picker';
import { PageHeader } from '@/components/shell/staff-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { QueryError } from '@/components/ui/query-error';
import { Skeleton } from '@/components/ui/skeleton';
import { api, errorMessage } from '@/lib/api';
import { can } from '@/lib/shared';
import type { Demographics, PatientHit } from '@/lib/types';
import { age, fmtDate, fmtDateTime } from '@/lib/utils';

export default function PatientsPage() {
  const { user } = useAuth();
  const [q, setQ] = React.useState('');
  const term = useDebounced(q.trim());
  const res = useQuery({ queryKey: ['patients', 'list', term], queryFn: () => api<PatientHit[]>(`/patients?q=${encodeURIComponent(term)}&limit=50`) });
  return (
    <div>
      <PageHeader
        title="Patients"
        description={user?.role === 'PROVIDER' ? 'Patients you have a care relationship with. Others need emergency access.' : 'Search by name, date of birth, phone or email. Encrypted fields match exactly through a blind index.'}
        actions={user && can(user.role, 'patients.register') ? <RegisterDialog /> : undefined}
      />
      <div className="relative mb-4 max-w-lg">
        <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" aria-hidden />
        <Input aria-label="Search patients" placeholder="e.g. Rivera, 06/14/1988, (555) 014-2288, name@example.com" className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {res.isLoading ? (
        <Skeleton className="h-64" />
      ) : res.isError ? (
        <QueryError error={res.error} onRetry={() => res.refetch()} retrying={res.isRefetching} />
      ) : res.data?.length === 0 ? (
        <EmptyState icon={UsersRound} title="No patients found" description="Try a last name, a full date of birth or a full phone number." />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-2 font-medium">Name</th>
                <th className="px-4 py-2 font-medium">Date of birth</th>
                <th className="px-4 py-2 font-medium">Phone</th>
                <th className="px-4 py-2 font-medium">Next visit</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {res.data?.map((p) => (
                <tr key={p.id} className="hover:bg-accent/40">
                  <td className="px-4 py-2.5">
                    <Link className="font-medium text-primary hover:underline" href={`/staff/patients/${p.id}`}>
                      {p.lastName}, {p.firstName}
                    </Link>
                    {!p.hasPortalAccount && (
                      <Badge variant="outline" className="ml-2">
                        No portal
                      </Badge>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-muted-foreground">
                    {fmtDate(`${p.dob}T12:00:00Z`)} ({age(p.dob)})
                  </td>
                  <td className="px-4 py-2.5 text-muted-foreground">{p.phoneLast4 ? `•••-${p.phoneLast4}` : '—'}</td>
                  <td className="px-4 py-2.5 text-muted-foreground">{p.nextAppointment ? fmtDateTime(p.nextAppointment.startsAt) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}

function RegisterDialog() {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [f, setF] = React.useState({ firstName: '', lastName: '', dob: '', phone: '' });
  const create = useMutation({
    mutationFn: () => api<Demographics>('/patients', { method: 'POST', body: { ...f, phone: f.phone || undefined } }),
    onSuccess: (p) => router.push(`/staff/patients/${p.id}`),
    onError: (err) => toast.error(errorMessage(err)),
  });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button onClick={() => setOpen(true)}>
        <UserPlus /> Register patient
      </Button>
      <DialogContent title="Register a patient" description="For phone bookings and walk-ins. The patient can create a portal account later.">
        <form className="grid gap-4" onSubmit={(e) => (e.preventDefault(), create.mutate())}>
          <div className="grid grid-cols-2 gap-3">
            <Field label="First name" htmlFor="r-first">
              <Input id="r-first" required value={f.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} />
            </Field>
            <Field label="Last name" htmlFor="r-last">
              <Input id="r-last" required value={f.lastName} onChange={(e) => setF({ ...f, lastName: e.target.value })} />
            </Field>
          </div>
          <Field label="Date of birth" htmlFor="r-dob">
            <Input id="r-dob" type="date" required value={f.dob} onChange={(e) => setF({ ...f, dob: e.target.value })} />
          </Field>
          <Field label="Phone (optional)" htmlFor="r-phone">
            <Input id="r-phone" type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
          </Field>
          <div className="flex justify-end">
            <Button type="submit" loading={create.isPending}>
              Register
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
