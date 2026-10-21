import Link from 'next/link';
import { Skeleton } from '@/components/ui/skeleton';
import type { ThreadSummary } from '@/lib/types';
import { cn, relative } from '@/lib/utils';

export function ThreadList({ threads, selected, hrefFor, loading, showPatient }: { threads: ThreadSummary[]; selected: string | null; hrefFor: (id: string) => string; loading?: boolean; showPatient?: boolean }) {
  if (loading) return <Skeleton className="h-64" />;
  return (
    <ul className="divide-y overflow-hidden rounded-xl border bg-card" aria-label="Conversations">
      {threads.map((t) => (
        <li key={t.id}>
          <Link href={hrefFor(t.id)} aria-current={selected === t.id ? 'true' : undefined} className={cn('block px-4 py-3 hover:bg-accent/50', selected === t.id && 'bg-accent')}>
            <div className="flex items-center gap-2">
              <p className={cn('flex-1 truncate text-sm', t.unread ? 'font-semibold' : 'font-medium')}>{showPatient ? t.patient.name : t.subject}</p>
              {t.unread > 0 && (
                <span className="rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground" aria-label={`${t.unread} unread`}>
                  {t.unread}
                </span>
              )}
            </div>
            {showPatient && <p className="truncate text-xs font-medium text-muted-foreground">{t.subject}</p>}
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {t.lastMessage ? `${t.lastMessage.senderName}: ${t.lastMessage.preview}` : ''} · {relative(t.lastMessageAt)}
            </p>
          </Link>
        </li>
      ))}
    </ul>
  );
}
