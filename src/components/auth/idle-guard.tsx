'use client';

import { Clock } from 'lucide-react';
import * as React from 'react';
import { Button } from '@/components/ui/button';
import { api, tokens } from '@/lib/api';
import { idleState, needsKeepalive, secondsLeft } from '@/lib/idle';
import { useAuth } from './auth-provider';

const EVENTS = ['pointerdown', 'keydown', 'scroll', 'touchstart', 'mousemove'] as const;

/**
 * Spec §8: 15 minutes idle for staff, 30 for patients. Warns 60 seconds before; the API
 * enforces the same limit on its side, so this is the friendly half of the control.
 */
export function IdleGuard() {
  const { status, idleTimeoutSec, logout } = useAuth();
  const lastActivity = React.useRef(Date.now());
  const [warning, setWarning] = React.useState(false);
  const [left, setLeft] = React.useState(60);
  const warningRef = React.useRef(false);

  React.useEffect(() => {
    if (status !== 'authenticated') return;
    lastActivity.current = Date.now();
    let lastMove = 0;
    const onActivity = (e: Event) => {
      if (warningRef.current) return; // only the explicit button extends the session
      if (e.type === 'mousemove') {
        const t = Date.now();
        if (t - lastMove < 5_000) return;
        lastMove = t;
      }
      lastActivity.current = Date.now();
    };
    EVENTS.forEach((ev) => window.addEventListener(ev, onActivity, { passive: true }));
    const timer = window.setInterval(() => {
      const now = Date.now();
      const state = idleState(now, lastActivity.current, idleTimeoutSec);
      if (state === 'expired') {
        void logout('idle');
        return;
      }
      warningRef.current = state === 'warning';
      setWarning(state === 'warning');
      setLeft(secondsLeft(now, lastActivity.current, idleTimeoutSec));
      if (state === 'active' && needsKeepalive(now, lastActivity.current, tokens.lastServerActivity())) {
        void api('/auth/keepalive', { method: 'POST' }).catch(() => undefined);
      }
    }, 1_000);
    return () => {
      EVENTS.forEach((ev) => window.removeEventListener(ev, onActivity));
      window.clearInterval(timer);
    };
  }, [status, idleTimeoutSec, logout]);

  const stay = async () => {
    lastActivity.current = Date.now();
    warningRef.current = false;
    setWarning(false);
    await api('/auth/keepalive', { method: 'POST' }).catch(() => undefined);
  };

  if (!warning) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4" role="alertdialog" aria-modal="true" aria-labelledby="idle-title" aria-describedby="idle-desc">
      <div className="w-full max-w-sm rounded-xl border bg-card p-6 shadow-xl">
        <div className="mb-3 flex items-center gap-2 text-warning">
          <Clock className="size-5" aria-hidden />
          <h2 id="idle-title" className="text-lg font-semibold text-foreground">
            Still there?
          </h2>
        </div>
        <p id="idle-desc" className="text-sm text-muted-foreground">
          For your privacy you&apos;ll be signed out in <strong className="text-foreground tabular-nums">{left} s</strong> because of inactivity.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => void logout()}>
            Sign out
          </Button>
          <Button autoFocus onClick={() => void stay()}>
            Stay signed in
          </Button>
        </div>
      </div>
    </div>
  );
}
