'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ListChecks } from 'lucide-react';
import Link from 'next/link';
import * as React from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/components/auth/auth-provider';
import { PageHeader } from '@/components/shell/staff-shell';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { QueryError } from '@/components/ui/query-error';
import { Skeleton } from '@/components/ui/skeleton';
import { api, errorMessage } from '@/lib/api';
import { can } from '@/lib/shared';
import type { Recall } from '@/lib/types';
import { fmtDate } from '@/lib/utils';

export default function RecallsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [status, setStatus] = React.useState<'open' | 'done'>('open');
  const q = useQuery({ queryKey: ['recalls', status], queryFn: () => api<Recall[]>(`/recalls?status=${status}`) });
  const toggle = useMutation({
    mutationFn: (r: Recall) => api(`/recalls/${r.id}`, { method: 'PATCH', body: { done: !r.done } }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['recalls'] }),
    onError: (err) => toast.error(errorMessage(err)),
  });
  const editable = !!user && can(user.role, 'recalls.write');
  const overdue = (q.data ?? []).filter((r) => r.overdue).length;
  return (
    <div>
      <PageHeader
        title="Recalls"
        description={`Follow-ups ordered by providers. The front desk calls patients to book; patients also get a "time to book" reminder when due.${overdue ? ` ${overdue} overdue.` : ''}`}
        actions={
          <div role="radiogroup" aria-label="Status" className="inline-flex rounded-lg border bg-card p-0.5 text-sm">
            {(['open', 'done'] as const).map((s) => (
              <button key={s} type="button" role="radio" aria-checked={status === s} onClick={() => setStatus(s)} className={`rounded-md px-3 py-1 ${status === s ? 'bg-primary text-primary-foreground' : ''}`}>
                {s === 'open' ? 'Open' : 'Done'}
              </button>
            ))}
          </div>
        }
      />
      {q.isLoading ? (
        <Skeleton className="h-64" />
      ) : q.isError ? (
        <QueryError error={q.error} onRetry={() => q.refetch()} retrying={q.isRefetching} />
      ) : !q.data?.length ? (
        <EmptyState icon={ListChecks} title="Nothing here" description="Follow-ups ordered from visit notes show up in this list." />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-2 font-medium">Due</th>
                <th className="px-4 py-2 font-medium">Patient</th>
                <th className="px-4 py-2 font-medium">Note</th>
                <th className="px-4 py-2 font-medium">Provider</th>
                <th className="px-4 py-2 font-medium">Done</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {q.data.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap px-4 py-2.5">
                    {fmtDate(`${r.dueDate}T12:00:00Z`)}
                    {r.overdue && (
                      <Badge variant="destructive" className="ml-2">
                        Overdue
                      </Badge>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    <Link className="font-medium text-primary hover:underline" href={`/staff/patients/${r.patient.id}`}>
                      {r.patient.name}
                    </Link>
                  </td>
                  <td className="px-4 py-2.5">{r.note}</td>
                  <td className="px-4 py-2.5 text-muted-foreground">{r.provider.displayName}</td>
                  <td className="px-4 py-2.5">
                    <input type="checkbox" aria-label={`Mark recall for ${r.patient.name} ${r.done ? 'open' : 'done'}`} checked={r.done} disabled={!editable || toggle.isPending} onChange={() => toggle.mutate(r)} className="size-4 accent-[var(--primary)]" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
