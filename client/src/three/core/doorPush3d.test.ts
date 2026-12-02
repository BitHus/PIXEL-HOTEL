import { describe, expect, it } from 'vitest';
import { blackShare, pushFrame } from './doorPush3d.ts';

describe('door push (WG3)', () => {
  it('starts fully on the old view and ends fully gone, both ways', () => {
    for (const dir of ['out', 'in'] as const) {
      expect(pushFrame(0, dir)).toEqual({ opacity: 1, scale: 1, swingDeg: 0 });
      const end = pushFrame(1, dir);
      expect(end.opacity).toBe(0);
      expect(end.scale).toBeCloseTo(1.06);
      expect(Math.abs(end.swingDeg)).toBeCloseTo(38);
    }
    expect(pushFrame(1, 'out').swingDeg).toBeLessThan(0);
    expect(pushFrame(1, 'in').swingDeg).toBeGreaterThan(0);
  });
  it('fades monotonically and clamps outside 0..1', () => {
    let last = 2;
    for (let k = 0; k <= 1.0001; k += 0.05) {
      const o = pushFrame(k, 'out').opacity;
      expect(o).toBeLessThanOrEqual(last);
      last = o;
    }
    expect(pushFrame(-1, 'out').opacity).toBe(1);
    expect(pushFrame(5, 'in').opacity).toBe(0);
  });
  it('counts near-black samples', () => {
    expect(blackShare([])).toBe(0);
    expect(blackShare([0, 0, 0, 255, 5, 9, 10, 255])).toBe(1);
    expect(blackShare([0, 0, 0, 255, 20, 26, 51, 255])).toBe(0.5); // the night backdrop #141a33 is not black
    expect(blackShare([143, 201, 238, 255])).toBe(0);
  });
});
