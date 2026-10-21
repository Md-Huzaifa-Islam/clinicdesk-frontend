'use client';

import { useInfiniteQuery, useMutation } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Download, Link2, ShieldCheck, XCircle } from 'lucide-react';
import * as React from 'react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shell/staff-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, NativeSelect } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { api, errorMessage, tokens } from '@/lib/api';
import { AUDIT_ACTIONS } from '@/lib/shared';
import type { AuditRow, ChainReport } from '@/lib/types';
import { fmtDateTime } from '@/lib/utils';

interface Filters {
  patientId: string;
  actor: string;
  action: string;
  outcome: string;
  resource: string;
  from: string;
  to: string;
}
const EMPTY: Filters = { patientId: '', actor: '', action: '', outcome: '', resource: '', from: '', to: '' };
const RESOURCES = ['Patient', 'Appointment', 'IntakeSubmission', 'Encounter', 'VisitSummary', 'Document', 'Thread', 'MessageItem', 'RecallTask', 'WaitlistEntry', 'VideoVisit', 'Session', 'AuditLog', 'DeletionRequest', 'User'];

function query(f: Filters) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) if (v) p.set(k, k === 'from' || k === 'to' ? new Date(v).toISOString() : v);
  return p;
}

export default function AuditPage() {
  const [draft, setDraft] = React.useState<Filters>(EMPTY);
  const [filters, setFilters] = React.useState<Filters>(EMPTY);
  const q = useInfiniteQuery({
    queryKey: ['audit', filters],
    initialPageParam: '',
    queryFn: ({ pageParam }) => {
      const p = query(filters);
      p.set('limit', '50');
      if (pageParam) p.set('cursor', pageParam);
      return api<{ items: AuditRow[]; nextCursor: string | null }>(`/audit?${p}`);
    },
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const verify = useMutation({ mutationFn: () => api<ChainReport>('/audit/verify-chain'), onError: (err) => toast.error(errorMessage(err)) });
  const rows = q.data?.pages.flatMap((p) => p.items) ?? [];

  const exportCsv = async () => {
    const res = await fetch(`/api/v1/audit/export.csv?${query(filters)}`, { headers: { authorization: `Bearer ${tokens.get()}` } });
    if (!res.ok) return toast.error('Export failed');
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement('a');
    a.href = url;
    a.download = `clinicdesk-audit-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };
  const set = (k: keyof Filters) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setDraft({ ...draft, [k]: e.target.value });

  return (
    <div>
      <PageHeader
        title="Audit log"
        description="Every read and write of patient data, append-only and hash-chained. Reading this log is itself audited."
        actions={
          <>
            <Button variant="outline" onClick={() => void exportCsv()}>
              <Download /> Export CSV
            </Button>
            <Button onClick={() => verify.mutate()} loading={verify.isPending}>
              <ShieldCheck /> Verify chain
            </Button>
          </>
        }
      />
      {verify.data && (
        <Card role="status" className={`mb-4 flex flex-wrap items-start gap-3 p-4 ${verify.data.ok ? 'border-success/50' : 'border-destructive/60'}`}>
          {verify.data.ok ? <CheckCircle2 className="size-5 text-success" aria-hidden /> : <XCircle className="size-5 text-destructive" aria-hidden />}
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-semibold">{verify.data.ok ? `Chain intact: ${verify.data.checked.toLocaleString()} events verified` : `Tampering detected at event #${verify.data.firstBrokenId}`}</p>
            {!verify.data.ok && <p>{verify.data.problem}</p>}
            <p className="mt-1 break-all font-mono text-xs text-muted-foreground">
              <Link2 className="mr-1 inline size-3" aria-hidden />
              Head #{verify.data.headId}: {verify.data.headHash}
            </p>
            <p className="text-xs text-muted-foreground">Keep a copy of the head hash outside the database to detect truncation of the newest rows.</p>
          </div>
        </Card>
      )}
      <Card className="mb-4 p-4">
        <form
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-7 [&_input]:min-w-0"
          onSubmit={(e) => {
            e.preventDefault();
            setFilters(draft);
          }}
        >
          <Field label="Patient ID" htmlFor="f-patient">
            <Input id="f-patient" value={draft.patientId} onChange={set('patientId')} placeholder="uuid" />
          </Field>
          <Field label="Actor ID" htmlFor="f-actor">
            <Input id="f-actor" value={draft.actor} onChange={set('actor')} placeholder="uuid" />
          </Field>
          <Field label="Action" htmlFor="f-action">
            <NativeSelect id="f-action" value={draft.action} onChange={set('action')}>
              <option value="">Any</option>
              {AUDIT_ACTIONS.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Resource" htmlFor="f-resource">
            <NativeSelect id="f-resource" value={draft.resource} onChange={set('resource')}>
              <option value="">Any</option>
              {RESOURCES.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Outcome" htmlFor="f-outcome">
            <NativeSelect id="f-outcome" value={draft.outcome} onChange={set('outcome')}>
              <option value="">Any</option>
              <option value="ALLOWED">Allowed</option>
              <option value="DENIED">Denied</option>
            </NativeSelect>
          </Field>
          <Field label="From" htmlFor="f-from">
            <Input id="f-from" type="datetime-local" value={draft.from} onChange={set('from')} />
          </Field>
          <Field label="To" htmlFor="f-to">
            <Input id="f-to" type="datetime-local" value={draft.to} onChange={set('to')} />
          </Field>
          <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-4 2xl:col-span-7">
            <Button type="submit">Apply</Button>
            <Button type="button" variant="ghost" onClick={() => (setDraft(EMPTY), setFilters(EMPTY))}>
              Reset
            </Button>
            <Button type="button" variant="ghost" onClick={() => (setDraft({ ...EMPTY, action: 'BREAK_GLASS' }), setFilters({ ...EMPTY, action: 'BREAK_GLASS' }))}>
              Break-glass only
            </Button>
            <Button type="button" variant="ghost" onClick={() => (setDraft({ ...EMPTY, outcome: 'DENIED' }), setFilters({ ...EMPTY, outcome: 'DENIED' }))}>
              Denied only
            </Button>
          </div>
        </form>
      </Card>
      {q.isLoading ? (
        <Skeleton className="h-96" />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm" data-testid="audit-table">
            <thead className="border-b text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">#</th>
                <th className="px-3 py-2 font-medium">When</th>
                <th className="px-3 py-2 font-medium">Actor</th>
                <th className="px-3 py-2 font-medium">Action</th>
                <th className="px-3 py-2 font-medium">Patient</th>
                <th className="px-3 py-2 font-medium">Fields</th>
                <th className="px-3 py-2 font-medium">Hash</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((r) => (
                <tr key={r.id} className={r.action === 'BREAK_GLASS' || r.reason ? 'bg-warning/10' : r.outcome === 'DENIED' ? 'bg-destructive/5' : ''}>
                  <td className="px-3 py-2 font-mono text-xs text-muted-foreground">{r.id}</td>
                  <td className="whitespace-nowrap px-3 py-2">{fmtDateTime(r.at)}</td>
                  <td className="px-3 py-2">
                    <span className="font-medium">{r.actorName ?? 'Anonymous'}</span>
                    {r.actorRole && <span className="block text-xs text-muted-foreground">{r.actorRole}</span>}
                  </td>
                  <td className="px-3 py-2">
                    <span className="flex flex-wrap items-center gap-1">
                      <Badge variant={r.outcome === 'DENIED' ? 'destructive' : r.action === 'BREAK_GLASS' ? 'warning' : 'secondary'}>{r.action}</Badge>
                      <span>{r.resource}</span>
                      {r.outcome === 'DENIED' && <Badge variant="destructive">denied</Badge>}
                    </span>
                    {r.reason && (
                      <span className="mt-0.5 flex items-start gap-1 text-xs text-muted-foreground">
                        <AlertTriangle className="mt-0.5 size-3 shrink-0" aria-hidden /> {r.reason}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {r.patientId ? (
                      <button type="button" className="font-mono text-xs text-primary hover:underline" onClick={() => (setDraft({ ...EMPTY, patientId: r.patientId! }), setFilters({ ...EMPTY, patientId: r.patientId! }))}>
                        {r.patientId.slice(0, 8)}…
                      </button>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="max-w-48 truncate px-3 py-2 text-xs text-muted-foreground" title={r.fields.join(', ')}>
                    {r.fields.join(', ') || '—'}
                  </td>
                  <td className="px-3 py-2 font-mono text-xs text-muted-foreground" title={`prev ${r.prevHash}`}>
                    {r.hash.slice(0, 10)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">No events match these filters.</p>}
          {q.hasNextPage && (
            <div className="border-t p-3 text-center">
              <Button variant="outline" onClick={() => void q.fetchNextPage()} loading={q.isFetchingNextPage}>
                Load older events
              </Button>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
