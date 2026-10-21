import { describe, expect, it } from 'vitest';
import { idleState, needsKeepalive, secondsLeft } from './idle';

describe('idle timeout rules', () => {
  const t0 = 1_000_000;
  it('warns 60 s before a 15-minute staff timeout and expires at 15 minutes', () => {
    expect(idleState(t0 + 13 * 60_000, t0, 900)).toBe('active');
    expect(idleState(t0 + 14 * 60_000, t0, 900)).toBe('warning');
    expect(secondsLeft(t0 + 14 * 60_000 + 20_000, t0, 900)).toBe(40);
    expect(idleState(t0 + 15 * 60_000, t0, 900)).toBe('expired');
  });
  it('gives patients 30 minutes', () => {
    expect(idleState(t0 + 20 * 60_000, t0, 1800)).toBe('active');
    expect(idleState(t0 + 29.5 * 60_000, t0, 1800)).toBe('warning');
  });
  it('keeps the server informed only while the user is actually active', () => {
    expect(needsKeepalive(t0, t0 - 5_000, t0 - 90_000)).toBe(true);
    expect(needsKeepalive(t0, t0 - 5_000, t0 - 30_000)).toBe(false);
    expect(needsKeepalive(t0, t0 - 120_000, t0 - 300_000)).toBe(false);
  });
});
