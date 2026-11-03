'use client';

import { useQuery } from '@tanstack/react-query';
import { FileText } from 'lucide-react';
import { DocumentRow, UploadDialog } from '@/components/clinic/documents';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { QueryError } from '@/components/ui/query-error';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/components/auth/auth-provider';
import { api } from '@/lib/api';
import type { Doc } from '@/lib/types';

export default function DocumentsPage() {
  const { user } = useAuth();
  const q = useQuery({ queryKey: ['me', 'documents'], queryFn: () => api<Doc[]>('/me/documents') });
  const mine = (q.data ?? []).filter((d) => d.uploadedById === user?.id);
  const shared = (q.data ?? []).filter((d) => d.uploadedById !== user?.id);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Documents</h1>
          <p className="text-sm text-muted-foreground">Download links expire after 5 minutes, and every download is recorded in your access history.</p>
        </div>
        <UploadDialog endpoint="/me/documents" categories={['LAB', 'ID', 'INSURANCE', 'OTHER']} invalidate={['me', 'documents']} />
      </div>
      {q.isLoading && <Skeleton className="h-40" />}
      {q.isError && <QueryError error={q.error} title="Couldn’t load your documents" onRetry={() => q.refetch()} retrying={q.isRefetching} />}
      {q.isSuccess && (
      <>
      <section className="space-y-2">
        <h2 className="flex items-center gap-2 font-semibold">
          Shared by your care team <Badge variant="secondary">{shared.length}</Badge>
        </h2>
        {shared.length ? (
          <Card>
            <ul className="divide-y">
              {shared.map((d) => (
                <DocumentRow key={d.id} doc={d} />
              ))}
            </ul>
          </Card>
        ) : (
          <EmptyState icon={FileText} title="Nothing shared yet" description="Lab results and letters from the clinic appear here." />
        )}
      </section>
      <section className="space-y-2">
        <h2 className="flex items-center gap-2 font-semibold">
          Uploaded by you <Badge variant="secondary">{mine.length}</Badge>
        </h2>
        {mine.length ? (
          <Card>
            <ul className="divide-y">
              {mine.map((d) => (
                <DocumentRow key={d.id} doc={d} />
              ))}
            </ul>
          </Card>
        ) : (
          <EmptyState icon={FileText} title="No uploads" description="Upload your insurance card, ID or results from another lab." />
        )}
      </section>
      </>
      )}
    </div>
  );
}
