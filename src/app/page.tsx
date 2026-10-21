'use client';

import { useQuery } from '@tanstack/react-query';
import { CalendarCheck, ClipboardCheck, Eye, Lock, MessageSquare, Video } from 'lucide-react';
import Link from 'next/link';
import { useAuth } from '@/components/auth/auth-provider';
import { Brand } from '@/components/brand';
import { ThemeToggle } from '@/components/shell/theme-toggle';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { api, homeFor } from '@/lib/api';
import type { Provider, Service } from '@/lib/types';

const FEATURES = [
  { icon: CalendarCheck, title: 'Book online', text: 'Pick a service, a provider or the first available time. Reschedule up to 24 hours before.' },
  { icon: ClipboardCheck, title: 'Forms before you arrive', text: 'Medical history and consent, signed on your phone. No clipboard in the waiting room.' },
  { icon: Video, title: 'Video visits', text: 'Join from the portal 10 minutes before your appointment.' },
  { icon: MessageSquare, title: 'Message your care team', text: 'Secure messages. Notifications never include your health details.' },
  { icon: Eye, title: 'See who opened your record', text: 'Every access to your chart is logged, and you can review it any time.' },
  { icon: Lock, title: 'Protected by design', text: 'Encrypted records, two-step verification for staff, automatic sign-out.' },
];

export default function Home() {
  const { status, user } = useAuth();
  const services = useQuery({ queryKey: ['services'], queryFn: () => api<Service[]>('/services') });
  const providers = useQuery({ queryKey: ['providers'], queryFn: () => api<Provider[]>('/providers') });
  const signedIn = status === 'authenticated' && user;

  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
        <Brand />
        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />
          {signedIn ? (
            <Button asChild>
              <Link href={homeFor(user.role)}>Open ClinicDesk</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost">
                <Link href="/login">Sign in</Link>
              </Button>
              <Button asChild className="hidden sm:inline-flex">
                <Link href="/signup">Create account</Link>
              </Button>
            </>
          )}
        </div>
      </header>
      <main id="main">
        <section className="bg-gradient-to-b from-accent/70 to-background">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
            <p className="text-sm font-semibold uppercase tracking-wider text-accent-foreground">Riverside Family Health</p>
            <h1 className="mt-3 max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">Care that fits around your life.</h1>
            <p className="mt-4 max-w-xl text-lg text-muted-foreground">Book visits, complete forms, join video appointments and message your care team, all in one secure patient portal.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href={signedIn && user.role === 'PATIENT' ? '/portal/book' : '/login?next=/portal/book'}>Book a visit</Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/signup">New patient? Register</Link>
              </Button>
            </div>
          </div>
        </section>
        <section className="mx-auto grid max-w-6xl gap-4 px-4 py-12 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <Card key={f.title} className="p-5">
              <f.icon className="size-6 text-primary" aria-hidden />
              <h2 className="mt-3 font-semibold">{f.title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{f.text}</p>
            </Card>
          ))}
        </section>
        <section className="mx-auto max-w-6xl px-4 pb-16">
          <h2 className="text-xl font-semibold">Our providers</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(providers.data ?? []).map((p) => (
              <Card key={p.id} className="p-5">
                <div className="flex size-10 items-center justify-center rounded-full text-sm font-semibold text-white" style={{ background: p.color }} aria-hidden>
                  {p.displayName.replace(/^Dr\.\s*/, '').split(' ').map((x) => x[0]).slice(0, 2).join('')}
                </div>
                <h3 className="mt-3 font-semibold">{p.displayName}</h3>
                <p className="text-sm text-accent-foreground">{p.specialty}</p>
                <p className="mt-2 text-sm text-muted-foreground">{p.bio}</p>
              </Card>
            ))}
          </div>
          <h2 className="mt-12 text-xl font-semibold">Services</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {(services.data ?? []).map((s) => (
              <li key={s.id} className="rounded-lg border bg-card p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-medium">{s.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {s.durationMin} min · {s.mode === 'BOTH' ? 'In person or video' : s.mode === 'TELEHEALTH' ? 'Video' : 'In person'}
                  </span>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{s.description}</p>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <footer className="border-t py-6 text-center text-xs text-muted-foreground">
        ClinicDesk is a portfolio demo built with HIPAA-aligned engineering practices. It is not a certified compliant product. All data is synthetic.
      </footer>
    </div>
  );
}
