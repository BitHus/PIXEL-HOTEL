import { describe, expect, it } from 'vitest';
import { HARVEST_POP_RISE, harvestPop } from './harvestPop.ts';

describe('harvestPop', () => {
  it('starts on the ground, squashed a little at first', () => {
    expect(harvestPop(0)).toEqual({ lift: 0, sx: 1, sy: 1 });
    const early = harvestPop(0.13);
    expect(early.sy).toBeLessThan(1);
    expect(early.sx).toBeGreaterThan(1);
  });
  it('stretches tall while it is pulled up, then rises to the top and vanishes', () => {
    expect(harvestPop(0.5).sy).toBeGreaterThan(1.2);
    expect(harvestPop(1).lift).toBeCloseTo(HARVEST_POP_RISE);
    expect(harvestPop(1).sy).toBeLessThan(0.05);
  });
  it('never goes down once it lifts and never gives a zero or negative scale', () => {
    let last = 0;
    for (let i = 0; i <= 100; i++) {
      const p = harvestPop(i / 100);
      expect(p.lift).toBeGreaterThanOrEqual(last - 1e-9);
      expect(p.sx).toBeGreaterThan(0);
      expect(p.sy).toBeGreaterThan(0);
      last = p.lift;
    }
  });
  it('clamps bad input', () => {
    expect(harvestPop(-3)).toEqual(harvestPop(0));
    expect(harvestPop(7)).toEqual(harvestPop(1));
    expect(harvestPop(Number.NaN)).toEqual(harvestPop(0));
  });
});
