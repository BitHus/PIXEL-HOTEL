import { describe, expect, it } from 'vitest';
import { generateFloor } from '@pixel-hotel/shared';
import { pillarCells } from './cryptLayout.ts';
import { CRYPT_PUDDLES, puddleSpots } from './cryptPuddles3d.ts';

describe('WT1 crypt puddles', () => {
  it('a fixed scatter on plain floor: never on decor, the stairs or next to the start, inside its cell, capped', () => {
    let total = 0;
    for (const seed of [1, 2, 3, 7, 42]) {
      const m = generateFloor(seed, 1, 1).map;
      const start = { c: Math.floor(m.spawn.x / 32), r: Math.floor(m.spawn.y / 32) };
      const a = puddleSpots(m, start);
      expect(puddleSpots(m, start)).toEqual(a);
      expect(a.length).toBeLessThanOrEqual(CRYPT_PUDDLES.max);
      const pillars = pillarCells(m);
      const decor = new Set((m.decor ?? []).map((d) => `${d.c},${d.r}`));
      for (const p of a) {
        expect(m.blocks[p.r * m.cols + p.c]).toBe('floor');
        expect(decor.has(`${p.c},${p.r}`)).toBe(false);
        expect(p.c === m.exit.c && p.r === m.exit.r).toBe(false);
        expect(Math.abs(p.c - start.c) <= 1 && Math.abs(p.r - start.r) <= 1).toBe(false);
        // CRYPT 18 DEC: never beside a free-standing pillar (it peeked over a stump as a grey hoop).
        for (const k of pillars) expect(Math.abs(p.c - (k % m.cols)) <= 1 && Math.abs(p.r - Math.floor(k / m.cols)) <= 1).toBe(false);
        expect(p.x - p.s).toBeGreaterThanOrEqual(p.c);
        expect(p.x + p.s).toBeLessThanOrEqual(p.c + 1);
        expect(p.z - p.s).toBeGreaterThanOrEqual(p.r);
        expect(p.z + p.s).toBeLessThanOrEqual(p.r + 1);
      }
      total += a.length;
    }
    // A few per floor: the crypt reads damp, not flooded.
    expect(total).toBeGreaterThan(5);
  });
});
