'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, MessagesSquare } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import * as React from 'react';
import { ThreadList } from '@/components/clinic/thread-list';
import { ThreadView } from '@/components/clinic/thread-view';
import { PageHeader } from '@/components/shell/staff-shell';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { QueryError } from '@/components/ui/query-error';
import { EmptyState } from '@/components/ui/empty-state';
import { api } from '@/lib/api';
import type { ThreadSummary } from '@/lib/types';

function Messages() {
  const params = useSearchParams();
  const router = useRouter();
  const selected = params.get('thread');
  const [filter, setFilter] = React.useState<'all' | 'unread'>('all');
  const q = useQuery({ queryKey: ['threads'], queryFn: () => api<ThreadSummary[]>('/threads', { background: true }), refetchInterval: 30_000 });
  const threads = (q.data ?? []).filter((t) => filter === 'all' || t.unread > 0);
  const current = q.data?.find((t) => t.id === selected);
  return (
    <div>
      <PageHeader
        title="Patient messages"
        description="Start a new conversation from the patient's chart."
        actions={
          <div role="radiogroup" aria-label="Filter" className="inline-flex rounded-lg border bg-card p-0.5 text-sm">
            {(['all', 'unread'] as const).map((f) => (
              <button key={f} type="button" role="radio" aria-checked={filter === f} onClick={() => setFilter(f)} className={`rounded-md px-3 py-1 ${filter === f ? 'bg-primary text-primary-foreground' : ''}`}>
                {f === 'all' ? 'All' : 'Unread'}
              </button>
            ))}
          </div>
        }
      />
      <div className="grid gap-4 md:grid-cols-[340px_1fr]">
        <div className={selected ? 'hidden md:block' : ''}>
          {q.isError && !q.data ? (
            <QueryError error={q.error} title="Couldn’t load conversations" onRetry={() => q.refetch()} retrying={q.isRefetching} />
          ) : threads.length === 0 && !q.isLoading ? <EmptyState icon={MessagesSquare} title="No conversations" description="Nothing here right now." /> : <ThreadList threads={threads} selected={selected} hrefFor={(id) => `/staff/messages?thread=${id}`} loading={q.isLoading} showPatient />}
        </div>
        <Card className={`h-[72dvh] p-4 ${selected ? '' : 'hidden md:block'}`}>
          {selected ? (
            <>
              <div className="mb-2 flex items-center gap-2">
                <Button variant="ghost" size="sm" className="md:hidden" onClick={() => router.push('/staff/messages')}>
                  <ArrowLeft /> Back
                </Button>
                {current && (
                  <Link className="ml-auto text-sm text-primary hover:underline" href={`/staff/patients/${current.patient.id}`}>
                    Open chart
                  </Link>
                )}
              </div>
              <ThreadView id={selected} staff />
            </>
          ) : (
            <p className="flex h-full items-center justify-center text-sm text-muted-foreground">Choose a conversation</p>
          )}
        </Card>
      </div>
    </div>
  );
}

export default function StaffMessagesPage() {
  return (
    <React.Suspense>
      <Messages />
    </React.Suspense>
  );
}
