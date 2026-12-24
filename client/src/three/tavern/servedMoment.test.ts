import { describe, expect, it } from 'vitest';
import { HOP_S, HOP_UNITS, hopHeight, servedMoment } from './guests3d.ts';

describe('the served moment', () => {
  it('a perfect pour raises the mug and hops; a dish hops and cheers; a plain drink keeps the small cheer', () => {
    expect(servedMoment(true, true)).toMatchObject({ g: 'toast', hop: true });
    expect(servedMoment(false, false)).toMatchObject({ g: 'cheer', hop: true });
    expect(servedMoment(true, false)).toMatchObject({ g: 'cheer', hop: false });
  });
  it('one little hop that ends on the floor', () => {
    expect(hopHeight(0)).toBe(0);
    expect(hopHeight(HOP_S / 2)).toBeCloseTo(HOP_UNITS);
    expect(hopHeight(HOP_S + 0.01)).toBe(0);
  });
});
