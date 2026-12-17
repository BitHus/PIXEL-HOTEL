import { describe, expect, it } from 'vitest';
import { splice } from '@pixel-hotel/shared';
import { shownSeed, sparkleCount, sparklePose, sparkleSeed, SPARKLE_MS, spliceInPose, spliceOutPose, SPLICE_OUT_MS } from './spliceFx.ts';

describe('splice at once (look)', () => {
  it('a spliced plant shows only its result, an unspliced one its own seed', () => {
    expect(shownSeed({ seed: 'dirt_seed' } as never)).toBe('dirt_seed');
    const r = splice('dirt_seed', 'turnip_seed');
    expect(r).toBeTruthy();
    expect(shownSeed({ seed: 'dirt_seed', with: 'turnip_seed' } as never)).toBe(r);
  });
  it('rarer results throw more sparkles', () => {
    expect(sparkleCount('common')).toBeLessThan(sparkleCount('rare'));
    expect(sparkleCount('rare')).toBeLessThan(sparkleCount('ultra_rare'));
    expect(sparkleCount('ultra_rare')).toBeLessThan(sparkleCount('legendary'));
  });
  it('the old plant shrinks away, the new one waits, overshoots and settles on 1', () => {
    expect(spliceOutPose(0)!.s).toBe(1);
    expect(spliceOutPose(SPLICE_OUT_MS)).toBeNull();
    expect(spliceInPose(0)!.sy).toBeLessThan(0.01);
    let max = 0;
    for (let t = 0; t < 2000; t += 10) {
      const p = spliceInPose(t);
      if (!p) break;
      max = Math.max(max, p.sy);
    }
    expect(max).toBeGreaterThan(1.1);
    expect(spliceInPose(5000)).toBeNull();
  });
  it('sparkles rise and end', () => {
    const s = sparkleSeed(3, 10);
    const a = sparklePose(s, s.delay + 100)!;
    const b = sparklePose(s, s.delay + 500)!;
    expect(b.y).toBeGreaterThan(a.y);
    expect(sparklePose(s, s.delay + SPARKLE_MS)).toBeNull();
  });
});
