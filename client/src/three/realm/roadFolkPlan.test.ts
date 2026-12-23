// LW9 guests on the path + road folk: the pure plan (who, where, when), on real gen 2 lands.
import { AWAY_ORDERS_MAX, decodeRealm, inPlot, newRealm, R_STONE, type RealmGrid, realmRoadWorld } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { BOX_TRIS } from './boxBatch.ts';
import {
  anglerStopOf, BOX_FIGURE_PARTS, BOX_FIGURE_PARTS_HAT, boxFigureParts, carterStopOf, CART_PARTS, ROAD_BUDGET, ROAD_FULL_KEEP_R, ROAD_FULL_R, ROAD_GROUP_GAP, ROAD_MIN_LEN, ROAD_PARTS_MAX, ROAD_STILL_STEP_MS,
  ROAD_WALK_MAX_MS, ROAD_WALK_SPEED, ROAD_WALKERS_MAX, roadAt, roadBoxTris, roadFolkIdle, roadFolkLineIndex, roadFolkOf, roadFullPick, roadGroupLook, roadLandOf, roadRouteOf, roadWalkersOf, roadWalkMs, type RoadTavern,
} from './roadFolkPlan.ts';

const SEEDS = [1, 2, 3, 7, 42, 99, 4242, 31337];
const landOf = (seed: number): { g: RealmGrid; w: ReturnType<typeof realmRoadWorld> } => {
  const g = decodeRealm(newRealm(seed, undefined, 2));
  return { g, w: realmRoadWorld(g.seed) };
};
const setCell = (g: RealmGrid, x: number, y: number, z: number, v: number): void => {
  g.cells[(y * g.d + z) * g.w + x] = v;
};
const open = (inMs: number, nextId = -5, room = 3): RoadTavern => ({ open: true, arrival: { inMs, nextId }, room });
const SIZE = { hipY: 0.3, legX: 0.105, legW: 0.17, torsoW: 0.47, torsoH: 0.35, torsoD: 0.33, headW: 0.74, headH: 0.58, headD: 0.6, armX: 0.27, armW: 0.14, upper: 0.14, fore: 0.11 };
const LOOK = { skin: 'tan', top: 'green', legs: 'walnut', shoes: 'outline', hat: 'gold' } as const;

describe('LW9 the road', () => {
  it('runs on path columns with room to stand, in 1-column steps of at most 1 block, and ends at the door', () => {
    for (const seed of SEEDS) {
      const { g, w } = landOf(seed);
      const land = roadLandOf(g);
      const r = roadRouteOf(w, land)!;
      expect(r, `seed ${seed}`).not.toBeNull();
      expect(roadRouteOf(w, land)).toEqual(r);
      expect(r.len).toBeGreaterThanOrEqual(ROAD_MIN_LEN);
      const last = r.pts[r.pts.length - 1]!;
      expect([Math.floor(last.x), Math.floor(last.z)]).toEqual([w.door.x, w.door.z]);
      r.pts.forEach((p, i) => {
        const x = Math.floor(p.x);
        const z = Math.floor(p.z);
        expect(w.path[z * w.w + x], `seed ${seed} point ${i}`).toBeGreaterThan(0);
        expect(land(x, z).stand).toBe(p.y);
        expect(inPlot(w.tavern, x, z)).toBe(false);
        const q = r.pts[i + 1];
        if (q) {
          expect(Math.abs(q.x - p.x) + Math.abs(q.z - p.z)).toBe(1);
          expect(Math.abs(q.y - p.y)).toBeLessThanOrEqual(1);
        }
      });
    }
  });

  it('a block the player builds on the road cuts it: nobody ever walks through a block', () => {
    const { g, w } = landOf(42);
    const whole = roadRouteOf(w, roadLandOf(g))!;
    // Wall the road off across its whole width, 4 columns out from the door.
    const cut = whole.pts[whole.pts.length - 5]!;
    for (let dz = -3; dz <= 3; dz++)
      for (let dx = -3; dx <= 3; dx++) {
        const x = Math.floor(cut.x) + dx;
        const z = Math.floor(cut.z) + dz;
        if (Math.abs(dx) + Math.abs(dz) >= 3 && w.path[z * w.w + x]) {
          setCell(g, x, cut.y, z, R_STONE);
          setCell(g, x, cut.y + 1, z, R_STONE);
        }
      }
    const land = roadLandOf(g);
    const r = roadRouteOf(w, land);
    if (r) for (const p of r.pts) expect(land(Math.floor(p.x), Math.floor(p.z)).stand).toBe(p.y);
    else expect(roadWalkersOf(g.seed, r, open(1000), false)).toEqual([]);
    // The door itself walled in: no road at all.
    const g2 = landOf(42).g;
    // (one block is a step up; two make a wall no walker climbs)
    for (const up of [0, 1]) setCell(g2, w.door.x, whole.pts[whole.pts.length - 1]!.y + up, w.door.z, R_STONE);
    expect(roadRouteOf(w, roadLandOf(g2))).toBeNull();
  });
});

describe('LW9 walkers', () => {
  const { g, w } = landOf(4242);
  const land = roadLandOf(g);
  const route = roadRouteOf(w, land)!;

  it('are a picture of the guest timer: same input = same walkers, the last one is time x speed from the door', () => {
    for (const inMs of [0, 1, 800, 3000, 9000, 15000, roadWalkMs(route)]) {
      const a = roadWalkersOf(g.seed, route, open(inMs), false);
      expect(roadWalkersOf(g.seed, route, open(inMs), false)).toEqual(a);
      expect(a.length).toBeLessThanOrEqual(ROAD_WALKERS_MAX);
      for (const k of a) {
        expect(k.dist).toBeGreaterThan(0);
        expect(k.dist).toBeLessThanOrEqual((inMs / 1000) * ROAD_WALK_SPEED + 1e-9);
        // On the road: between two route columns, never inside a block.
        expect(w.path[Math.floor(k.z) * w.w + Math.floor(k.x)]).toBeGreaterThan(0);
        expect(land(Math.floor(k.x), Math.floor(k.z)).stand).toBeGreaterThan(0);
        expect(Math.abs(k.y - land(Math.floor(k.x), Math.floor(k.z)).stand)).toBeLessThanOrEqual(1);
      }
    }
    // Everybody is inside when the timer fires, and nobody shows before the walk time.
    expect(roadWalkersOf(g.seed, route, open(0), false)).toEqual([]);
    expect(roadWalkersOf(g.seed, route, open(roadWalkMs(route) + 1), false)).toEqual([]);
    expect(roadWalkMs(route)).toBeLessThanOrEqual(ROAD_WALK_MAX_MS);
  });

  it('caps: never more than 3, never more than the free places, the ids are the next guest ids, groups keep their gap', () => {
    const sizes = new Set<number>();
    for (let id = -1; id > -400; id--) {
      const n = roadGroupLook(g.seed, id);
      sizes.add(n);
      const a = roadWalkersOf(g.seed, route, open(8000, id, 8), false);
      expect(a.length).toBe(Math.min(n, ROAD_WALKERS_MAX));
      expect(a.map((k) => k.id)).toEqual(a.map((_, i) => id - i));
      for (let i = 1; i < a.length; i++) expect(a[i]!.dist - a[i - 1]!.dist).toBeCloseTo(ROAD_GROUP_GAP, 6);
      expect(roadWalkersOf(g.seed, route, open(8000, id, 1), false).length).toBe(1);
    }
    expect([...sizes].sort()).toEqual([1, 2, 3, 4]);
    expect(AWAY_ORDERS_MAX).toBeLessThanOrEqual(ROAD_WALKERS_MAX);
  });

  it('nobody walks when the sign says closed, the house is full, the timer is unknown or there is no road', () => {
    expect(roadWalkersOf(g.seed, route, { ...open(5000), open: false }, false)).toEqual([]);
    expect(roadWalkersOf(g.seed, route, open(5000, -5, 0), false)).toEqual([]);
    expect(roadWalkersOf(g.seed, route, { open: true, arrival: null, room: 3 }, false)).toEqual([]);
    expect(roadWalkersOf(g.seed, null, open(5000), false)).toEqual([]);
  });

  it('reduced motion: walkers stand at whole steps of the road (the same place for 5 s), never walking', () => {
    const a = roadWalkersOf(g.seed, route, open(7400), true);
    const b = roadWalkersOf(g.seed, route, open(5100), true);
    expect(a.length).toBeGreaterThan(0);
    expect(a).toEqual(b);
    expect(a.every((k) => !k.walking)).toBe(true);
    expect(a[a.length - 1]!.dist).toBeCloseTo(((2 * ROAD_STILL_STEP_MS) / 1000) * ROAD_WALK_SPEED, 6);
  });

  it('roadAt walks toward the door', () => {
    const far = roadAt(route, 10);
    const near = roadAt(route, 9.5);
    const door = route.pts[route.pts.length - 1]!;
    expect(roadAt(route, 0)).toMatchObject({ x: door.x, z: door.z });
    expect(Math.hypot(near.x - far.x, near.z - far.z)).toBeCloseTo(0.5, 6);
    expect(Math.sin(far.yaw) * (near.x - far.x) + Math.cos(far.yaw) * (near.z - far.z)).toBeGreaterThan(0);
  });
});

describe('LW9 road folk', () => {
  it('a carter with his cart off the road and an angler by the water, fixed per land, never in a block, a plot or on the path', () => {
    for (const seed of SEEDS) {
      const { g, w } = landOf(seed);
      const land = roadLandOf(g);
      const route = roadRouteOf(w, land);
      const folk = roadFolkOf(w, land, route);
      expect(roadFolkOf(w, land, route)).toEqual(folk);
      expect(folk.map((f) => f.kind), `seed ${seed}`).toEqual(['carter', 'angler']);
      const [carter, angler] = folk as [(typeof folk)[0], (typeof folk)[0]];
      for (const p of [carter, carter.cart!]) {
        const x = Math.floor(p.x);
        const z = Math.floor(p.z);
        expect(land(x, z).stand).toBe(p.y);
        expect(w.path[z * w.w + x]).toBe(0);
        for (const plot of [w.tavern, w.pond, w.field, w.shaft]) expect(inPlot(plot, x, z)).toBe(false);
      }
      // He faces a path column right beside him.
      const fx = Math.floor(carter.x) + Math.round(Math.sin(carter.yaw));
      const fz = Math.floor(carter.z) + Math.round(Math.cos(carter.yaw));
      expect(w.path[fz * w.w + fx]).toBeGreaterThan(0);
      expect(land(Math.floor(angler.x), Math.floor(angler.z)).stand).toBe(angler.y);
      // The angler looks at water within 4 columns ahead.
      let wet = false;
      for (let k = 1; k <= 4; k++) wet ||= land(Math.floor(angler.x) + Math.round(Math.sin(angler.yaw)) * k, Math.floor(angler.z) + Math.round(Math.cos(angler.yaw)) * k).wet;
      expect(wet, `seed ${seed} angler`).toBe(true);
    }
  });

  it('a block built on a stop moves the carter (or hides him): never inside the claim\'s blocks', () => {
    const { g, w } = landOf(1);
    const before = carterStopOf(w, roadLandOf(g), roadRouteOf(w, roadLandOf(g)))!;
    setCell(g, Math.floor(before.x), before.y, Math.floor(before.z), R_STONE);
    const land = roadLandOf(g);
    const after = carterStopOf(w, land, roadRouteOf(w, land));
    if (after) {
      expect([after.x, after.z]).not.toEqual([before.x, before.z]);
      expect(land(Math.floor(after.x), Math.floor(after.z)).stand).toBe(after.y);
      expect(land(Math.floor(after.cart!.x), Math.floor(after.cart!.z)).stand).toBe(after.cart!.y);
    }
    // The dock gone: the angler still stands on dry land by water, or is not drawn.
    const a = anglerStopOf({ ...w, sites: w.sites.filter((s) => s.kind !== 'dock') }, land);
    if (a) expect(land(Math.floor(a.x), Math.floor(a.z)).stand).toBe(a.y);
  });

  it('lines rotate (never the same twice in a row), the idle loop is tiny and stops under reduced motion', () => {
    for (let tap = 0; tap < 6; tap++) {
      const a = roadFolkLineIndex(7, 'carter', 100, tap, 5);
      expect(a).toBeGreaterThanOrEqual(0);
      expect(a).toBeLessThan(5);
      expect(roadFolkLineIndex(7, 'carter', 100, tap + 1, 5)).not.toBe(a);
    }
    expect(roadFolkLineIndex(7, 'angler', 100, 3, 1)).toBe(0);
    expect(roadFolkIdle('angler', 12.3, true)).toEqual({ bob: 0, turn: 0, rod: 0 });
    for (let t = 0; t < 20; t += 0.37) {
      const i = roadFolkIdle('carter', t, false);
      expect(Math.abs(i.bob)).toBeLessThan(0.02);
      expect(Math.abs(i.turn)).toBeLessThan(0.2);
    }
  });
});

describe('LW9 figures and budget', () => {
  it('a low-detail figure is 6 boxes (7 with a hat), feet on the ground, in the look\'s colours', () => {
    const bare = boxFigureParts(SIZE, { ...LOOK, hat: null });
    const hat = boxFigureParts(SIZE, LOOK, 0.5, 0.01, 0.1);
    expect(bare.length).toBe(BOX_FIGURE_PARTS);
    expect(hat.length).toBe(BOX_FIGURE_PARTS_HAT);
    expect(Math.min(...bare.map((p) => p.y - p.sy / 2))).toBeGreaterThanOrEqual(0);
    expect(Math.max(...hat.map((p) => p.y + p.sy / 2))).toBeLessThan(1.6);
    expect(new Set(bare.map((p) => p.pal))).toEqual(new Set(['tan', 'green', 'walnut']));
  });

  it('box parts: no draw call of their own, the worst case counted', () => {
    expect(ROAD_BUDGET.calls).toBe(0);
    expect(ROAD_PARTS_MAX).toBe(5 * BOX_FIGURE_PARTS_HAT + CART_PARTS.length + 2);
    expect(ROAD_BUDGET.tris).toBe(ROAD_PARTS_MAX * BOX_TRIS);
    expect(ROAD_BUDGET.tris).toBeLessThanOrEqual(600);
    expect(roadBoxTris(3, 2)).toBe(ROAD_BUDGET.tris);
    expect(roadBoxTris(0, 0)).toBe(0);
  });

  it('full figures: only the nearest few in range, sticky at the edge', () => {
    const figs = [
      { key: 'a', d: 4 },
      { key: 'b', d: 6 },
      { key: 'c', d: ROAD_FULL_R + 1 },
      { key: 'd', d: 30 },
    ];
    expect([...roadFullPick(figs, new Set(), 1)]).toEqual(['a']);
    expect([...roadFullPick(figs, new Set(), 3)].sort()).toEqual(['a', 'b']);
    expect([...roadFullPick(figs, new Set(['c']), 3)].sort()).toEqual(['a', 'b', 'c']);
    expect(ROAD_FULL_KEEP_R).toBeGreaterThan(ROAD_FULL_R);
    expect([...roadFullPick(figs, new Set(['b']), 1)]).toEqual(['b']);
    expect(roadFullPick(figs, new Set(), 0).size).toBe(0);
  });
});
