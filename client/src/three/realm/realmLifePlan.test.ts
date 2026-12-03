// LW1 MEADOW LIFE plan: homes from the island's pieces, near-player picking, the budget.
import { describe, expect, it } from 'vitest';
import { decodeRealm, findSpawn, newRealm, realmPiecesStanding } from '@pixel-hotel/shared';
import { LIFE_BUDGET, LIFE_MAX, LIFE_NEAR_R, lifeCost, lifeHomes, lifePlan, pickNear, waterHomes } from './realmLifePlan.ts';

const SEEDS = [1, 7, 42, 4242, 90001, 123456];

describe('LW1 meadow life plan', () => {
  it('homes are the same for a seed and empty on a land without pieces', () => {
    for (const seed of SEEDS.slice(0, 3)) {
      const a = lifeHomes(realmPiecesStanding(decodeRealm(newRealm(seed, undefined, 2))));
      const b = lifeHomes(realmPiecesStanding(decodeRealm(newRealm(seed, undefined, 2))));
      expect(a).toEqual(b);
      expect(a.patches.length).toBeGreaterThan(0);
      expect(a.patches.length).toBeLessThanOrEqual(6); // gen 2 places at most 6 flower patches
      // NOTE 4 Dec (fixed): reeds now stand on every seed (shared pond.ts pondBaseCell, LW7 reeds fix; fast-check test in shared); the water scan still covers the pond.
    }
    expect(lifeHomes([])).toEqual({ patches: [], reeds: [] });
    expect(lifeHomes(realmPiecesStanding(decodeRealm(newRealm(42, undefined, 1))))).toEqual({ patches: [], reeds: [] });
  });

  it('flower cells of one patch become one home at their centre', () => {
    const cells = [
      [10, 10],
      [11, 10],
      [9, 11],
      [10, 12],
    ].map(([x, z]) => ({ kind: 'flowers_red', x: x!, z: z!, y: 5 }));
    const far = { kind: 'flowers_white', x: 40, z: 40, y: 6 };
    const h = lifeHomes([...cells, far, { kind: 'lantern_post', x: 0, z: 0, y: 5 }, { kind: 'reeds', x: 3, z: 4, y: 2 }]);
    expect(h.patches).toHaveLength(2);
    expect(h.patches[0]).toMatchObject({ x: 10.5, z: 11.25, y: 5 });
    expect(h.reeds).toHaveLength(1);
    expect(h.reeds[0]).toMatchObject({ x: 3.5, z: 4.5 });
    expect(h.reeds[0]!.y).toBeCloseTo(2.8);
  });

  it('picks only homes near the avatar, nearest first, stable', () => {
    const homes = [
      { x: 30, y: 1, z: 0, k: 0.1 },
      { x: 3, y: 1, z: 0, k: 0.2 },
      { x: 0, y: 1, z: 3, k: 0.3 },
      { x: 1, y: 1, z: 1, k: 0.4 },
    ];
    expect(pickNear(homes, 0, 0, 10).map((h) => h.k)).toEqual([0.4, 0.3, 0.2]); // (0, 3) before (3, 0): equal distance, smaller x first
    expect(pickNear(homes, 0, 0, 1)).toHaveLength(1);
    expect(pickNear(homes, 100, 100, 10)).toEqual([]);
  });

  it('day = butterflies + dragonflies, night = fireflies only, never over LIFE_MAX or the budget', () => {
    for (const seed of SEEDS) {
      const g = decodeRealm(newRealm(seed, undefined, 2));
      const homes = lifeHomes(realmPiecesStanding(g));
      // Walk over the island: every plan stays under the caps and the budget.
      for (let z = g.z0 + 4; z < g.z0 + g.size; z += 23)
        for (let x = g.x0 + 4; x < g.x0 + g.size; x += 23) {
          const wet = waterHomes(g, x, z);
          for (const night of [false, true]) {
            const p = lifePlan(homes, wet, x + 0.5, z + 0.5, night);
            expect(p.butterflies.length).toBeLessThanOrEqual(LIFE_MAX.butterflies);
            expect(p.dragonflies.length).toBeLessThanOrEqual(LIFE_MAX.dragonflies);
            expect(p.fireflies.length).toBeLessThanOrEqual(LIFE_MAX.fireflies);
            if (night) expect(p.butterflies.length + p.dragonflies.length).toBe(0);
            else expect(p.fireflies).toHaveLength(0);
            for (const h of [...p.butterflies, ...p.dragonflies, ...p.fireflies]) expect(Math.hypot(h.x - x - 0.5, h.z - z - 0.5)).toBeLessThanOrEqual(LIFE_NEAR_R + 1);
            const c = lifeCost(p);
            expect(c.calls).toBeLessThanOrEqual(LIFE_BUDGET.calls);
            expect(c.tris).toBeLessThanOrEqual(LIFE_BUDGET.tris);
          }
        }
    }
  });

  it('the worst plan (every cap full) is still inside the budget', () => {
    const h = { x: 0, y: 0, z: 0, k: 0 };
    const day = { butterflies: Array(LIFE_MAX.butterflies).fill(h), dragonflies: Array(LIFE_MAX.dragonflies).fill(h), fireflies: [] };
    const night = { butterflies: [], dragonflies: [], fireflies: Array(LIFE_MAX.fireflies).fill(h) };
    for (const p of [day, night]) {
      expect(lifeCost(p).calls).toBeLessThanOrEqual(LIFE_BUDGET.calls);
      expect(lifeCost(p).tris).toBeLessThanOrEqual(LIFE_BUDGET.tris);
    }
  });

  it('at the doorstep (the spawn) something flies by day and by night', () => {
    for (const seed of SEEDS) {
      const g = decodeRealm(newRealm(seed, undefined, 2));
      const s = findSpawn(g);
      const homes = lifeHomes(realmPiecesStanding(g));
      const wet = waterHomes(g, s.x, s.z);
      const day = lifePlan(homes, wet, s.x + 0.5, s.z + 0.5, false);
      const night = lifePlan(homes, wet, s.x + 0.5, s.z + 0.5, true);
      expect(day.butterflies.length + day.dragonflies.length, `seed ${seed} day`).toBeGreaterThan(0);
      expect(night.fireflies.length, `seed ${seed} night`).toBeGreaterThan(0);
    }
  });

  it('water homes: open water surfaces and dry banks beside water, none far away', () => {
    const g = decodeRealm(newRealm(4242, undefined, 2));
    const s = findSpawn(g);
    const w = waterHomes(g, s.x, s.z);
    expect(w.water.length + w.banks.length).toBeGreaterThan(0);
    for (const h of [...w.water, ...w.banks]) expect(Math.hypot(h.x - s.x - 0.5, h.z - s.z - 0.5)).toBeLessThanOrEqual(LIFE_NEAR_R + 1.5);
    expect(waterHomes(g, s.x, s.z)).toEqual(w);
  });
});
