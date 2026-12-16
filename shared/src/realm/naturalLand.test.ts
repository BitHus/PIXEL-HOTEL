import { describe, expect, it } from 'vitest';
import { chunkOf, decodeRealm, storeChunk } from './codec.ts';
import { world2 } from './gen2/world.ts';
import { getCell, kindIndex, R2_BRICK, R2_COBBLE, R2_FENCE, R2_PATH, R2_PLANKS, R2_THATCH, R2_TILLED, R_AIR, R_GRASS, R_LAVA, R_STONE, R_WATER, setCell } from './grid.ts';
import { naturalLand } from './naturalLand.ts';
import { newRealm } from './state.ts';
import { findSpawn } from './terrain.ts';

describe('natural personal island', () => {
  it('clears only artificial stamps and keeps the safe arrival, boulders and water after saving', () => {
    for (const seed of [7, 31337, 5150]) {
      const realm = newRealm(seed, undefined, 2);
      const before = decodeRealm(realm);
      const next = naturalLand(realm);
      const after = decodeRealm(next);
      expect(realm.chunks).toEqual({});
      expect(findSpawn(after)).toEqual(findSpawn(before));
      const { x, y, z } = findSpawn(after);
      expect(getCell(after, x, y - 1, z)).toBe(R_GRASS);
      for (const k of [R2_BRICK, R2_COBBLE, R2_FENCE, R2_PATH, R2_PLANKS, R2_THATCH, R2_TILLED]) expect(after.cells.includes(k)).toBe(false);
      for (const k of [R_LAVA, R_WATER]) expect(after.cells.filter(v => v === k)).toEqual(before.cells.filter(v => v === k));
      const w = world2(seed);
      const rocks = [...w.over].filter(([i, k]) => k === R_STONE && !w.sites.some(({ plot: p }) => {
        const x = i % w.w, z = Math.floor(i / w.w) % w.d;
        return x >= p.x0 && x < p.x0 + p.w && z >= p.z0 && z < p.z0 + p.d;
      }));
      expect(rocks.length).toBeGreaterThan(0);
      expect(rocks.every(([i]) => after.cells[i] === R_STONE)).toBe(true);
      expect(naturalLand(next)).toBe(next);
    }
  });

  it('preserves a player block, an excavated path and a crop with its seeded bed', () => {
    const r = newRealm(5150, undefined, 2);
    const g = decodeRealm(r);
    const w = world2(r.seed);
    const edit = (kind: number, offset: number, value: number) => {
      const i = w.topKind.indexOf(kind);
      const x = i % w.w, z = Math.floor(i / w.w), y = w.top[i]! + offset;
      setCell(g, x, y, z, value);
      const { cx, cz } = chunkOf(x, z);
      storeChunk(r, g, cx, cz);
      return { x, y, z };
    };
    const brick = kindIndex(g, 'brick');
    const build = edit(R2_COBBLE, 1, brick);
    const hole = edit(R2_PATH, 0, R_AIR);
    const i = w.topKind.indexOf(R2_TILLED);
    const x = i % w.w, z = Math.floor(i / w.w), y = w.top[i]!;
    r.plants[`${x},${y},${z}`] = { seed: 'turnip_seed', plantedAt: 1, readyAt: 2 };
    const next = naturalLand(r);
    const after = decodeRealm(next);
    expect(getCell(after, build.x, build.y, build.z)).toBe(brick);
    expect(getCell(after, build.x, build.y - 1, build.z)).toBe(R2_COBBLE);
    expect(getCell(after, hole.x, hole.y, hole.z)).toBe(R_AIR);
    expect(getCell(after, x, y, z)).toBe(R2_TILLED);
    expect(next.plants).toEqual(r.plants);
  });

  it('leaves other generator versions alone', () => {
    for (const gen of [1, 3]) {
      const r = newRealm(3, undefined, gen);
      expect(naturalLand(r)).toBe(r);
    }
  });
});
