'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { UserX } from 'lucide-react';
import * as React from 'react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shell/staff-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { QueryError } from '@/components/ui/query-error';
import { Skeleton } from '@/components/ui/skeleton';
import { api, errorMessage } from '@/lib/api';
import type { DeletionRequest } from '@/lib/types';
import { fmtDateTime } from '@/lib/utils';

export default function RequestsPage() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['admin', 'deletions'], queryFn: () => api<DeletionRequest[]>('/admin/deletion-requests') });
  const [notes, setNotes] = React.useState<Record<string, string>>({});
  const decide = useMutation({
    mutationFn: ({ id, approve }: { id: string; approve: boolean }) => api(`/admin/deletion-requests/${id}/decision`, { method: 'POST', body: { approve, note: notes[id] || undefined } }),
    onSuccess: (_d, v) => (toast.success(v.approve ? 'Account closed and sessions ended' : 'Request declined'), void qc.invalidateQueries({ queryKey: ['admin', 'deletions'] })),
    onError: (err) => toast.error(errorMessage(err)),
  });
  return (
    <div>
      <PageHeader title="Account deletion requests" description="Approval closes the portal account (soft delete), ends every session and cancels future visits. Medical records are retained." />
      {q.isLoading ? (
        <Skeleton className="h-40" />
      ) : q.isError ? (
        <QueryError error={q.error} onRetry={() => q.refetch()} retrying={q.isRefetching} />
      ) : !q.data?.length ? (
        <EmptyState icon={UserX} title="No requests" description="Patients can ask to close their account from the Privacy page." />
      ) : (
        <div className="grid gap-3">
          {q.data.map((r) => (
            <Card key={r.id} className="p-4">
              <div className="flex flex-wrap items-center gap-2">
                <p className="flex-1 font-medium">{r.patient.name}</p>
                <Badge variant={r.status === 'PENDING' ? 'warning' : r.status === 'APPROVED' ? 'destructive' : 'secondary'}>{r.status.toLowerCase()}</Badge>
              </div>
              <p className="text-sm text-muted-foreground">Requested {fmtDateTime(r.createdAt)}</p>
              {r.reason && <p className="mt-1 text-sm">“{r.reason}”</p>}
              {r.status === 'PENDING' ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  <Input aria-label="Decision note" placeholder="Note (e.g. verified by phone)" className="max-w-sm" value={notes[r.id] ?? ''} onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })} />
                  <Button variant="destructive" onClick={() => decide.mutate({ id: r.id, approve: true })}>
                    Approve
                  </Button>
                  <Button variant="outline" onClick={() => decide.mutate({ id: r.id, approve: false })}>
                    Decline
                  </Button>
                </div>
              ) : (
                <p className="mt-1 text-xs text-muted-foreground">
                  Decided {r.decidedAt ? fmtDateTime(r.decidedAt) : ''}
                  {r.decisionNote ? ` · ${r.decisionNote}` : ''}
                </p>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
