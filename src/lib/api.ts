import type { ApiErrorBody, Role } from './shared';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** Field-level messages from a VALIDATION_FAILED response, keyed by path. */
  get fieldErrors(): Record<string, string> {
    const d = this.details as { issues?: Array<{ path: string; message: string }>; fields?: Record<string, string> } | undefined;
    return { ...Object.fromEntries((d?.issues ?? []).map((i) => [i.path, i.message])), ...(d?.fields ?? {}) };
  }
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  mfaEnabled: boolean;
  patientId: string | null;
  providerId: string | null;
}

export interface SessionResponse {
  accessToken: string;
  expiresIn: number;
  idleTimeoutSec: number;
  user: SessionUser;
}

export interface MfaChallenge {
  mfa: 'verify' | 'setup';
  mfaToken: string;
}

// ---------- in-memory token store (never written to localStorage) ----------
type Listener = (reason: 'expired' | 'idle') => void;
let accessToken: string | null = null;
const expiredListeners = new Set<Listener>();
let lastServerActivity = Date.now();

export const tokens = {
  get: () => accessToken,
  set(token: string | null) {
    accessToken = token;
    if (token) lastServerActivity = Date.now();
  },
  onExpired(fn: Listener): () => void {
    expiredListeners.add(fn);
    return () => {
      expiredListeners.delete(fn);
    };
  },
  /** When the server last counted this tab as active (any foreground API call). */
  lastServerActivity: () => lastServerActivity,
};

function expire(reason: 'expired' | 'idle') {
  accessToken = null;
  expiredListeners.forEach((fn) => fn(reason));
}

/** The double-submit CSRF token the API set as a readable cookie. */
export function csrfToken(): string | null {
  if (typeof document === 'undefined') return null;
  const c = document.cookie.split('; ').find((x) => x.startsWith('cd_csrf='));
  return c ? decodeURIComponent(c.slice('cd_csrf='.length)) : null;
}

// ---------- refresh (single flight) ----------
let inFlight: Promise<SessionResponse | null> | null = null;
let lastRefreshError: string | null = null;

/**
 * Exchanges the httpOnly refresh cookie for a new access token. Concurrent callers share
 * one request: the API treats a second use of the same refresh token as theft.
 */
export function refreshSession(): Promise<SessionResponse | null> {
  inFlight ??= (async () => {
    try {
      const csrf = csrfToken();
      if (!csrf) return null;
      const res = await fetch('/api/v1/auth/refresh', { method: 'POST', credentials: 'same-origin', headers: { 'x-csrf-token': csrf } });
      if (!res.ok) {
        lastRefreshError = ((await res.json().catch(() => null)) as ApiErrorBody | null)?.error?.code ?? null;
        return null;
      }
      lastRefreshError = null;
      const data = (await res.json()) as SessionResponse;
      accessToken = data.accessToken;
      return data;
    } catch {
      return null;
    } finally {
      setTimeout(() => (inFlight = null), 0);
    }
  })();
  return inFlight;
}

export const refreshFailure = () => lastRefreshError;

// ---------- request helper ----------
export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  formData?: FormData;
  signal?: AbortSignal;
  /** Polling: the API won't count it as user activity (idle timeout keeps running). */
  background?: boolean;
  /** Don't attempt a token refresh on 401 (auth endpoints). */
  noRefresh?: boolean;
}

async function send(path: string, opts: RequestOptions): Promise<Response> {
  const headers: Record<string, string> = {};
  const token = tokens.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  if (opts.background) headers['x-background'] = '1';
  if (path.startsWith('/auth/')) {
    const csrf = csrfToken();
    if (csrf) headers['x-csrf-token'] = csrf;
  }
  const res = await fetch(`/api/v1${path}`, {
    method: opts.method ?? 'GET',
    headers,
    body: opts.formData ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
    credentials: 'same-origin',
    signal: opts.signal,
  });
  if (res.ok && token && !opts.background) lastServerActivity = Date.now();
  return res;
}

async function parse<T>(res: Response): Promise<T> {
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  const data = text ? (JSON.parse(text) as unknown) : undefined;
  if (!res.ok) {
    const err = (data as ApiErrorBody | undefined)?.error;
    throw new ApiError(res.status, err?.code ?? `HTTP_${res.status}`, err?.message ?? res.statusText, err?.details);
  }
  return data as T;
}

export async function api<T = unknown>(path: string, opts: RequestOptions = {}): Promise<T> {
  let res = await send(path, opts);
  if (res.status === 401 && !opts.noRefresh && tokens.get()) {
    const body = (await res.clone().json().catch(() => null)) as ApiErrorBody | null;
    if (body?.error?.code === 'SESSION_IDLE') {
      expire('idle');
    } else {
      const refreshed = await refreshSession();
      if (refreshed) res = await send(path, opts);
      else expire(refreshFailure() === 'SESSION_IDLE' ? 'idle' : 'expired');
    }
  }
  return parse<T>(res);
}

export function errorMessage(err: unknown, fallback = 'Something went wrong'): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

/** Where each role lands after signing in. */
export function homeFor(role: Role): string {
  if (role === 'PATIENT') return '/portal';
  if (role === 'ADMIN') return '/admin/audit';
  return '/staff/calendar';
}
