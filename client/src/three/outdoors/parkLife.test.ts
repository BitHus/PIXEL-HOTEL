import { describe, expect, it } from 'vitest';
import { buildWalkGrid, createRoom, doorX, findPath, isWater, parkBlockers, parkRoom, WOODS, type Point } from '@pixel-hotel/shared';
import { DUCKS, duckAt, duckWater, FIRE_SEATS, PARK_WAITS, parkFirstLeg, parkLeg, parkShoreBlockers, type ParkLegKind } from './parkLife.ts';
import { parkPlan } from './parkPlan.ts';
import { pickParkSeat } from './parkLife3d.ts';

const room = createRoom(1, 'lakeside', 1, 1, 'lakeside');
const W = room.w / 32;
const H = room.h / 32;
const plan = parkPlan(W, H, doorX(room) / 32);
const grid = buildWalkGrid(room, []);
const px = (p: { x: number; z: number }): Point => ({ x: p.x * 32, y: p.z * 32 });
const free = (p: { x: number; z: number }): boolean => {
  const c = Math.floor(p.x);
  const r = Math.floor(p.z);
  return c >= 0 && r >= 0 && c < grid.cols && r < grid.rows && !grid.blocked[r * grid.cols + c];
};

describe('park life (L2e slice 2, look only)', () => {
  it('lets a sitter switch sides on the same bench while respecting occupied seats', () => {
    const seats = plan.seats.slice(0, 2);
    const mine = -2, free = -1, remote = -3, folk = 0;
    const tap = (owners: number[], side: number) => pickParkSeat(seats, owners, 0, seats[side]!);
    expect(tap([mine, free], 1)).toEqual({ bench: 0, seat: seats[1], index: 1 });
    expect(tap([free, mine], 0).index).toBe(0);
    expect(tap([mine, free], 0).index).toBe(0);
    expect(tap([mine, remote], 1).index).toBe(0);
    expect(tap([folk, remote], 0)).toEqual({ bench: 0, seat: null, index: null });
  });

  it('every bench has two seats outside the walk area, each with a walkable stand cell right in front', () => {
    expect(plan.seats.length).toBe(plan.benches.length * 2);
    for (const s of plan.seats) {
      expect(s.x < 0 || s.x > W || s.z < 0 || s.z > H, `seat ${s.x},${s.z}`).toBe(true);
      expect(free(s.stand), `stand ${s.stand.x},${s.stand.z}`).toBe(true);
      expect(Math.hypot(s.stand.x - s.x, s.stand.z - s.z)).toBeLessThan(1.3);
    }
  });

  it('the stand cells, the stops and the gate are reachable from the gate (the nav grid of the lakeside)', () => {
    const from = px(plan.gateIn);
    expect(free(plan.gateIn)).toBe(true);
    for (const p of [...plan.seats.map((s) => s.stand), ...plan.stops]) {
      expect(free(p), `free ${p.x},${p.z}`).toBe(true);
      expect(findPath(grid, from, px(p)), `path to ${p.x},${p.z}`).not.toBeNull();
    }
  });

  it('TESTER 19 DEC L1: with the shore blockers no stroll between stands, stops and the gate passes through drawn water, all still reachable', () => {
    const folkGrid = buildWalkGrid(room, [], parkShoreBlockers(W, H));
    const pts = [plan.gateIn, ...plan.seats.map((s) => s.stand), ...plan.stops];
    let wet = 0;
    for (const a of pts)
      for (const b of pts) {
        const path = findPath(folkGrid, px(a), px(b));
        expect(path, `path ${a.x},${a.z} -> ${b.x},${b.z}`).not.toBeNull();
        for (let i = 1; i < path!.length; i++) {
          const p0 = path![i - 1]!;
          const p1 = path![i]!;
          for (let t = 0; t <= 1; t += 0.05) if (isWater({ x: p0.x + (p1.x - p0.x) * t, y: p0.y + (p1.y - p0.y) * t })) wet++;
        }
      }
    expect(wet).toBe(0);
    // Without them the old grid did cut through the shore water (the bug).
    expect(pts.some((a) => pts.some((b) => (findPath(grid, px(a), px(b)) ?? []).some((p, i, all) => i > 0 && isWater({ x: (p.x + all[i - 1]!.x) / 2, y: (p.y + all[i - 1]!.y) / 2 }))))).toBe(true);
  });

  it('legs are the same every time, every kind shows up, waits stay in their range, never out twice in a row', () => {
    const seen = new Set<ParkLegKind>();
    for (let who = 0; who < 3; who++) {
      for (let n = 0; n < 200; n++) {
        const l = parkLeg(20_000, who, n);
        expect(parkLeg(20_000, who, n)).toEqual(l);
        seen.add(l.kind);
        const [a, b] = PARK_WAITS[l.kind];
        expect(l.wait).toBeGreaterThanOrEqual(a);
        expect(l.wait).toBeLessThanOrEqual(b);
        if (n > 0 && l.kind === 'out') expect(parkLeg(20_000, who, n - 1).kind).not.toBe('out');
      }
    }
    expect([...seen].sort()).toEqual(['bench', 'fire', 'out', 'pier', 'stroll']);
    expect([0, 1, 2].map(parkFirstLeg)).toEqual(['bench', 'pier', 'out']);
  });

  it('one townsperson goes to the campfire: its seats look at the fire and the way there from the gate is open', () => {
    const kinds = (who: number) => new Set(Array.from({ length: 60 }, (_, n) => parkLeg(20_000, who, n).kind));
    expect([0, 1, 2].map((w) => kinds(w).has('fire'))).toEqual([false, false, true]);
    expect(FIRE_SEATS).toHaveLength(4);
    const wide = buildWalkGrid(parkRoom(room), [], parkBlockers());
    for (const s of FIRE_SEATS) {
      const path = findPath(wide, px(plan.outside), px(s.stand));
      expect(path, `${s.x},${s.z}`).not.toBeNull();
      expect(Math.hypot(s.stand.x - WOODS.fire.x, s.stand.z - WOODS.fire.y)).toBeGreaterThan(1);
    }
    expect(findPath(wide, px(plan.gateIn), px(plan.outside))!.length).toBeLessThan(4);
  });

  it('the ducks stay on open water (never on land or the pier) all the way round', () => {
    for (const d of DUCKS) {
      for (let t = 0; t < d.period; t += 0.25) {
        const p = duckAt(d, t);
        expect(duckWater(p.x, p.z), `duck at ${p.x.toFixed(2)},${p.z.toFixed(2)}`).toBe(true);
      }
    }
  });

  it('a duck heads along its loop', () => {
    const d = DUCKS[0]!;
    const a = duckAt(d, 10);
    const b = duckAt(d, 10.05);
    expect(Math.atan2(b.x - a.x, b.z - a.z)).toBeCloseTo(a.yaw, 1);
  });
});
