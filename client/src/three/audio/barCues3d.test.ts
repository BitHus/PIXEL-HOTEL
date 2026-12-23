import { describe, expect, it } from 'vitest';
import type { CaskTier } from '@pixel-hotel/shared';
import { bungPop, caskFill, caskKnock, caskPlop, tapOpen, tapShut, tapSputter } from './barCues3d.ts';
import { cueMs } from './voiceLimiter.ts';

const mid = () => 0.5;
const hz = (tier: CaskTier | null, f: typeof caskKnock) => {
  const p = f(tier, mid)[0]!;
  return p.t === 'tone' ? p.f1 : NaN;
};

describe('the bar and the cellar you hear', () => {
  it('the opening of the tap has no tail that outlives a short press', () => {
    expect(cueMs(tapOpen(mid))).toBeLessThanOrEqual(130);
  });
  it('the handle knocks at once, the drop only when something was poured', () => {
    expect(cueMs(tapShut(mid, false))).toBeLessThanOrEqual(60);
    expect(tapShut(mid).length).toBeGreaterThan(tapShut(mid, false).length);
    expect(cueMs(tapShut(mid))).toBeLessThan(400);
  });
  it('an older cask knocks and plops lower, an empty one rings longer than a full one', () => {
    const tiers: CaskTier[] = ['fresh', 'aged', 'vintage', 'reserve'];
    const knocks = tiers.map((t) => hz(t, caskKnock));
    expect([...knocks].sort((a, b) => b - a)).toEqual(knocks);
    expect(cueMs(caskKnock(null, mid))).toBeGreaterThan(cueMs(caskKnock('fresh', mid)));
    const first = (t: CaskTier) => { const p = caskPlop(t, mid)[0]!; return p.t === 'tone' ? p.f0 : NaN; };
    expect(first('reserve')).toBeLessThan(first('fresh'));
  });
  it('stays soft and short', () => {
    for (const c of [tapSputter(mid), caskPlop('aged', mid), bungPop(mid), caskFill(mid)]) {
      expect(cueMs(c)).toBeLessThan(700);
      for (const p of c) expect(p.g).toBeLessThanOrEqual(0.13);
    }
  });
});
