import { describe, expect, it } from 'vitest';
import { fishDone, FISH_TICK_MS, fishStep, seededRng, type FishInput, type Rank } from '@pixel-hotel/shared';
import { botSession, botWinRate, FISH_BOTS } from '../../../../shared/src/fishingSim.ts';
import { anglerPose, easeNow, lineTight } from './fishCue.ts';

/** A player who sees only the line: holds, and lets go `lateMs` after the cue says so. */
function cueRate(rank: Rank, lateMs: number, n = 80): number {
  let won = 0;
  for (let seed = 1; seed <= n; seed++) {
    const rng = seededRng(seed * 7 + 3);
    let s = fishStep(botSession(rank, seed), [{ t: 'tap' }], 0, rng);
    let ease = false;
    let held = false;
    const seen: boolean[] = [];
    while (!fishDone(s)) {
      ease = easeNow(ease, lineTight(s));
      seen.push(!ease);
      const want = seen[seen.length - 1 - Math.round(lateMs / FISH_TICK_MS)] ?? false;
      const input: FishInput[] = want === held ? [] : [{ t: want ? 'press' : 'release' }];
      held = want;
      s = fishStep(s, input, FISH_TICK_MS, rng);
    }
    if (s.outcome === 'caught') won++;
  }
  return won / n;
}

describe('the line as the only cue', () => {
  const RANKS: Rank[] = ['common', 'rare', 'ultra_rare', 'legendary'];
  it.each(RANKS)('%s: following the line at 0.25 s is as good as following the old bar', (rank) => {
    const bar = botWinRate(rank, FISH_BOTS.average);
    const cue = cueRate(rank, 250);
    expect(cue).toBeGreaterThanOrEqual(bar - 0.1);
  });
  it('letting go matters: a thumb that is 0.4 s late still lands every common fish', () => expect(cueRate('common', 400)).toBeGreaterThan(0.95));
  it('slack = hold, past the fish or tension = let go', () => {
    const s = { boxPos: 20, boxVel: 0, boxSize: 26, fishPos: 60, fishVel: 0, tension: 0 };
    expect(lineTight(s)).toBe(0);
    expect(easeNow(false, lineTight({ ...s, boxPos: 75 }))).toBe(true);
    expect(easeNow(false, lineTight({ ...s, tension: 0.65 }))).toBe(true);
    expect(easeNow(false, lineTight({ ...s, boxPos: 60 }))).toBe(false);
  });
  it('a pose for every phase', () => {
    expect(anglerPose('bite').gesture).toBe('bite');
    expect(anglerPose('bite', true).gesture).toBe('angle');
  });
});
