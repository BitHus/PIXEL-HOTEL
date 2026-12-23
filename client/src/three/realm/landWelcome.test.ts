// WARM LAND 23 DEC: the way lantern, the path stones and the calm middle are decor that never touches what a player made.
import { decodeRealm, getCell, groundAt, meadowPieces, newRealmTerrain, R_AIR, R_GRASS, type RealmGrid, tavernPlot, world2 } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { LAMP_TRIS, lampGeometry } from './landLamp3d.ts';
import { landPathSegs } from './landPath.ts';
import { calmMeadow, lampSpot, lampStands, pathDistance, pathStones } from './landWelcome.ts';

const none = { plants: {}, trees: {} };
const land = (seed: number): RealmGrid => decodeRealm(newRealmTerrain(seed, undefined, 2));
const seeds = [1, 7, 42, 99, 1234, 5678, 90210, 777];

describe('way lantern', () => {
  it('stands near the arrival point on every seed, off the path, on flat ground, never on a diagonal when there is room', () => {
    let found = 0;
    for (const seed of Array.from({ length: 60 }, (_, i) => i * 7919 + 3)) {
      const l = { gen: 2, seed, size: 96 };
      const at = lampSpot(l, []);
      if (!at) continue;
      found++;
      const door = tavernPlot(l).door;
      expect(Math.max(Math.abs(at.x - door.x), Math.abs(at.z - door.z))).toBeLessThanOrEqual(4);
      expect(pathDistance(landPathSegs(l), at.x, at.z)).toBeGreaterThanOrEqual(1.35);
    }
    expect(found).toBeGreaterThan(54);
  });
  it('hides when the player builds, digs or plants on its cells, and does not jump elsewhere', () => {
    const g = land(7);
    const at = lampSpot(g, [])!;
    expect(lampStands(g, none, at)).toBe(true);
    expect(lampStands(g, { plants: { [`${at.x},${at.y - 1},${at.z}`]: {} as never }, trees: {} }, at)).toBe(false);
    const i = world2(7);
    expect(i.top[at.z * i.w + at.x]).toBe(at.y - 1);
    expect(lampSpot(g, [])).toEqual(at);
  });
  it('stays in its triangle budget and stands on the ground', () => {
    for (const snow of [false, true]) {
      const g = lampGeometry(snow);
      const tris = (g.body.getAttribute('position').count + g.glass.getAttribute('position').count) / 3;
      expect(tris).toBeLessThanOrEqual(LAMP_TRIS);
      g.body.computeBoundingBox();
      expect(g.body.boundingBox!.min.y).toBeLessThanOrEqual(0.01);
      expect(g.body.boundingBox!.max.y).toBeLessThan(3.8);
    }
  });
  it('gen 1 and plate lands get none', () => {
    expect(lampSpot({ gen: 1, seed: 1, size: 24 }, [])).toBeNull();
    expect(lampSpot({ gen: 3, seed: 1, size: 24 }, [])).toBeNull();
  });
});

describe('path stones and calm middle', () => {
  it('stones lie on free seeded grass beside the path, one in a cell, few enough', () => {
    for (const seed of seeds) {
      const g = land(seed);
      const list = pathStones(g, none, []);
      const segs = landPathSegs(g);
      expect(list.length).toBeGreaterThan(3);
      expect(list.length).toBeLessThan(60);
      expect(new Set(list.map((p) => `${p.x},${p.z}`)).size).toBe(list.length);
      for (const p of list) {
        expect(p.y - 1).toBe(groundAt(2, seed, p.x, p.z));
        expect(getCell(g, p.x, p.y - 1, p.z)).toBe(R_GRASS);
        expect(getCell(g, p.x, p.y, p.z)).toBe(R_AIR);
        expect(pathDistance(segs, p.x + 0.5, p.z + 0.5)).toBeGreaterThanOrEqual(0.95);
      }
    }
  });
  it('thins the meadow and never adds to it', () => {
    let all = 0;
    let kept = 0;
    for (const seed of seeds) {
      const g = land(seed);
      const m = meadowPieces(g, none, []);
      const c = calmMeadow(g, m);
      expect(c.every((p) => m.includes(p))).toBe(true);
      all += m.length;
      kept += c.length;
    }
    expect(kept).toBeLessThan(all * 0.8);
  });
});
