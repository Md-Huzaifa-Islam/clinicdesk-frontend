'use client';

import { useQuery } from '@tanstack/react-query';
import { Inbox, Mail, MessageSquareText } from 'lucide-react';
import Link from 'next/link';
import { Brand } from '@/components/brand';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { api } from '@/lib/api';
import { relative } from '@/lib/utils';

interface OutboxMessage {
  id: string;
  channel: 'EMAIL' | 'SMS';
  to: string;
  kind: string;
  subject: string;
  body: string;
  link: string | null;
  createdAt: string;
}

/** The mock notification provider's mailbox. Bodies are PHI-free templates by design. */
export default function OutboxPage() {
  const q = useQuery({ queryKey: ['outbox'], queryFn: () => api<OutboxMessage[]>('/dev/outbox'), refetchInterval: 5000 });
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <Link href="/">
          <Brand />
        </Link>
        <Badge variant="warning">Dev tool</Badge>
      </div>
      <h1 className="text-2xl font-semibold">Dev outbox</h1>
      <p className="mt-1 text-sm text-muted-foreground">Emails and SMS the mock notification provider would have sent. Every message is a fixed template with no health information.</p>
      <main id="main" className="mt-6 grid gap-3">
        {q.isError && <EmptyState icon={Inbox} title="Outbox unavailable" description="Dev tools are switched off on this server." />}
        {q.data?.length === 0 && <EmptyState icon={Inbox} title="No messages yet" description="Sign up, book a visit or send a message to see notifications here." />}
        {q.data?.map((m) => (
          <Card key={m.id} className="p-4">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              {m.channel === 'EMAIL' ? <Mail className="size-4 text-muted-foreground" aria-hidden /> : <MessageSquareText className="size-4 text-muted-foreground" aria-hidden />}
              <span className="font-medium">{m.to}</span>
              <Badge variant="secondary">{m.kind}</Badge>
              <span className="ml-auto text-xs text-muted-foreground">{relative(m.createdAt)}</span>
            </div>
            <p className="mt-2 font-medium">{m.subject}</p>
            <p className="text-sm text-muted-foreground">{m.body}</p>
            {m.link && (
              <a href={m.link.replace(/^https?:\/\/[^/]+/, '')} className="mt-2 inline-block text-sm font-medium text-primary hover:underline">
                Open link
              </a>
            )}
          </Card>
        ))}
      </main>
    </div>
  );
}
