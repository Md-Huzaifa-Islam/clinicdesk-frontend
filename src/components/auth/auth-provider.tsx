'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import * as React from 'react';
import { api, csrfToken, refreshSession, tokens, type SessionResponse, type SessionUser } from '@/lib/api';

type Status = 'loading' | 'authenticated' | 'unauthenticated';

interface AuthContextValue {
  status: Status;
  user: SessionUser | null;
  idleTimeoutSec: number;
  setSession(res: SessionResponse): void;
  logout(reason?: 'idle' | 'expired'): Promise<void>;
  refreshUser(): Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = React.useState<Status>('loading');
  const [user, setUser] = React.useState<SessionUser | null>(null);
  const [idleTimeoutSec, setIdle] = React.useState(15 * 60);
  const queryClient = useQueryClient();
  const router = useRouter();

  // On load, trade the httpOnly refresh cookie for an in-memory access token. The readable
  // CSRF cookie doubles as the hint that a session may exist.
  React.useEffect(() => {
    let cancelled = false;
    (csrfToken() ? refreshSession() : Promise.resolve(null)).then((res) => {
      if (cancelled) return;
      setUser(res?.user ?? null);
      if (res) setIdle(res.idleTimeoutSec);
      setStatus(res ? 'authenticated' : 'unauthenticated');
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const clear = React.useCallback(() => {
    tokens.set(null);
    queryClient.clear();
    setUser(null);
    setStatus('unauthenticated');
  }, [queryClient]);

  React.useEffect(
    () =>
      tokens.onExpired((reason) => {
        clear();
        router.replace(`/login?reason=${reason}`);
      }),
    [clear, router],
  );

  const setSession = React.useCallback(
    (res: SessionResponse) => {
      tokens.set(res.accessToken);
      queryClient.clear();
      setUser(res.user);
      setIdle(res.idleTimeoutSec);
      setStatus('authenticated');
    },
    [queryClient],
  );

  const logout = React.useCallback(
    async (reason?: 'idle' | 'expired') => {
      await api('/auth/logout', { method: 'POST', noRefresh: true }).catch(() => undefined);
      clear();
      router.replace(reason ? `/login?reason=${reason}` : '/login');
    },
    [clear, router],
  );

  const refreshUser = React.useCallback(async () => {
    setUser(await api<SessionUser>('/auth/me'));
  }, []);

  const value = React.useMemo(
    () => ({ status, user, idleTimeoutSec, setSession, logout, refreshUser }),
    [status, user, idleTimeoutSec, setSession, logout, refreshUser],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
