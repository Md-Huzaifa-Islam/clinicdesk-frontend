'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Download, Eye, Trash2 } from 'lucide-react';
import * as React from 'react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Textarea } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { QueryError } from '@/components/ui/query-error';
import { Skeleton } from '@/components/ui/skeleton';
import { api, errorMessage } from '@/lib/api';
import type { AccessEvent } from '@/lib/types';
import { fmtDateTime } from '@/lib/utils';

const RESOURCE_LABEL: Record<string, string> = {
  Patient: 'Your profile',
  Appointment: 'Appointments',
  IntakeSubmission: 'Intake forms',
  Encounter: 'Visit notes',
  VisitSummary: 'Visit summaries',
  Document: 'Documents',
  Thread: 'Messages',
  MessageItem: 'Messages',
  RecallTask: 'Follow-up reminders',
  WaitlistEntry: 'Waitlist',
  VideoVisit: 'Video visit',
  CareAssignment: 'Care team',
  AuditLog: 'Access history',
  DeletionRequest: 'Account deletion',
};
const ACTION_LABEL: Record<string, string> = { READ: 'Viewed', CREATE: 'Added', UPDATE: 'Updated', DELETE: 'Deleted', EXPORT: 'Exported', BREAK_GLASS: 'Emergency access' };
const ROLE_LABEL: Record<string, string> = { FRONT_DESK: 'Front desk', PROVIDER: 'Provider', ADMIN: 'Clinic admin', PATIENT: 'Patient' };

export default function PrivacyPage() {
  const history = useQuery({ queryKey: ['me', 'access-history'], queryFn: () => api<AccessEvent[]>('/me/access-history') });
  const [filter, setFilter] = React.useState<'all' | 'emergency'>('all');
  const rows = (history.data ?? []).filter((e) => filter === 'all' || e.breakGlass);
  const exportRecord = useMutation({
    mutationFn: () => api<{ url: string; files: number; sizeBytes: number }>('/me/export', { method: 'POST' }),
    onSuccess: (r) => {
      window.location.href = r.url;
      toast.success(`Your record is downloading (${r.files} files). The link expires in 5 minutes.`);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Privacy</h1>
        <p className="text-sm text-muted-foreground">See who opened your record, download a copy of it, or ask us to close your account.</p>
      </div>

      <Card className="p-5">
        <div className="flex flex-wrap items-center gap-3">
          <Eye className="size-5 text-primary" aria-hidden />
          <h2 className="flex-1 font-semibold">Who accessed my record</h2>
          <div role="radiogroup" aria-label="Filter" className="inline-flex rounded-lg border p-0.5 text-sm">
            {(['all', 'emergency'] as const).map((f) => (
              <button key={f} type="button" role="radio" aria-checked={filter === f} onClick={() => setFilter(f)} className={`rounded-md px-3 py-1 ${filter === f ? 'bg-primary text-primary-foreground' : ''}`}>
                {f === 'all' ? 'All' : 'Emergency access'}
              </button>
            ))}
          </div>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">Every time a member of staff views or changes your information it is logged in a tamper-evident audit trail. Your own activity is not shown.</p>
        <div className="mt-4">
          {history.isLoading ? (
            <Skeleton className="h-40" />
          ) : history.isError ? (
            <QueryError error={history.error} onRetry={() => history.refetch()} retrying={history.isRefetching} />
          ) : rows.length === 0 ? (
            <EmptyState icon={Eye} title="No access recorded" description="Nobody else has opened your record yet." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm" data-testid="access-history">
                <thead className="text-left text-xs text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-4 font-medium">When</th>
                    <th className="py-2 pr-4 font-medium">Who</th>
                    <th className="py-2 pr-4 font-medium">What</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {rows.map((e) => (
                    <tr key={e.id} className={e.breakGlass ? 'bg-warning/10' : ''}>
                      <td className="whitespace-nowrap py-2 pr-4 text-muted-foreground">{fmtDateTime(e.at)}</td>
                      <td className="py-2 pr-4">
                        <span className="font-medium">{e.actorName}</span>
                        {e.actorRole && <span className="text-muted-foreground"> · {ROLE_LABEL[e.actorRole]}</span>}
                      </td>
                      <td className="py-2 pr-4">
                        {ACTION_LABEL[e.action] ?? e.action} {RESOURCE_LABEL[e.resource] ?? e.resource}
                        {e.breakGlass && (
                          <Badge variant="warning" className="ml-2" title={e.reason ?? undefined}>
                            <AlertTriangle className="size-3" aria-hidden /> Emergency access
                          </Badge>
                        )}
                        {e.breakGlass && e.reason && <p className="mt-0.5 text-xs text-muted-foreground">Reason given: {e.reason}</p>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Card>

      <Card className="flex flex-wrap items-center gap-4 p-5">
        <Download className="size-5 text-primary" aria-hidden />
        <div className="flex-1">
          <h2 className="font-semibold">Download my record</h2>
          <p className="text-sm text-muted-foreground">A ZIP with your profile, visits, forms, messages, documents and visit summaries (PDF).</p>
        </div>
        <Button loading={exportRecord.isPending} onClick={() => exportRecord.mutate()}>
          Download
        </Button>
      </Card>

      <DeletionCard />
    </div>
  );
}

function DeletionCard() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['me', 'deletion'], queryFn: () => api<{ id: string; status: string; createdAt: string; decisionNote: string | null }[]>('/me/deletion-request') });
  const [reason, setReason] = React.useState('');
  const request = useMutation({
    mutationFn: () => api('/me/deletion-request', { method: 'POST', body: { reason: reason || undefined } }),
    onSuccess: () => (toast.success('Request sent to the clinic'), void qc.invalidateQueries({ queryKey: ['me', 'deletion'] })),
    onError: (err) => toast.error(errorMessage(err)),
  });
  const pending = q.data?.find((r) => r.status === 'PENDING');
  const last = q.data?.[0];
  return (
    <Card className="p-5">
      <div className="flex items-center gap-3">
        <Trash2 className="size-5 text-destructive" aria-hidden />
        <h2 className="font-semibold">Close my account</h2>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        The clinic reviews every request. Your portal account is closed when approved; medical records are kept for the period the law requires.
      </p>
      {pending ? (
        <p className="mt-3 text-sm">
          <Badge variant="warning">Pending</Badge> Requested {fmtDateTime(pending.createdAt)}. We&apos;ll email you when it&apos;s reviewed.
        </p>
      ) : (
        <form className="mt-4 grid gap-3" onSubmit={(e) => (e.preventDefault(), request.mutate())}>
          {last && last.status === 'REJECTED' && <p className="text-sm text-muted-foreground">Your last request was declined{last.decisionNote ? `: ${last.decisionNote}` : '.'}</p>}
          <Field label="Reason (optional)" htmlFor="del-reason">
            <Textarea id="del-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={1000} />
          </Field>
          <div>
            <Button type="submit" variant="destructive" loading={request.isPending}>
              Request account deletion
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}
