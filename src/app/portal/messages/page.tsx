'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, MessageSquarePlus, MessagesSquare } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import * as React from 'react';
import { toast } from 'sonner';
import { ThreadList } from '@/components/clinic/thread-list';
import { ThreadView } from '@/components/clinic/thread-view';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { QueryError } from '@/components/ui/query-error';
import { EmptyState } from '@/components/ui/empty-state';
import { Input, Textarea } from '@/components/ui/input';
import { Field } from '@/components/ui/label';
import { api, errorMessage } from '@/lib/api';
import type { Thread, ThreadSummary } from '@/lib/types';

function Messages() {
  const params = useSearchParams();
  const router = useRouter();
  const selected = params.get('thread');
  const q = useQuery({ queryKey: ['threads'], queryFn: () => api<ThreadSummary[]>('/threads', { background: true }), refetchInterval: 30_000 });
  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Messages</h1>
          <p className="text-sm text-muted-foreground">For non-urgent questions. In an emergency call 911.</p>
        </div>
        <NewThread onCreated={(id) => router.push(`/portal/messages?thread=${id}`)} />
      </div>
      <div className="grid gap-4 md:grid-cols-[320px_1fr]">
        <div className={selected ? 'hidden md:block' : ''}>
          {q.isError && !q.data ? <QueryError error={q.error} title="Couldn’t load your messages" onRetry={() => q.refetch()} retrying={q.isRefetching} /> : q.data?.length === 0 ? <EmptyState icon={MessagesSquare} title="No messages" description="Start a conversation with your care team." /> : <ThreadList threads={q.data ?? []} selected={selected} hrefFor={(id) => `/portal/messages?thread=${id}`} loading={q.isLoading} />}
        </div>
        <Card className={`h-[70dvh] p-4 ${selected ? '' : 'hidden md:block'}`}>
          {selected ? (
            <>
              <Button variant="ghost" size="sm" className="mb-2 md:hidden" onClick={() => router.push('/portal/messages')}>
                <ArrowLeft /> All messages
              </Button>
              <ThreadView id={selected} />
            </>
          ) : (
            <p className="flex h-full items-center justify-center text-sm text-muted-foreground">Choose a conversation</p>
          )}
        </Card>
      </div>
    </div>
  );
}

function NewThread({ onCreated }: { onCreated: (id: string) => void }) {
  const [open, setOpen] = React.useState(false);
  const [subject, setSubject] = React.useState('');
  const [body, setBody] = React.useState('');
  const qc = useQueryClient();
  const create = useMutation({
    mutationFn: () => api<Thread>('/threads', { method: 'POST', body: { subject, body } }),
    onSuccess: (t) => {
      setOpen(false);
      setSubject('');
      setBody('');
      void qc.invalidateQueries({ queryKey: ['threads'] });
      onCreated(t.id);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button onClick={() => setOpen(true)}>
        <MessageSquarePlus /> New message
      </Button>
      <DialogContent title="Message your care team" description="We usually reply within one business day.">
        <form className="grid gap-4" onSubmit={(e) => (e.preventDefault(), create.mutate())}>
          <Field label="Subject" htmlFor="subject">
            <Input id="subject" value={subject} maxLength={150} required onChange={(e) => setSubject(e.target.value)} />
          </Field>
          <Field label="Message" htmlFor="body">
            <Textarea id="body" rows={5} value={body} required onChange={(e) => setBody(e.target.value)} />
          </Field>
          <div className="flex justify-end">
            <Button type="submit" loading={create.isPending} disabled={!subject.trim() || !body.trim()}>
              Send
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function MessagesPage() {
  return (
    <React.Suspense>
      <Messages />
    </React.Suspense>
  );
}
