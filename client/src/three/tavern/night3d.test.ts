import { expect, it } from 'vitest';
import { NIGHT_MS, RUSH_MS, openingRush, replayRush, serveRushRound } from '@pixel-hotel/shared';
import { nightDeadline, rushScore } from './night3d.ts';

it('keeps a retry moving when the store reads the same tick twice', () => {
  const left = NIGHT_MS - 100_000;
  const deadline = nightDeadline(null, 1000, left)!;
  const retry = replayRush(openingRush(), NIGHT_MS - (deadline - 1050));
  const refreshed = nightDeadline(deadline, 1060, left)!;
  expect(serveRushRound(retry, NIGHT_MS - (refreshed - 1070)).attempt.served).toBe(1);
  expect(nightDeadline(refreshed, 1080, left - 100)).toBe(1080 + left - 100);
  expect(nightDeadline(refreshed, 1100, undefined)).toBeNull();
});

it('shows a deadline win briefly without extending the scoring window', () => {
  const retry = replayRush(openingRush(), 210_000);
  const end = retry.startMs + RUSH_MS;
  const two = [end - 2000, end - 1000].reduce(serveRushRound, retry);
  const win = serveRushRound(two, end);
  expect(rushScore(win, NIGHT_MS - end)).toBe('✓ 1:30');
  expect(rushScore(win, NIGHT_MS - end - 2000)).toBe('✓ 1:30');
  expect(rushScore(win, NIGHT_MS - end - 3000)).toBeNull();
  expect(rushScore(win, null)).toBeNull();
  expect(rushScore(serveRushRound(two, end + 1), NIGHT_MS - end - 1)).toBeNull();
});
