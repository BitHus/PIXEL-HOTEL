import { describe, expect, it } from 'vitest';
import { guideLaneBottom } from './guideLane3d.ts';

describe('guide lane (owner bug 2 Dec: the HUD stayed shifted down after the guide card folded)', () => {
  it('follows the card box it is given: unfold then fold gives the folded lane back', () => {
    const folded = guideLaneBottom(true, 56, 48);
    const unfolded = guideLaneBottom(true, 56, 300);
    expect(folded).toBe('110px');
    expect(unfolded).toBe('362px');
    // After the fold the lane is the folded one again (the old code kept the unfolded value).
    expect(guideLaneBottom(true, 56, 48)).toBe(folded);
  });

  it('a hidden or empty card leaves no lane', () => {
    expect(guideLaneBottom(false, 56, 48)).toBe('0px');
    expect(guideLaneBottom(true, 56, 0)).toBe('0px');
  });
});
