import { describe, expect, it } from 'vitest';
import { easeGlide, glide, GLIDE_IN_S } from './closeShot.ts';

describe('a close look', () => {
  it('glides in and out, and jumps with reduced motion', () => {
    let k = 0;
    for (let i = 0; i < 30; i++) k = glide(k, true, GLIDE_IN_S / 20, false);
    expect(k).toBe(1);
    expect(glide(1, false, 0.05, false)).toBeLessThan(1);
    expect(glide(0, true, 0.001, true)).toBe(1);
    expect(easeGlide(0)).toBe(0);
    expect(easeGlide(1)).toBe(1);
    expect(easeGlide(0.4)).toBeGreaterThan(0.4); // quick at the start: the finger may already hold
  });
});
