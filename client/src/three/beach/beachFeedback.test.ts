import { BEACH_TIDE_MS, beachAction, beachEvent, beachTide, createNewPlayer } from '@pixel-hotel/shared';
import { expect, it } from 'vitest';
import { beachRefusal } from './beachFeedback.ts';

const now = Date.UTC(2026, 6, 15, 12);
const start = createNewPlayer(undefined, now);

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
