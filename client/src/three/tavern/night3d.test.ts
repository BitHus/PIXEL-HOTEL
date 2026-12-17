import { expect, it } from 'vitest';
import { NIGHT_LAST_ROUND_MS, NIGHT_MS, RUSH_MS, openingRush, replayRush, serveRushRound } from '@pixel-hotel/shared';
import { nightBadge, nightDeadline, rushCardRows, rushReplayReady, rushScore } from './night3d.ts';

it('allows a retry after winning or timing out only if another full race fits', () => {
  const first = openingRush();
  const won = [1000, 2000, 3000].reduce(serveRushRound, first);
  expect(rushReplayReady(won, NIGHT_MS - 3000, false, true)).toBe(true);
  expect(rushReplayReady(first, NIGHT_MS - RUSH_MS, false, true)).toBe(false);
  expect(rushReplayReady(first, NIGHT_MS - RUSH_MS - 1, false, true)).toBe(true);
  const cutoff = NIGHT_LAST_ROUND_MS + RUSH_MS;
  expect(rushReplayReady(first, cutoff, false, true)).toBe(true);
  expect(rushReplayReady(first, cutoff - 1, false, true)).toBe(false);
  expect(rushReplayReady(first, cutoff, true, true)).toBe(false);
  expect(rushReplayReady(won, null, false, true)).toBe(false);
  expect(rushReplayReady(null, cutoff, false, true)).toBe(false);
  expect(rushReplayReady(replayRush(won, 3000), NIGHT_MS - 3001, false, true)).toBe(false);
});

it('CALM NIGHT: the rematch is switched off by default (no Race again, no hold-OPEN rematch)', () => {
  const won = [1000, 2000, 3000].reduce(serveRushRound, openingRush());
  expect(rushReplayReady(won, NIGHT_MS - 3000, false)).toBe(false);
  expect(rushReplayReady(openingRush(), NIGHT_MS - RUSH_MS - 1, false)).toBe(false);
});

it('keeps the last result alongside the fastest time even after a missed retry', () => {
  const first = [10_000, 20_000, 30_000].reduce(serveRushRound, openingRush());
  expect(rushCardRows(first)).toEqual(['✓ Opening rush · 3/3 in 0:30']);
  const retry = [110_000, 120_000].reduce(serveRushRound, replayRush(first, 100_000));
  expect(rushCardRows(retry)).toEqual([
    '✓ Opening rush · 3/3 in 0:30',
    'Last rush · 2/3 served',
    'Fastest rush tonight · 0:30',
  ]);
  expect(rushCardRows(serveRushRound(retry, 145_000)).slice(1)).toEqual([
    '✓ Last rush · 3/3 in 0:45',
    'Fastest rush tonight · 0:30',
  ]);
});

it('omits missing history and does not invent a fastest time without a win', () => {
  expect(rushCardRows(null)).toEqual([]);
  expect(rushCardRows(replayRush(openingRush(), 100_000))).toEqual(['Opening rush · 0/3 served', 'Last rush · 0/3 served']);
});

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

it('Slice A quiet shift: a plain shift (no night clock) shows no rush or score badge', () => {
  expect(nightBadge(null, null, null)).toBeNull();
  expect(nightBadge(openingRush(), null, null)).toBeNull();
  expect(nightBadge(serveRushRound(openingRush(), 1000), null, null)).toBeNull();
});
