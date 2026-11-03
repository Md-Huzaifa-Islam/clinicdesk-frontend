'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { QueryError } from '@/components/ui/query-error';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import type { VisitSummary } from '@/lib/types';
import { fmtDate, fmtDateTime } from '@/lib/utils';

export default function SummaryPage() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['me', 'summary', id], queryFn: () => api<VisitSummary>(`/me/visit-summaries/${id}`) });
  React.useEffect(() => {
    if (q.data) void qc.invalidateQueries({ queryKey: ['me', 'summaries'] });
  }, [q.data, qc]);
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Button asChild variant="ghost" size="sm">
        <Link href="/portal/summaries">
          <ArrowLeft /> All summaries
        </Link>
      </Button>
      {q.isLoading && <Skeleton className="h-48" />}
      {q.isError && <QueryError error={q.error} title="Couldn’t load this summary" onRetry={() => q.refetch()} retrying={q.isRefetching} />}
      {q.data && (
        <Card className="p-6">
          <p className="text-sm text-muted-foreground">Visit summary</p>
          <h1 className="text-xl font-semibold">{q.data.service}</h1>
          <p className="text-sm text-muted-foreground">
            {fmtDate(q.data.visitDate)} · {q.data.provider}
          </p>
          <div className="mt-5 whitespace-pre-wrap leading-relaxed" data-testid="summary-content">
            {q.data.content}
          </div>
          {q.data.sharedAt && <p className="mt-6 text-xs text-muted-foreground">Shared {fmtDateTime(q.data.sharedAt)}</p>}
        </Card>
      )}
    </div>
  );
}
