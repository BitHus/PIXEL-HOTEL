import { expect, it } from 'vitest';
import { NIGHT_MS, openingRush, replayRush, serveRushRound } from '@pixel-hotel/shared';
import type { MixedRound } from './mixedRound.ts';
import { nightBadge, rushScore } from './night3d.ts';

// Both wins happen before the opening rush's 90-second clock runs out.
const opening = [10_000, 20_000, 30_000].reduce(serveRushRound, openingRush());
const mixed: MixedRound = { startLeft: NIGHT_MS - 35_000, tickets: [], phase: 'won', finishedMs: 12_000 };
const finishLeft = NIGHT_MS - 47_000;

it('shows both mixed deliveries for three seconds, then hides the earlier rush win', () => {
  expect(nightBadge(opening, mixed, finishLeft)).toBe('2/2 ✓ 0:12');
  expect(nightBadge(opening, mixed, finishLeft - 2999)).toBe('2/2 ✓ 0:12');
  expect(rushScore(opening, finishLeft - 3000)).toBe('✓ 0:30');
  expect(nightBadge(opening, mixed, finishLeft - 3000)).toBeNull();
  expect(nightBadge(opening, mixed, null)).toBeNull();
});

it('gives an immediate rematch priority over the mixed win confirmation', () => {
  const retry = replayRush(opening, NIGHT_MS - finishLeft);
  expect(nightBadge(retry, mixed, finishLeft)).toBe('0/3 · 1:30');
  expect(nightBadge(serveRushRound(retry, 48_000), mixed, finishLeft - 1000)).toBe('1/3 · 1:29');
});
