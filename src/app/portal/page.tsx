'use client';

import { useQuery } from '@tanstack/react-query';
import { CalendarPlus, ClipboardList, FileText, MessageSquare, NotebookText } from 'lucide-react';
import Link from 'next/link';
import { useAuth } from '@/components/auth/auth-provider';
import { AppointmentCard } from '@/components/clinic/appointment-card';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { QueryError } from '@/components/ui/query-error';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import type { Appointment, ThreadSummary, VisitSummary } from '@/lib/types';
import { fmtDate } from '@/lib/utils';

export default function PortalHome() {
  const { user } = useAuth();
  const appts = useQuery({ queryKey: ['me', 'appointments'], queryFn: () => api<Appointment[]>('/me/appointments') });
  const threads = useQuery({ queryKey: ['threads'], queryFn: () => api<ThreadSummary[]>('/threads') });
  const summaries = useQuery({ queryKey: ['me', 'summaries'], queryFn: () => api<VisitSummary[]>('/me/visit-summaries') });

  const upcoming = (appts.data ?? []).filter((a) => ['BOOKED', 'CHECKED_IN'].includes(a.status) && new Date(a.endsAt) > new Date()).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const next = upcoming[0];
  const formsDue = upcoming.filter((a) => a.intake && a.intake.completed < a.intake.required);
  const unread = (threads.data ?? []).reduce((n, t) => n + t.unread, 0);
  const newSummaries = (summaries.data ?? []).filter((s) => !s.readAt);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Hello, {user?.name.split(' ')[0]}</h1>
        <p className="text-sm text-muted-foreground">Here&apos;s what&apos;s coming up at Riverside Family Health.</p>
      </div>

      <section aria-labelledby="next-visit">
        <div className="mb-2 flex items-center justify-between">
          <h2 id="next-visit" className="font-semibold">
            Next visit
          </h2>
          <Button asChild size="sm" variant="ghost">
            <Link href="/portal/appointments">All visits</Link>
          </Button>
        </div>
        {appts.isLoading ? (
          <Skeleton className="h-32" />
        ) : appts.isError ? (
          <QueryError error={appts.error} title="Couldn’t load your visits" onRetry={() => appts.refetch()} retrying={appts.isRefetching} />
        ) : next ? (
          <AppointmentCard a={next} />
        ) : (
          <EmptyState
            icon={CalendarPlus}
            title="No upcoming visits"
            description="Book a visit with your care team in a few taps."
            action={
              <Button asChild>
                <Link href="/portal/book">Book a visit</Link>
              </Button>
            }
          />
        )}
      </section>

      <section aria-labelledby="todo" className="grid gap-3 sm:grid-cols-3">
        <h2 id="todo" className="sr-only">
          To do
        </h2>
        <TodoCard href={formsDue[0] ? `/portal/intake/${formsDue[0].id}` : '/portal/appointments'} icon={ClipboardList} title="Forms to complete" failed={appts.isError} count={formsDue.length} hint={formsDue.length ? `Before ${fmtDate(formsDue[0]!.startsAt)}` : 'All done'} />
        <TodoCard href="/portal/messages" icon={MessageSquare} title="Unread messages" failed={threads.isError} count={unread} hint={unread ? 'From your care team' : 'You are all caught up'} />
        <TodoCard href={newSummaries[0] ? `/portal/summaries/${newSummaries[0].id}` : '/portal/summaries'} icon={NotebookText} title="New visit summaries" failed={summaries.isError} count={newSummaries.length} hint={newSummaries.length ? `From ${newSummaries[0]!.provider}` : 'Nothing new'} />
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        <QuickLink href="/portal/book" icon={CalendarPlus} title="Book a visit" text="In person or by video" />
        <QuickLink href="/portal/documents" icon={FileText} title="Documents" text="Lab results, insurance card, ID" />
      </section>
    </div>
  );
}

function TodoCard({ href, icon: Icon, title, count, hint, failed }: { href: string; icon: typeof ClipboardList; title: string; count: number; hint: string; failed?: boolean }) {
  return (
    <Link href={href} className="rounded-xl focus-visible:outline-2">
      <Card className={`h-full p-4 transition-colors hover:bg-accent/50 ${count && !failed ? 'border-primary/40' : ''}`}>
        <div className="flex items-center justify-between">
          <Icon className="size-5 text-primary" aria-hidden />
          <span className={`text-2xl font-semibold tabular-nums ${count && !failed ? 'text-foreground' : 'text-muted-foreground'}`}>{failed ? '—' : count}</span>
        </div>
        <p className="mt-2 text-sm font-medium">{title}</p>
        <p className={`text-xs ${failed ? 'text-destructive' : 'text-muted-foreground'}`}>{failed ? 'Couldn’t load. Open to retry.' : hint}</p>
      </Card>
    </Link>
  );
}

function QuickLink({ href, icon: Icon, title, text }: { href: string; icon: typeof ClipboardList; title: string; text: string }) {
  return (
    <Link href={href}>
      <Card className="flex items-center gap-3 p-4 hover:bg-accent/50">
        <Icon className="size-5 text-primary" aria-hidden />
        <div>
          <p className="text-sm font-medium">{title}</p>
          <p className="text-xs text-muted-foreground">{text}</p>
        </div>
      </Card>
    </Link>
  );
}
