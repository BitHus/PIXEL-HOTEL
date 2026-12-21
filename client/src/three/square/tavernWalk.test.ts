import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { RoadTavern } from '../realm/roadFolkPlan.ts';
import { guestWalkNow, leaversOf, outsideMaxFor, pathMs, pathSlice, peekGapMs, peekWho, TW_LATE_MAX_MS, TW_OUTSIDE_MAX, TW_OUTSIDE_MAX_PHONE, TW_SHOW_MIN_MS, TW_PEEK_FIRST_MS, TW_PEEK_GAP_MS, TW_PEEK_LINES, TW_WALK_MAX_MS, TW_WALK_PX_S, TW_WALKERS_MAX, tapRoutes, wayIndex } from './tavernWalk.ts';
import { BUILD_CELL, cellAt, isCellFree, plazaSpots, SQUARE_W, squareGrid, squarePath, squareScene, squareTavernArrival } from '@pixel-hotel/shared';

const open = (inMs: number, nextId = -5, room = 3): RoadTavern => ({ open: true, arrival: { inMs, nextId }, room });

describe('TW-NPC guests on the square (a picture of the tavern timer)', () => {
  it('nobody walks while closed, full, unknown or with no timer', () => {
    expect(guestWalkNow(1, null, 10_000, null)).toBeNull();
    expect(guestWalkNow(1, { ...open(5_000), open: false }, 10_000, null)).toBeNull();
    expect(guestWalkNow(1, open(5_000, -5, 0), 10_000, null)).toBeNull();
    expect(guestWalkNow(1, { open: true, arrival: null, room: 3 }, 10_000, null)).toBeNull();
  });

  it('starts when the timer is down to the walk, never early, never twice', () => {
    expect(guestWalkNow(1, open(20_000), 10_000, null)).toBeNull();
    const go = guestWalkNow(1, open(10_000), 10_000, null);
    expect(go).not.toBeNull();
    expect(go!.ids[0]).toBe(-5);
    expect(go!.skipMs).toBe(0);
    expect(guestWalkNow(1, open(10_000), 10_000, -5)).toBeNull();
  });

  it('GUEST RAMP D: a clock restarted at the 8 s lead still shows the walker part way along; a clock parked at 0 shows nobody', () => {
    const go = guestWalkNow(1, open(8_000), 20_000, null);
    expect(go).not.toBeNull();
    expect(go!.skipMs).toBe(20_000 - TW_LATE_MAX_MS - 8_000); // it reaches the door as before: at most TW_LATE_MAX_MS after the guest is in
    expect(guestWalkNow(1, open(0), 20_000, null)).toBeNull();
    expect(guestWalkNow(1, open(TW_SHOW_MIN_MS - 1), 20_000, null)).toBeNull();
    expect(guestWalkNow(1, open(-300), 20_000, null)).toBeNull(); // a parked clock counted down since the reading
  });

  it('GUEST RAMP D: leavers are the ids gone from the way-out list; at most 4 figures out, 3 on a phone', () => {
    expect(leaversOf([-3, -4, -5], [-5, -6])).toEqual([-3, -4]);
    expect(leaversOf([], [-1])).toEqual([]);
    expect(outsideMaxFor(360)).toBe(TW_OUTSIDE_MAX_PHONE);
    expect(outsideMaxFor(1280)).toBe(TW_OUTSIDE_MAX);
    expect([TW_OUTSIDE_MAX, TW_OUTSIDE_MAX_PHONE]).toEqual([4, 3]);
  });

  it('pathSlice cuts a path by walking time (start part way, stop at a cap)', () => {
    const path = [{ x: 0, y: 0 }, { x: TW_WALK_PX_S * 2, y: 0 }, { x: TW_WALK_PX_S * 2, y: TW_WALK_PX_S * 2 }];
    expect(pathSlice(path, 1000)).toEqual([{ x: TW_WALK_PX_S, y: 0 }, { x: TW_WALK_PX_S * 2, y: 0 }, { x: TW_WALK_PX_S * 2, y: TW_WALK_PX_S * 2 }]);
    expect(pathSlice(path, 0, 3000)).toEqual([{ x: 0, y: 0 }, { x: TW_WALK_PX_S * 2, y: 0 }, { x: TW_WALK_PX_S * 2, y: TW_WALK_PX_S }]);
    expect(pathMs(pathSlice(path, 500, 2500))).toBeCloseTo(2000);
    expect(pathSlice(path, 99_000)).toHaveLength(1);
  });

  it('a too long way shows nobody', () => {
    expect(guestWalkNow(1, open(TW_WALK_MAX_MS + 1), TW_WALK_MAX_MS + 1, null)).toBeNull();
  });

  it('never more walkers than the cap or the free places; ids are the guests ids, counting down', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1e6 }), fc.integer({ min: -9999, max: -1 }), fc.integer({ min: 1, max: 5 }), (seed, id, room) => {
        const go = guestWalkNow(seed, open(8_000, id, room), 8_000, null);
        if (!go) return;
        expect(go.ids.length).toBeGreaterThanOrEqual(1);
        expect(go.ids.length).toBeLessThanOrEqual(Math.min(TW_WALKERS_MAX, room));
        go.ids.forEach((x, k) => expect(x).toBe(id - k));
        expect(go.delays[0]).toBe(0);
      }),
    );
  });
});

describe('TW-NPC a passer-by at the closed door', () => {
  it('gaps fall in their ranges and are the same for the same input', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 1e6 }), fc.integer({ min: 0, max: 50 }), (seed, k) => {
        const g = peekGapMs(seed, k);
        const r = k === 0 ? TW_PEEK_FIRST_MS : TW_PEEK_GAP_MS;
        expect(g).toBeGreaterThanOrEqual(r[0]);
        expect(g).toBeLessThanOrEqual(r[1]);
        expect(peekGapMs(seed, k)).toBe(g);
        const w = peekWho(seed, k);
        expect(w.look).toBeGreaterThan(0); // never a guest id (those are negative)
        expect(TW_PEEK_LINES).toContain(w.line);
      }),
    );
  });

  it('a way index is in range; a path takes length / speed', () => {
    for (let id = -50; id < 50; id++) {
      const w = wayIndex(id, 3);
      expect(w).toBeGreaterThanOrEqual(0);
      expect(w).toBeLessThan(3);
    }
    expect(wayIndex(7, 1)).toBe(0);
    expect(pathMs([{ x: 0, y: 0 }, { x: TW_WALK_PX_S, y: 0 }, { x: TW_WALK_PX_S, y: TW_WALK_PX_S }])).toBeCloseTo(2000);
  });
});

describe('W1c guests over the Tapstraat (?world=big)', () => {
  const scene = squareScene(true);
  const grid = squareGrid(scene);
  const ways = plazaSpots(scene, grid).exits;
  const routes = tapRoutes(ways, (a, b) => squarePath(scene, a, b, grid));

  it('every way ends in front of your door; the last one comes in from the land bridge under the Tappoort', () => {
    expect(routes.length).toBe(ways.length + 1);
    for (const r of routes) expect(r[r.length - 1]).toEqual(squareTavernArrival());
    const gate = routes[routes.length - 1]!;
    expect(gate[0]!.x / BUILD_CELL).toBeGreaterThan(SQUARE_W + 10);
    // Inside the town the town ways follow the street line, never a diagonal over a block: every point on a free cell.
    for (const r of routes)
      for (let i = 0; i + 1 < r.length; i++)
        for (let k = 0; k <= 8; k++) {
          const p = { x: r[i]!.x + ((r[i + 1]!.x - r[i]!.x) * k) / 8, y: r[i]!.y + ((r[i + 1]!.y - r[i]!.y) * k) / 8 };
          const c = cellAt(grid, p);
          expect(isCellFree(grid, c.c, c.r), `${c.c},${c.r}`).toBe(true);
        }
  });

  it('about one guest in three comes through the Tappoort (wayIndex on the id, no new randomness)', () => {
    let gate = 0;
    for (let id = -1; id >= -600; id--) if (wayIndex(id, routes.length) === routes.length - 1) gate++;
    expect(gate / 600).toBeGreaterThan(0.25);
    expect(gate / 600).toBeLessThan(0.42);
  });

  it('a walk in stays under TW_WALK_MAX_MS, so it is shown', () => {
    for (const r of routes) expect(pathMs(r)).toBeLessThan(TW_WALK_MAX_MS);
  });
});
