import { describe, expect, it } from 'vitest';
import { decodeRealm, islandGen, newRealmTerrain, R_WATER, setCell } from '@pixel-hotel/shared';
import { isletGeometries } from './openSea3d.ts';
import { isletHeight, isletSpots, OPEN_SEA, openSeaQuads } from './openSeaPlan.ts';
import { meshWater } from './water3d.ts';

const land = (gen: number) => ({ x0: 8, z0: 8, size: islandGen(gen) ? 96 : 24, seed: 42, gen });

describe('the open sea round the land (look only)', () => {
  for (const gen of [1, 2, 4])
    it(`gen ${gen}: the ring covers the outside once and leaves the land open`, () => {
      const w = land(gen);
      const qs = openSeaQuads(w);
      const over = (x: number, z: number): number => qs.filter((q) => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1).length;
      const e = w.x0 + w.size;
      for (let x = w.x0 - OPEN_SEA.reach + 0.5; x < e + OPEN_SEA.reach; x += 1)
        for (let z = w.z0 - OPEN_SEA.reach + 0.5; z < e + OPEN_SEA.reach; z += 1) {
          const inLand = x > w.x0 + 1 && x < e - 1 && z > w.z0 + 1 && z < e - 1;
          const out = x < w.x0 || x > e || z < w.z0 || z > e;
          if (inLand) expect(over(x, z)).toBe(0);
          if (out) expect(over(x, z)).toBe(1);
        }
    });

  it('islets: the same for the same land, always clear of the coast, inside the triangle budget', () => {
    for (const seed of [1, 7, 42, 919263230]) {
      const w = { ...land(2), seed };
      const spots = isletSpots(w);
      expect(isletSpots(w)).toEqual(spots);
      for (const i of spots)
        for (let dz = -i.r - 1; dz <= i.r + 1; dz++)
          for (let dx = -i.r - 1; dx <= i.r + 1; dx++) {
            if (isletHeight(seed, i, dx, dz) < 0) continue;
            const x = i.x + dx;
            const z = i.z + dz;
            expect(x < w.x0 - 1 || x > w.x0 + w.size || z < w.z0 - 1 || z > w.z0 + w.size).toBe(true);
          }
      for (const g of isletGeometries(w)) expect((g?.getAttribute('position').count ?? 0) / 3).toBeLessThanOrEqual(OPEN_SEA.sideTrisMax);
    }
  });

  it('with an open sea the water at the window edge draws no outer wall and reads deep there', () => {
    const g = decodeRealm(newRealmTerrain(5, undefined, 2));
    setCell(g, 0, 8, 40, R_WATER);
    const count = (open: boolean): number => meshWater(g, 0, 2, undefined, open).idx.length;
    expect(count(true)).toBeLessThan(count(false));
    expect(Math.max(...meshWater(g, 0, 2, undefined, true).deep)).toBe(1);
  });
});
