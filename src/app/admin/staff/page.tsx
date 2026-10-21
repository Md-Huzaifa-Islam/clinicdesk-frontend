'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck, ShieldOff, UserPlus } from 'lucide-react';
import * as React from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/auth/auth-provider';
import { PageHeader } from '@/components/shell/staff-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input, NativeSelect } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { api, errorMessage } from '@/lib/api';
import type { StaffMember } from '@/lib/types';
import { fmtDateTime, relative } from '@/lib/utils';

const ROLES = [
  { value: 'FRONT_DESK', label: 'Front desk' },
  { value: 'PROVIDER', label: 'Provider' },
  { value: 'ADMIN', label: 'Clinic admin' },
];

export default function StaffPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['admin', 'staff'], queryFn: () => api<{ staff: StaffMember[]; invites: { id: string; name: string; role: string; email: string; expiresAt: string }[] }>('/admin/staff') });
  const update = useMutation({
    mutationFn: ({ id, body }: { id: string; body: object }) => api(`/admin/staff/${id}`, { method: 'PATCH', body }),
    onSuccess: () => (toast.success('Saved. The member was signed out of every session.'), void qc.invalidateQueries({ queryKey: ['admin', 'staff'] })),
    onError: (err) => toast.error(errorMessage(err)),
  });
  return (
    <div>
      <PageHeader title="Staff" description="Two-step verification is mandatory for every staff account. Role changes, deactivation and MFA resets end the member's sessions immediately." actions={<InviteDialog />} />
      {q.isLoading ? (
        <Skeleton className="h-64" />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-2 font-medium">Name</th>
                <th className="px-4 py-2 font-medium">Role</th>
                <th className="px-4 py-2 font-medium">MFA</th>
                <th className="px-4 py-2 font-medium">Last active</th>
                <th className="px-4 py-2 font-medium">Status</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y">
              {q.data?.staff.map((s) => (
                <tr key={s.id} className={s.active ? '' : 'opacity-60'}>
                  <td className="px-4 py-2.5">
                    <span className="font-medium">{s.name}</span>
                    <span className="block text-xs text-muted-foreground">{s.email}</span>
                  </td>
                  <td className="px-4 py-2.5">
                    <NativeSelect aria-label={`Role for ${s.name}`} className="w-36" value={s.role} disabled={s.id === user?.id} onChange={(e) => update.mutate({ id: s.id, body: { role: e.target.value } })}>
                      {ROLES.map((r) => (
                        <option key={r.value} value={r.value}>
                          {r.label}
                        </option>
                      ))}
                    </NativeSelect>
                  </td>
                  <td className="px-4 py-2.5">
                    {s.mfaEnabled ? (
                      <Badge variant="success">
                        <ShieldCheck className="size-3" aria-hidden /> On
                      </Badge>
                    ) : (
                      <Badge variant="warning">
                        <ShieldOff className="size-3" aria-hidden /> Not enrolled
                      </Badge>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-muted-foreground" title={s.lastActiveAt ? fmtDateTime(s.lastActiveAt) : undefined}>
                    {s.lastActiveAt ? relative(s.lastActiveAt) : 'Never'}
                  </td>
                  <td className="px-4 py-2.5">
                    {s.lockedUntil ? <Badge variant="destructive">Locked</Badge> : <Badge variant={s.active ? 'secondary' : 'outline'}>{s.active ? 'Active' : 'Deactivated'}</Badge>}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    {s.id !== user?.id && (
                      <div className="flex justify-end gap-1">
                        {s.mfaEnabled && (
                          <ConfirmDialog trigger={<Button size="sm" variant="ghost">Reset MFA</Button>} title={`Reset MFA for ${s.name}?`} description="They must enrol a new authenticator at next sign-in." confirmLabel="Reset" onConfirm={() => update.mutateAsync({ id: s.id, body: { resetMfa: true } })} />
                        )}
                        <ConfirmDialog
                          trigger={<Button size="sm" variant="ghost" className={s.active ? 'text-destructive' : ''}>{s.active ? 'Deactivate' : 'Reactivate'}</Button>}
                          title={`${s.active ? 'Deactivate' : 'Reactivate'} ${s.name}?`}
                          description={s.active ? 'They are signed out everywhere and can no longer sign in.' : 'They can sign in again.'}
                          destructive={s.active}
                          confirmLabel={s.active ? 'Deactivate' : 'Reactivate'}
                          onConfirm={() => update.mutateAsync({ id: s.id, body: { active: !s.active } })}
                        />
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!!q.data?.invites.length && (
            <div className="border-t p-4">
              <h2 className="mb-2 text-sm font-semibold">Pending invites</h2>
              <ul className="grid gap-1 text-sm">
                {q.data.invites.map((i) => (
                  <li key={i.id}>
                    {i.name} · {i.email} · {ROLES.find((r) => r.value === i.role)?.label} · expires {relative(i.expiresAt)}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

function InviteDialog() {
  const qc = useQueryClient();
  const [open, setOpen] = React.useState(false);
  const [f, setF] = React.useState({ name: '', email: '', role: 'FRONT_DESK', specialty: '' });
  const invite = useMutation({
    mutationFn: () => api('/admin/staff/invite', { method: 'POST', body: { ...f, specialty: f.role === 'PROVIDER' ? f.specialty || undefined : undefined } }),
    onSuccess: () => (setOpen(false), toast.success(`Invite sent to ${f.email}`), void qc.invalidateQueries({ queryKey: ['admin', 'staff'] })),
    onError: (err) => toast.error(errorMessage(err)),
  });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button onClick={() => setOpen(true)}>
        <UserPlus /> Invite
      </Button>
      <DialogContent title="Invite a staff member" description="They choose a password and set up two-step verification from the email link (valid 72 hours).">
        <form className="grid gap-4" onSubmit={(e) => (e.preventDefault(), invite.mutate())}>
          <Field label="Full name" htmlFor="i-name">
            <Input id="i-name" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </Field>
          <Field label="Work email" htmlFor="i-email">
            <Input id="i-email" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
          </Field>
          <Field label="Role" htmlFor="i-role">
            <NativeSelect id="i-role" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
              {ROLES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </NativeSelect>
          </Field>
          {f.role === 'PROVIDER' && (
            <Field label="Specialty" htmlFor="i-spec">
              <Input id="i-spec" value={f.specialty} onChange={(e) => setF({ ...f, specialty: e.target.value })} placeholder="Family Medicine" />
            </Field>
          )}
          <div className="flex justify-end">
            <Button type="submit" loading={invite.isPending}>
              Send invite
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
