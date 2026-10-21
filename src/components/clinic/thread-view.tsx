'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCheck, Paperclip, Send } from 'lucide-react';
import * as React from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { api, errorMessage } from '@/lib/api';
import type { Thread } from '@/lib/types';
import { cn, fmtDateTime } from '@/lib/utils';
import { openDocument } from './documents';

/** One conversation. Opening it stamps read receipts on the other side's messages. */
export function ThreadView({ id, staff }: { id: string; staff?: boolean }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['thread', id], queryFn: () => api<Thread>(`/threads/${id}`) });
  const [body, setBody] = React.useState('');
  const endRef = React.useRef<HTMLDivElement>(null);
  const send = useMutation({
    mutationFn: () => api(`/threads/${id}/messages`, { method: 'POST', body: { body } }),
    onSuccess: () => {
      setBody('');
      void qc.invalidateQueries({ queryKey: ['thread', id] });
      void qc.invalidateQueries({ queryKey: ['threads'] });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  React.useEffect(() => {
    if (q.data) void qc.invalidateQueries({ queryKey: ['threads'] });
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [q.data, qc]);

  if (q.isLoading) return <Skeleton className="h-64 w-full" />;
  if (!q.data) return <p className="text-sm text-destructive">{errorMessage(q.error)}</p>;
  const t = q.data;
  return (
    <div className="flex h-full flex-col">
      <div className="border-b pb-3">
        <h2 className="font-semibold">{t.subject}</h2>
        {staff && <p className="text-sm text-muted-foreground">Patient: {t.patient.name}</p>}
      </div>
      <ol className="flex-1 space-y-3 overflow-y-auto py-4" aria-label="Messages">
        {t.messages.map((m) => (
          <li key={m.id} className={cn('flex', m.mine ? 'justify-end' : 'justify-start')}>
            <div className={cn('max-w-[85%] rounded-2xl px-4 py-2.5 text-sm', m.mine ? 'bg-primary text-primary-foreground' : 'bg-muted')}>
              <p className={cn('mb-0.5 text-xs font-medium', m.mine ? 'text-primary-foreground/80' : 'text-muted-foreground')}>{m.mine ? 'You' : m.senderName}</p>
              <p className="whitespace-pre-wrap">{m.body}</p>
              {m.attachment && (
                <button type="button" onClick={() => void openDocument(m.attachment!.id)} className="mt-2 inline-flex items-center gap-1 text-xs underline">
                  <Paperclip className="size-3" aria-hidden /> {m.attachment.fileName}
                </button>
              )}
              <p className={cn('mt-1 flex items-center gap-1 text-[11px]', m.mine ? 'text-primary-foreground/70' : 'text-muted-foreground')}>
                {fmtDateTime(m.createdAt)}
                {m.mine && m.readAt && (
                  <span className="inline-flex items-center gap-0.5" title={`Read ${fmtDateTime(m.readAt)}`}>
                    <CheckCheck className="size-3" aria-hidden /> Read
                  </span>
                )}
              </p>
            </div>
          </li>
        ))}
        <div ref={endRef} />
      </ol>
      <form
        className="flex items-end gap-2 border-t pt-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (body.trim()) send.mutate();
        }}
      >
        <label htmlFor="reply" className="sr-only">
          Reply
        </label>
        <Textarea id="reply" rows={2} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write a reply…" className="min-h-0 flex-1" />
        <Button type="submit" loading={send.isPending} disabled={!body.trim()} aria-label="Send">
          <Send />
        </Button>
      </form>
    </div>
  );
}
