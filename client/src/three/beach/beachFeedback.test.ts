import { BEACH_TIDE_MS, beachAction, beachEvent, beachTide, createNewPlayer } from '@pixel-hotel/shared';
import { expect, it } from 'vitest';
import { beachRefusal } from './beachFeedback.ts';
import { nextBeachHit } from './beach3d.ts';

const now = Date.UTC(2026, 6, 15, 12);
const start = createNewPlayer(undefined, now);

it('starts the barrel at one tap after two taps on yesterday’s turtle', () => {
  const midnight = Date.UTC(1970, 0, 2);
  expect(beachEvent(midnight - 1).id).toBe('turtle');
  expect(beachEvent(midnight).id).toBe('barrel');
  const first = nextBeachHit(null, 'event', midnight - 500);
  const second = nextBeachHit(first, 'event', midnight - 1);
  expect(second.n).toBe(2);
  const barrel = nextBeachHit(second, 'event', midnight);
  expect(barrel.n).toBe(1);
  expect(nextBeachHit(barrel, 'event', midnight + 500).n).toBe(2);
});

it('distinguishes a new tide from a pickup already taken this tide', () => {
  const action = 'beach:take:' + beachTide(start.player.seen, now).id + ':0';
  const taken = beachAction(start, action, now)!;
  expect(beachRefusal(action, taken.player, now, true, null)).toContain('already picked');
  expect(beachRefusal(action, taken.player, now + BEACH_TIDE_MS, false, null)).toContain('tide changed');
});

it('distinguishes daily finds from permanent treasures and expired events', () => {
  for (const [action, message] of [
    ['beach:dig:m1', 'tomorrow'],
    ['beach:event:' + beachEvent(now).id, 'tomorrow'],
    ['beach:secret:rowboat', 'already found'],
    ['beach:storm:shore', 'already read'],
  ] as const) {
    const taken = beachAction(start, action, now)!;
    expect(beachAction(taken, action, now)).toBeNull();
    expect(beachRefusal(action, taken.player, now, true, null)).toContain(message);
  }
  expect(beachRefusal('beach:event:old', start.player, now, false, null)).toContain('new day');
});

it('points to distance, missing copper or the lamp without guessing about bag space', () => {
  expect(beachRefusal('beach:dig:m1', start.player, now, false, null)).toContain('closer');
  expect(beachRefusal('beach:secret:bell', start.player, now, true, null)).toContain('copper bar');
  expect(beachRefusal('beach:cave', start.player, now, true, null)).toContain('lighthouse');
  expect(beachRefusal('beach:dig:m1', start.player, now, true, null)).not.toContain('bag');
});
