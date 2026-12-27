import { describe, expect, it } from 'vitest';
import { rodClick } from '../audio/fishCues3d.ts';
import { rodKick, rodLoad, springStep, type RodSpring } from './fishFeel.ts';
import { reelClicks, ROD_FEEL } from './rodFeel.ts';

const TIERS = ['starter', 'copper', 'mithril'] as const;
/** ms until the rod is still again after a tug, and how far it swung past its rest. */
function tug(tier: (typeof TIERS)[number]): { stillMs: number; deep: number } {
  const f = ROD_FEEL[tier];
  const rest = rodLoad('reel', 0) * f.bend;
  let s: RodSpring = { x: rest, v: rodKick('tug') };
  let [stillMs, deep] = [0, 0];
  for (let t = 0; t < 3000; t += 16) {
    s = springStep(s, rest, 16, f);
    deep = Math.max(deep, s.x - rest);
    if (Math.abs(s.x - rest) > 0.02) stillMs = t;
  }
  return { stillMs, deep };
}

describe('every rod feels better than the last', () => {
  it('a tug swings it less far and it is still sooner', () => {
    const t = TIERS.map(tug);
    for (let i = 1; i < t.length; i++) {
      expect(t[i]!.deep).toBeLessThan(t[i - 1]!.deep * 0.85);
      expect(t[i]!.stillMs).toBeLessThan(t[i - 1]!.stillMs * 0.8);
    }
  });
  it('no rod runs away on slow frames', () => {
    for (const k of TIERS) {
      let s: RodSpring = { x: 0, v: 11 };
      for (let i = 0; i < 100; i++) s = springStep(s, 0.5, 50, ROD_FEEL[k]);
      expect(s.x).toBeCloseTo(0.5, 2);
    }
  });
  it('its reel ticks finer, forward and back, and always softly', () => {
    const turn = TIERS.map((k) => reelClicks(0, Math.PI * 6 + 0.01, ROD_FEEL[k].clickEvery));
    expect(turn[1]!).toBeGreaterThan(turn[0]!);
    expect(turn[2]!).toBeGreaterThan(turn[1]!);
    expect(reelClicks(0.1, -0.1, 1)).toBe(1);
    for (const k of TIERS) for (const p of rodClick(k, () => 0.5)) expect(p.g).toBeLessThanOrEqual(0.03);
  });
});
