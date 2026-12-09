import { describe, expect, it } from 'vitest';
import { cloudSpots, PLATE_LOOK, plateRect, plateUv, rimStudSpots, topQuads } from './plateLook.ts';

const START = { x0: 20, z0: 20, size: 24 };
const FULL = { x0: 0, z0: 0, size: 64 };

describe('plate look plan (LAND PLATE S2)', () => {
  it('the rim reaches 2 cells beyond the window', () => {
    expect(plateRect(START)).toEqual({ x0: 18, z0: 18, x1: 46, z1: 46 });
  });

  it('tile seams fall on every ring edge (start 24, grown 32, 40 ... 64: window edges are whole texture tiles)', () => {
    for (let size = 24; size <= 64; size += 8) {
      const x0 = (64 - size) / 2;
      expect(Number.isInteger(plateUv(x0, x0)[0])).toBe(true);
      expect(Number.isInteger(plateUv(x0 + size, 0)[0])).toBe(true);
    }
  });

  it('rim studs: the outer lattice row, on the stud lattice, one ring, never more than rimStudMax', () => {
    for (const w of [START, { x0: 16, z0: 16, size: 32 }, FULL]) {
      const s = rimStudSpots(w);
      expect(s.length).toBeLessThanOrEqual(PLATE_LOOK.rimStudMax);
      expect(new Set(s.map((p) => `${p.x},${p.z}`)).size).toBe(s.length);
      const R = plateRect(w);
      for (const p of s) {
        expect(Math.abs(((p.x - 0.25) / 0.5) % 1)).toBe(0);
        expect(Math.min(p.x - R.x0, R.x1 - p.x, p.z - R.z0, R.z1 - p.z)).toBe(0.25);
      }
    }
    expect(rimStudSpots(START).length).toBe(4 * 56 - 4);
  });

  it('the top is the field plus eight rim pieces covering the plate (inset by the bevel)', () => {
    const q = topQuads(START);
    expect(q.length).toBe(9);
    expect(q.filter((t) => t.field)).toEqual([{ x0: 20, z0: 20, x1: 44, z1: 44, field: true }]);
    const area = q.reduce((a, t) => a + (t.x1 - t.x0) * (t.z1 - t.z0), 0);
    expect(area).toBeCloseTo((28 - 2 * PLATE_LOOK.bevel) ** 2, 6);
  });

  it('clouds float below the plate, the same every time', () => {
    const c = cloudSpots(START);
    expect(c).toEqual(cloudSpots(START));
    for (const p of c) expect(p.y).toBeLessThan(0);
  });
});
