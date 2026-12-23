import { describe, expect, it } from 'vitest';
import { REALM_GROUND_Y, REALM_LAVA_FREE_RADIUS, REALM_H, REALM_HILL_MAX, REALM_MAX, REALM_START_SIZE } from '../config/realm.ts';
import { decodeRealm, newRealmTerrain } from './codec.ts';
import { getCell, inside, R_AIR, R_BEDROCK, R_DIRT, R_GRASS, R_LAVA, R_STONE, realmWindow } from './grid.ts';
import { baseCell, findSpawn, makeBaseChunk, nearLava } from './terrain.ts';
import { inPlot } from './plots.ts';
import { pondOf } from './pond.ts';
import { standable } from './walk.ts';

/** FNV-1a over every base cell of the full footprint (pins the gen 1 generator). */
function terrainHash(seed: number): string {
  let h = 0x811c9dc5;
  for (let y = 0; y < REALM_H; y++)
    for (let z = 0; z < REALM_MAX; z++)
      for (let x = 0; x < REALM_MAX; x++) {
        h ^= baseCell(1, seed, x, y, z);
        h = Math.imul(h, 0x01000193) >>> 0;
      }
  return h.toString(16).padStart(8, '0');
}

describe('realm terrain gen 1', () => {
  it('GOLDEN HASH: the gen 1 generator never changes (a change needs gen 2, old saves keep gen 1)', () => {
    expect(terrainHash(12345)).toBe('61dbcfc4');
  });
  it('L6: no lava (surface or deep) within REALM_LAVA_FREE_RADIUS blocks of the middle, for many seeds', () => {
    const mid = REALM_MAX / 2;
    for (let seed = 1; seed <= 12; seed++) {
      for (let z = 0; z < REALM_MAX; z++)
        for (let x = 0; x < REALM_MAX; x++) {
          if (Math.hypot(x + 0.5 - mid, z + 0.5 - mid) > REALM_LAVA_FREE_RADIUS) continue;
          for (let y = 0; y < REALM_H; y++) expect(baseCell(1, seed * 7919, x, y, z)).not.toBe(R_LAVA);
        }
    }
  });
  it('is the same for the same seed and differs for another', () => {
    expect(makeBaseChunk(1, 7, 1, 2)).toEqual(makeBaseChunk(1, 7, 1, 2));
    expect(terrainHash(7)).not.toBe(terrainHash(8));
  });
  it('baseCell is deterministic in every window size: a bigger window shows the same land plus more (the W6 pond plot aside: pond.test.ts)', () => {
    const seed = 4242;
    const sizes = [REALM_START_SIZE, 32, 40, 48, REALM_MAX];
    const grids = sizes.map((size) => decodeRealm({ ...newRealmTerrain(seed, size) }));
    for (const g of grids)
      for (let y = 0; y < REALM_H; y++)
        for (let z = 0; z < REALM_MAX; z++)
          for (let x = 0; x < REALM_MAX; x++) {
            if (!inside(g, x, y, z) || inPlot(pondOf(g), x, z)) continue;
            expect(getCell(g, x, y, z)).toBe(baseCell(1, seed, x, y, z));
          }
    // A cell inside the smallest window reads the same in every grid.
    const w = realmWindow(REALM_START_SIZE);
    for (const g of grids) expect(getCell(g, w.x0 + 3, REALM_GROUND_Y, w.z0 + 5)).toBe(getCell(grids[0]!, w.x0 + 3, REALM_GROUND_Y, w.z0 + 5));
  });
  it('has bedrock at y 0, stone, 2 dirt and a grass top, hills of at most +2, and nothing outside the footprint', () => {
    for (const seed of [1, 99, 123456]) {
      for (let z = 0; z < REALM_MAX; z += 3)
        for (let x = 0; x < REALM_MAX; x += 3) {
          expect(baseCell(1, seed, x, 0, z)).toBe(R_BEDROCK);
          const top = [...Array(REALM_H).keys()].reverse().find((y) => baseCell(1, seed, x, y, z) !== R_AIR)!;
          expect(top).toBeGreaterThanOrEqual(REALM_GROUND_Y - 1);
          expect(top).toBeLessThanOrEqual(REALM_GROUND_Y + REALM_HILL_MAX);
          const k = baseCell(1, seed, x, top, z);
          expect([R_GRASS, R_LAVA]).toContain(k);
          if (k === R_GRASS) expect(baseCell(1, seed, x, REALM_GROUND_Y - 1, z)).toBe(R_DIRT);
          expect([R_STONE, R_LAVA]).toContain(baseCell(1, seed, x, 1, z));
        }
      expect(baseCell(1, seed, -1, 3, 4)).toBe(R_AIR);
      expect(baseCell(1, seed, 4, -1, 4)).toBe(R_BEDROCK);
      expect(baseCell(1, seed, 4, REALM_H, 4)).toBe(R_AIR);
    }
  });
  it('one small surface lava pool lies past the lava-free radius (L6); the spawn is free, flat and cool', () => {
    for (const seed of [3, 77, 2024, 987654]) {
      const g = decodeRealm(newRealmTerrain(seed));
      let surfaceLava = 0;
      for (let z = 0; z < REALM_MAX; z++)
        for (let x = 0; x < REALM_MAX; x++) if (baseCell(1, seed, x, REALM_GROUND_Y, z) === R_AIR && baseCell(1, seed, x, REALM_GROUND_Y - 1, z) === R_LAVA) surfaceLava++;
      expect(surfaceLava).toBeGreaterThan(0);
      expect(surfaceLava).toBeLessThanOrEqual(12);
      const s = findSpawn(g);
      expect(standable(g, s.x, s.y, s.z)).toBe(true);
      expect(nearLava(g, s.x, s.y, s.z)).toBe(false);
      expect(s.y).toBe(REALM_GROUND_Y + 1);
      expect(Math.abs(s.x - (g.x0 + g.size / 2))).toBeLessThanOrEqual(3);
    }
  });
  it('lava pockets sit deep in the stone somewhere in the footprint', () => {
    let deep = 0;
    for (let y = 1; y < REALM_GROUND_Y - 2; y++) for (let z = 0; z < REALM_MAX; z++) for (let x = 0; x < REALM_MAX; x++) if (baseCell(1, 5, x, y, z) === R_LAVA) deep++;
    expect(deep).toBeGreaterThan(0);
  });
  it('refuses an unknown generator', () => {
    expect(() => baseCell(5, 1, 0, 0, 0)).toThrow(); // gen 3 = the plate (plate.ts), gen 4 = the own worlds (gen4/)
  });
});
