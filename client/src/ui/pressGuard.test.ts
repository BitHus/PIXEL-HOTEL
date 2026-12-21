import { describe, expect, it } from 'vitest';
import { ACTION_GUARD_MS, guardOver, heldStep, NO_HELD } from './pressGuard.ts';

describe('a guarded toast button (tester 22 Dec: the reel release hit To tavern)', () => {
  it('never wakes while a finger is down, however long', () => {
    const h = heldStep(NO_HELD, 'down', 1, 0);
    expect(guardOver(h, 100, 60_000)).toBe(false);
  });
  it('wakes a quiet time after the release, not at it', () => {
    const h = heldStep(heldStep(NO_HELD, 'down', 1, 0), 'up', 1, 5000);
    expect(guardOver(h, 100, 5000)).toBe(false);
    expect(guardOver(h, 100, 5000 + ACTION_GUARD_MS - 1)).toBe(false);
    expect(guardOver(h, 100, 5000 + ACTION_GUARD_MS)).toBe(true);
  });
  it('with no finger down it still waits since it showed', () => {
    expect(guardOver(NO_HELD, 1000, 1000 + ACTION_GUARD_MS - 1)).toBe(false);
    expect(guardOver(NO_HELD, 1000, 1000 + ACTION_GUARD_MS)).toBe(true);
  });
  it('two fingers: both must be up; a blur lets go of all; an unknown up changes nothing', () => {
    const two = heldStep(heldStep(NO_HELD, 'down', 1, 0), 'down', 2, 0);
    expect(guardOver(heldStep(two, 'up', 1, 10), 0, 9999)).toBe(false);
    expect(guardOver(heldStep(two, 'clear', 0, 10), 0, 9999)).toBe(true);
    expect(heldStep(NO_HELD, 'up', 7, 50)).toBe(NO_HELD);
  });
});
