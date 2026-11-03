'use client';

import { useQuery } from '@tanstack/react-query';
import { NotebookText } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { QueryError } from '@/components/ui/query-error';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import type { VisitSummary } from '@/lib/types';
import { fmtDate } from '@/lib/utils';

export default function SummariesPage() {
  const q = useQuery({ queryKey: ['me', 'summaries'], queryFn: () => api<VisitSummary[]>('/me/visit-summaries') });
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Visit summaries</h1>
      {q.isLoading && <Skeleton className="h-32" />}
      {q.isError && <QueryError error={q.error} title="Couldn’t load your visit summaries" onRetry={() => q.refetch()} retrying={q.isRefetching} />}
      {q.data?.length === 0 && <EmptyState icon={NotebookText} title="No summaries yet" description="After a visit, your provider can share a plain-language summary here." />}
      <div className="grid gap-3">
        {q.data?.map((s) => (
          <Link key={s.id} href={`/portal/summaries/${s.id}`}>
            <Card className="flex items-center gap-3 p-4 hover:bg-accent/40">
              <NotebookText className="size-5 text-primary" aria-hidden />
              <div className="flex-1">
                <p className="font-medium">{s.service}</p>
                <p className="text-sm text-muted-foreground">
                  {fmtDate(s.visitDate)} · {s.provider}
                </p>
              </div>
              {!s.readAt && <Badge>New</Badge>}
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
