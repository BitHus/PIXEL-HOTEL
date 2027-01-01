import { describe, expect, it } from 'vitest';
import { BUILD_CELL } from './config.ts';
import { WOODS_CAST_REACH_PX, WOODS_REACH_PX } from './config/woods.ts';
import { castSpots, isWaterCell, treeStand, TREE_COUNT } from './lakeLayout.ts';
import { cellAt, findPath, isCellFree } from './nav.ts';
import { buildWalkGrid } from './navHeights.ts';
import { liveSpaceDef, liveWalk } from './net/liveSpace.ts';
import { parkSeatPx, parkSeats } from './parkSeats.ts';
import { createRoom, rectsOverlap } from './room.ts';
import { onParkGate, parkArrival } from './townPark.ts';
import { woodsCast, woodsStands, woodsWaterAt } from './woods.ts';
import {
  inPondCell, isParkRoom, lineDistTo, pathDist, WOODS_PATHS, PARK_RESTS, parkRoom, pondRoom, parkWirePoint, riverEdge, riverMid, WOODS, WOODS_NODES, woodsArrival, woodsBlocked, woodsBridge, woodsCell,
  woodsExitRect, woodsGateAt, WOODS_WAYS, woodsWayAt, woodsWayRect,
} from './woodsLayout.ts';

const saved = createRoom(0, 'lakeside', 1, 0);
const park = parkRoom(saved);
const grid = buildWalkGrid(park, []);
const from = woodsArrival();
const px = (c: number, r: number) => ({ x: (c + 0.5) * BUILD_CELL, y: (r + 0.5) * BUILD_CELL });
const reach = (p: { x: number; y: number }) => {
  const c = cellAt(grid, p);
  return isCellFree(grid, c.c, c.r) && findPath(grid, from, p) !== null;
};

/** Every id the woodland ever put in a save (GameState.woods): they stay for ever, whatever moves. */
const SAVED_IDS = ['t19_28', 't29_28', 't20_34', 't28_34', 't16_32', 't8_31', 't7_28', 't33_33', 't36_27', 't42_27', 't41_33', 't20_9', 't21_5', 't28_6', 't29_10', 't14_13', 't6_12', 't12_6', 't34_14', 't36_7', 't43_13', 't17_7', 'r38_7', 'r41_6', 'r43_9', 'r41_12', 'r36_13', 'r44_31', 'p7_8', 'p9_6', 'p12_13', 'p8_13', 'p24_5', 'p27_11', 'p22_12', 'p21_26', 'p30_30', 'p12_31', 'p38_33', 'p39_26', 'p18_15', 'p30_19'];

describe('the town park and its wood are one place', () => {
  it('shows the saved lakeside room wide and never changes the saved one', () => {
    expect(saved).toEqual(createRoom(0, 'lakeside', 1, 0));
    expect([saved.w, saved.h]).toEqual([WOODS.pond.w * BUILD_CELL, WOODS.pond.h * BUILD_CELL]);
    expect(isParkRoom(park)).toBe(true);
    expect([park.kind, park.id, park.w, park.h]).toEqual(['lakeside', saved.id, WOODS.w * BUILD_CELL, WOODS.h * BUILD_CELL]);
    expect(pondRoom(park)).toEqual({ ...saved, shape: 'lakeside' });
    const inn = createRoom(1, 'shop', 1, 0);
    expect(parkRoom(inn)).toBe(inn);
  });

  it('keeps every id a save may hold', () => {
    expect(WOODS_NODES.map((n) => n.id).sort()).toEqual([...SAVED_IDS].sort());
  });

  it('puts every thing on its own cell, off the gates, the seats and the pond garden', () => {
    const cells = new Set<string>();
    for (const n of WOODS_NODES) {
      const [c, r] = [Math.floor(n.x / BUILD_CELL), Math.floor(n.y / BUILD_CELL)];
      expect(cells.has(`${c},${r}`), n.id).toBe(false);
      cells.add(`${c},${r}`);
      expect(inPondCell(c, r), n.id).toBe(false);
      expect(['open', 'forest'], n.id).toContain(woodsCell(c, r));
      if (n.forage === 'mint') expect(riverEdge(c + 0.5, r + 0.5)).toBeLessThan(1);
      if (n.kind === 'patch') expect(woodsBlocked(c, r), n.id).toBe(false);
      const cell = { x: c * BUILD_CELL, y: r * BUILD_CELL, w: BUILD_CELL, h: BUILD_CELL };
      for (const g of ['town', 'land'] as const) expect(rectsOverlap(cell, woodsExitRect(g)), n.id).toBe(false);
      for (const b of PARK_RESTS) expect(Math.hypot(b.x - n.x / BUILD_CELL, b.z - n.y / BUILD_CELL), n.id).toBeGreaterThan(0.9);
    }
  });

  it('reaches everything on foot: trees, rocks, patches, the pond, its trees and seats, the logs, the landmarks', () => {
    for (const n of WOODS_NODES) {
      const ok = woodsStands(n, from).filter(reach);
      expect(ok.length, n.id).toBeGreaterThan(0);
      expect(Math.hypot(ok[0]!.x - n.x, ok[0]!.y - n.y)).toBeLessThanOrEqual(WOODS_REACH_PX);
    }
    for (let i = 0; i < TREE_COUNT; i++) expect(reach(treeStand(i)), `pond tree ${i}`).toBe(true);
    for (const s of parkSeats(WOODS.pond.w, WOODS.pond.h)) expect(reach({ x: s.stand.x * BUILD_CELL, y: s.stand.z * BUILD_CELL }), `bench ${s.bench}`).toBe(true);
    for (const b of PARK_RESTS) for (const s of b.seats) expect(reach({ x: s.stand.x * BUILD_CELL, y: s.stand.z * BUILD_CELL }), `rest ${b.x},${b.z}`).toBe(true);
    for (const p of [WOODS.gazebo, WOODS.glade, WOODS.ball, { x: WOODS.crooked.x, y: WOODS.crooked.y - 1.5 }, { x: WOODS.fire.x + 1.2, y: WOODS.fire.y }]) expect(reach({ x: p.x * BUILD_CELL, y: p.y * BUILD_CELL })).toBe(true);
  });

  it('walks to both roads out; you never arrive on one, and the town gate is the park gate', () => {
    for (const g of ['town', 'land'] as const) {
      const r = woodsExitRect(g);
      const mid = { x: r.x + r.w / 2, y: r.y + r.h / 2 };
      expect(reach(mid), g).toBe(true);
      expect(woodsGateAt(woodsArrival(g), 16), g).toBeNull();
      expect(woodsGateAt(mid)).toBe(g);
      expect(onParkGate(park, mid)).toBe(g === 'town');
    }
    expect(parkArrival(park)).toEqual(woodsArrival('town'));
  });

  it('walks to the doors of the mine and the crypt, from town and from the land; their rock is solid (owner 30 Dec)', () => {
    for (const w of WOODS_WAYS) {
      const r = woodsWayRect(w);
      for (let x = r.x + BUILD_CELL / 2; x < r.x + r.w; x += BUILD_CELL) {
        const p = { x, y: r.y + r.h / 2 };
        expect(reach(p), w).toBe(true);
        expect(findPath(grid, woodsArrival('land'), p), w).not.toBeNull();
        expect(woodsWayAt(p)).toBe(w);
        expect(woodsBlocked(Math.floor(x / BUILD_CELL), WOODS.ways[w].r - 1), w).toBe(true);
      }
      expect(woodsWayAt({ x: r.x - BUILD_CELL, y: r.y })).toBeNull();
      expect(woodsGateAt({ x: r.x + r.w / 2, y: r.y + r.h / 2 }, 24)).toBeNull();
    }
    for (const g of ['town', 'land'] as const) expect(woodsWayAt(woodsArrival(g))).toBeNull();
  });

  it('crosses the river only by the bridge', () => {
    const b = woodsBridge();
    const path = findPath(grid, from, px(24, 43))!;
    const mid = riverMid(25.5) * BUILD_CELL;
    const i = path.findIndex((p) => p.y >= mid);
    const [a, z] = [path[i - 1]!, path[i]!];
    const x = a.x + ((z.x - a.x) * (mid - a.y)) / (z.y - a.y || 1);
    expect(x).toBeGreaterThan(b.c * BUILD_CELL);
    expect(x).toBeLessThan((b.c + b.w) * BUILD_CELL);
  });

  it('casts into the river from a bank; the pond keeps its own casts, all at the pond', () => {
    const water = { x: 11 * BUILD_CELL, y: 31.5 * BUILD_CELL };
    expect(woodsWaterAt(water)).toBe(true);
    const cast = woodsCast({ x: 11 * BUILD_CELL, y: 39.5 * BUILD_CELL }, water, WOODS_CAST_REACH_PX)!;
    expect(reach(cast.spot)).toBe(true);
    expect(woodsWaterAt(cast.spot)).toBe(false);
    expect(woodsCast(from, { x: from.x, y: from.y }, WOODS_CAST_REACH_PX)).toBeNull();
    for (let r = 0; r < WOODS.pond.h; r++) for (let c = 0; c < WOODS.pond.w; c++) if (isWaterCell(c, r)) expect(woodsWaterAt(px(c, r))).toBe(false);
    const spots = castSpots(grid);
    expect(spots.length).toBeGreaterThan(10);
    for (const s of spots) expect(s.x < WOODS.pond.w * BUILD_CELL && s.y < WOODS.pond.h * BUILD_CELL).toBe(true);
  });

  it('online: walks reach both doorsteps exactly, with the original pond seats still in place', () => {
    const def = liveSpaceDef('park')!;
    expect(def.room).toEqual(park);
    expect(def.arrival).toEqual(from);
    expect(def.seats).toEqual(parkSeats(WOODS.pond.w, WOODS.pond.h).map(parkSeatPx));
    for (const way of WOODS_WAYS) {
      const { c, r } = WOODS.ways[way];
      const door = px(c, r);
      expect(liveWalk(def, def.arrival, parkWirePoint(door, def.seats!))?.at(-1)).toEqual(door);
    }
    for (const seat of def.seats!) {
      const p = parkWirePoint(seat, def.seats!);
      expect(p).toEqual(seat.stand);
      const w = cellAt(def.grid, p);
      expect(isCellFree(def.grid, w.c, w.r)).toBe(true);
    }
  });
});

describe('the quick distance to a path (25 Dec 2026)', () => {
  /** The plain walk over every segment, as it was. */
  const plain = (lines: readonly (readonly (readonly [number, number])[])[], x: number, y: number): number => {
    let best = Infinity;
    for (const line of lines) {
      for (let i = 1; i < line.length; i++) {
        const [ax, ay] = line[i - 1]!;
        const [bx, by] = line[i]!;
        const dx = bx - ax;
        const dy = by - ay;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
        best = Math.min(best, Math.hypot(x - ax - dx * t, y - ay - dy * t));
      }
    }
    return best;
  };
  it('answers exactly what the plain walk answers, over the whole park and past its edge, in any order', () => {
    const trails = lineDistTo(WOODS.trails);
    for (let i = 0; i < 6000; i++) {
      const x = ((i * 0.754877) % 1) * (WOODS.w + 24) - 12;
      const y = ((i * 0.56984) % 1) * (WOODS.h + 24) - 12;
      expect(pathDist(x, y)).toBe(plain(WOODS_PATHS, x, y));
      expect(trails(x, y)).toBe(plain(WOODS.trails, x, y));
    }
  });
  it('knows no lines, a point line and a line of one point', () => {
    expect(lineDistTo([])(1, 2)).toBe(Infinity);
    expect(lineDistTo([[[1, 1]]])(1, 2)).toBe(Infinity);
    expect(lineDistTo([[[1, 1], [1, 1]]])(4, 5)).toBe(5);
  });
});

describe('the fishmonger by the pond (29 Dec)', () => {
  it('its stall, its goods and seller stand on blocked cells beside the road, and the counter can be reached from town and from the pond', () => {
    const { x, y } = WOODS.fishmonger;
    for (const [c, r] of [[x - 1, y - 1], [x, y], [x + 1, y], [x + 2, y - 0.5], [x + 2, y + 0.5]] as const) expect(woodsBlocked(Math.floor(c), Math.floor(r)), `${c},${r}`).toBe(true);
    expect(woodsBlocked(Math.floor(x), Math.floor(y + 1.5))).toBe(false);
    const seen = new Set<string>();
    const todo: [number, number][] = [[Math.floor(WOODS.arrival.x), Math.floor(WOODS.arrival.y)]];
    while (todo.length > 0) {
      const [c, r] = todo.pop()!;
      if (seen.has(`${c},${r}`) || c < 0 || r < 0 || c >= WOODS.w || r >= WOODS.h || woodsBlocked(c, r)) continue;
      seen.add(`${c},${r}`);
      todo.push([c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]);
    }
    expect([seen.has(`${Math.floor(x)},${Math.floor(y + 1.5)}`), seen.has('17,5')]).toEqual([true, true]);
  });
});
