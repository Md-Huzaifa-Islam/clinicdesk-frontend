'use client';

import {
  BarChart3,
  CalendarDays,
  ClipboardList,
  FileCog,
  ListChecks,
  LogOut,
  Menu,
  MessageSquare,
  ScrollText,
  Settings,
  ShieldCheck,
  Stethoscope,
  UserX,
  Users,
  UsersRound,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import * as React from 'react';
import { useAuth } from '@/components/auth/auth-provider';
import { Brand } from '@/components/brand';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import type { Role } from '@/lib/shared';
import { cn } from '@/lib/utils';
import { ThemeToggle } from './theme-toggle';

interface NavItem {
  href: string;
  label: string;
  icon: typeof Users;
  roles: Role[];
}

const WORKSPACE: NavItem[] = [
  { href: '/staff/calendar', label: 'Calendar', icon: CalendarDays, roles: ['FRONT_DESK', 'PROVIDER', 'ADMIN'] },
  { href: '/staff/patients', label: 'Patients', icon: UsersRound, roles: ['FRONT_DESK', 'PROVIDER', 'ADMIN'] },
  { href: '/staff/messages', label: 'Messages', icon: MessageSquare, roles: ['FRONT_DESK', 'PROVIDER'] },
  { href: '/staff/recalls', label: 'Recalls', icon: ListChecks, roles: ['FRONT_DESK', 'PROVIDER', 'ADMIN'] },
  { href: '/staff/waitlist', label: 'Waitlist', icon: ClipboardList, roles: ['FRONT_DESK', 'PROVIDER', 'ADMIN'] },
];
const ADMIN: NavItem[] = [
  { href: '/admin/staff', label: 'Staff', icon: Users, roles: ['ADMIN'] },
  { href: '/admin/services', label: 'Services & hours', icon: Stethoscope, roles: ['ADMIN'] },
  { href: '/admin/forms', label: 'Intake forms', icon: FileCog, roles: ['ADMIN'] },
  { href: '/admin/audit', label: 'Audit log', icon: ScrollText, roles: ['ADMIN'] },
  { href: '/admin/analytics', label: 'Analytics', icon: BarChart3, roles: ['ADMIN'] },
  { href: '/admin/requests', label: 'Deletion requests', icon: UserX, roles: ['ADMIN'] },
  { href: '/admin/settings', label: 'Policies', icon: Settings, roles: ['ADMIN'] },
];

const ROLE_LABEL: Record<Role, string> = { PATIENT: 'Patient', FRONT_DESK: 'Front desk', PROVIDER: 'Provider', ADMIN: 'Clinic admin' };

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const role = user?.role ?? 'PATIENT';
  const section = (title: string, items: NavItem[]) => {
    const visible = items.filter((i) => i.roles.includes(role));
    if (!visible.length) return null;
    return (
      <div>
        <p className="px-3 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{title}</p>
        {visible.map((i) => {
          const active = pathname.startsWith(i.href);
          return (
            <Link
              key={i.href}
              href={i.href}
              onClick={onNavigate}
              aria-current={active ? 'page' : undefined}
              className={cn('flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground', active && 'bg-accent text-accent-foreground')}
            >
              <i.icon className="size-4" aria-hidden />
              {i.label}
            </Link>
          );
        })}
      </div>
    );
  };
  return (
    <nav aria-label="Workspace" className="px-2">
      {section('Workspace', WORKSPACE)}
      {section('Administration', ADMIN)}
    </nav>
  );
}

export function StaffShell({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const [open, setOpen] = React.useState(false);
  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r bg-sidebar lg:flex">
        <div className="flex h-14 items-center px-4">
          <Brand />
        </div>
        <div className="flex-1 overflow-y-auto pb-4">
          <NavLinks />
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-card/90 px-4 backdrop-blur">
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open navigation" onClick={() => setOpen(true)}>
            <Menu />
          </Button>
          <div className="lg:hidden">
            <Brand compact />
          </div>
          <div className="ml-auto flex items-center gap-2 text-sm">
            <span className="hidden font-medium sm:inline">{user?.name}</span>
            {user && <Badge variant="secondary">{ROLE_LABEL[user.role]}</Badge>}
            {user?.mfaEnabled && (
              <Badge variant="success" title="Two-factor authentication is on">
                <ShieldCheck className="size-3" aria-hidden /> MFA
              </Badge>
            )}
            <ThemeToggle />
            <Button variant="ghost" size="icon" aria-label="Sign out" onClick={() => void logout()}>
              <LogOut />
            </Button>
          </div>
        </header>
        <main id="main" className="min-w-0 flex-1 p-4 sm:p-6">
          {children}
        </main>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent side="left" title="Navigation">
          <div className="flex h-14 items-center px-4">
            <Brand />
          </div>
          <NavLinks onNavigate={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
