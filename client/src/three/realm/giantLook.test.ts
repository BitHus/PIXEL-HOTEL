import { describe, expect, it } from 'vitest';
import { GIANT_APPEAR_MS, GIANT_BURST_MS, GIANT_HIT_MS, GIANT_SPARKLE_COLORS, GIANT_SPARKLE_R, giantAppearPose, giantBurstPose, giantHitPose, giantName, giantSparkle } from './giantLook.ts';

describe('FV9 giant look', () => {
  it('the merge swells from small past full size and ends (null) at GIANT_APPEAR_MS', () => {
    expect(giantAppearPose(0)!.sx).toBeCloseTo(0.3, 2);
    let peak = 0;
    for (let ms = 0; ms < GIANT_APPEAR_MS; ms += 10) peak = Math.max(peak, giantAppearPose(ms)!.sx);
    expect(peak).toBeGreaterThan(1.05); // an overshoot: it lands with a boing
    expect(giantAppearPose(GIANT_APPEAR_MS - 1)!.sx).toBeGreaterThan(0.9);
    expect(giantAppearPose(GIANT_APPEAR_MS)).toBeNull();
  });

  it('a punch squashes wide and low, settles near rest, later punches are bigger', () => {
    const p = giantHitPose(GIANT_HIT_MS * 0.18)!;
    expect(p.sx).toBeGreaterThan(1);
    expect(p.sy).toBeLessThan(1);
    const late = giantHitPose(GIANT_HIT_MS * 0.18, 1)!;
    expect(late.sy).toBeLessThan(p.sy);
    const end = giantHitPose(GIANT_HIT_MS - 1)!;
    expect(Math.abs(end.sx - 1)).toBeLessThan(0.02);
    expect(giantHitPose(GIANT_HIT_MS)).toBeNull();
  });

  it('the burst swells, then shrinks to (almost) nothing, rising', () => {
    expect(giantBurstPose(GIANT_BURST_MS * 0.45 - 1)!.sx).toBeGreaterThan(1.25);
    const last = giantBurstPose(GIANT_BURST_MS - 1)!;
    expect(last.sx).toBeLessThan(0.05);
    expect(last.lift).toBeGreaterThan(0.25);
    expect(giantBurstPose(GIANT_BURST_MS)).toBeNull();
  });

  it('names the crop for the lines', () => {
    expect(giantName('pumpkin_seed')).toBe('pumpkin');
    expect(giantName('sunmelon_seed')).toBe('sunmelon');
  });

  it('sparkles circle on the orbit in rainbow colours', () => {
    expect(GIANT_SPARKLE_COLORS.length).toBeGreaterThanOrEqual(6);
    const s = giantSparkle(2, 6, 1.5);
    expect(Math.hypot(s.x, s.z)).toBeCloseTo(GIANT_SPARKLE_R, 5);
    expect(s.y).toBeGreaterThan(0.5);
  });
});
