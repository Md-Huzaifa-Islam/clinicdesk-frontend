/** Pure timing rules for the idle timeout, unit-tested in idle.test.ts. */
export const WARNING_SECONDS = 60;
/** How stale the server's view of our activity may get while the user is busy. */
export const KEEPALIVE_AFTER_MS = 60_000;

export type IdleState = 'active' | 'warning' | 'expired';

export function idleState(now: number, lastActivity: number, timeoutSec: number): IdleState {
  const idle = (now - lastActivity) / 1000;
  if (idle >= timeoutSec) return 'expired';
  if (idle >= timeoutSec - WARNING_SECONDS) return 'warning';
  return 'active';
}

export function secondsLeft(now: number, lastActivity: number, timeoutSec: number): number {
  return Math.max(0, Math.ceil(timeoutSec - (now - lastActivity) / 1000));
}

/**
 * The user is clearly active (recent input) but the API hasn't seen a request for a while:
 * tell it, or a long read on one page would end the session server-side.
 */
export function needsKeepalive(now: number, lastActivity: number, lastServerActivity: number): boolean {
  return now - lastActivity < 30_000 && now - lastServerActivity > KEEPALIVE_AFTER_MS;
}
