'use client';

import { CalendarPlus, CalendarDays, FileText, Home, LogOut, MessageSquare, Shield, User } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/components/auth/auth-provider';
import { Brand } from '@/components/brand';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ThemeToggle } from './theme-toggle';

const NAV = [
  { href: '/portal', label: 'Home', icon: Home, exact: true },
  { href: '/portal/book', label: 'Book', icon: CalendarPlus },
  { href: '/portal/appointments', label: 'Visits', icon: CalendarDays },
  { href: '/portal/messages', label: 'Messages', icon: MessageSquare },
  { href: '/portal/documents', label: 'Documents', icon: FileText },
];

/** Mobile-first: bottom tab bar on phones, top navigation on larger screens. */
export function PortalShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const active = (href: string, exact?: boolean) => (exact ? pathname === href : pathname.startsWith(href));

  return (
    <div className="min-h-dvh pb-20 sm:pb-0">
      <header className="sticky top-0 z-30 border-b bg-card/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-4 px-4">
          <Link href="/portal" aria-label="Patient portal home">
            <Brand />
          </Link>
          <nav aria-label="Portal" className="ml-4 hidden gap-1 sm:flex">
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                aria-current={active(n.href, n.exact) ? 'page' : undefined}
                className={cn('rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground', active(n.href, n.exact) && 'bg-accent text-accent-foreground')}
              >
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <Button asChild variant="ghost" size="icon" aria-label="Privacy and access history">
              <Link href="/portal/privacy">
                <Shield />
              </Link>
            </Button>
            <Button asChild variant="ghost" size="icon" aria-label="My profile">
              <Link href="/portal/profile">
                <User />
              </Link>
            </Button>
            <ThemeToggle />
            <Button variant="ghost" size="icon" aria-label={`Sign out ${user?.name ?? ''}`} onClick={() => void logout()}>
              <LogOut />
            </Button>
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-5xl px-4 py-6">
        {children}
      </main>
      <nav aria-label="Portal" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t bg-card sm:hidden">
        {NAV.map((n) => (
          <Link
            key={n.href}
            href={n.href}
            aria-current={active(n.href, n.exact) ? 'page' : undefined}
            className={cn('flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium text-muted-foreground', active(n.href, n.exact) && 'text-primary')}
          >
            <n.icon className="size-5" aria-hidden />
            {n.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
