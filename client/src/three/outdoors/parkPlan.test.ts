import { describe, expect, it } from 'vitest';
import { createRoom, doorX, LAKE_COLS, LAKE_ROWS, parkGateRect, woodsBlocked } from '@pixel-hotel/shared';
import { parkPlan } from './parkPlan.ts';

const room = createRoom(1, 'lakeside', 1, 1, 'lakeside');
const W = room.w / 32;
const H = room.h / 32;
const plan = parkPlan(W, H, doorX(room) / 32);
const outside = (x: number, z: number): boolean => x < 0 || x > W || z < 0 || z > H;

describe('park plan (L2e slice 1)', () => {
  it('fits the lakeside room data', () => {
    expect(W).toBe(LAKE_COLS);
    expect(H).toBe(LAKE_ROWS);
  });

  it('benches, lamps and hedges stand outside the walk area (look only, never in the way)', () => {
    for (const b of plan.benches) expect(outside(b.x, b.z), `bench ${b.x},${b.z}`).toBe(true);
    for (const l of plan.lamps) expect(outside(l.x, l.z), `lamp ${l.x},${l.z}`).toBe(true);
    for (const r of plan.hedges) expect(outside(r.x0, r.z0) && outside(r.x1, r.z1)).toBe(true);
  });

  it('the hedges leave the gate open', () => {
    const g = parkGateRect(room);
    const g0 = g.x / 32;
    const g1 = (g.x + g.w) / 32;
    for (const r of plan.hedges.filter((x) => x.z0 === x.z1)) expect(r.x1 <= g0 || r.x0 >= g1).toBe(true);
    expect(plan.gate.x).toBeCloseTo((g0 + g1) / 2);
  });

  it('no lamp or bench stands on a walkable cell of the whole park', () => {
    for (const o of [...plan.lamps, ...plan.benches]) expect(o.x < 0 || o.z < 0 || woodsBlocked(Math.floor(o.x), Math.floor(o.z)), `${o.x},${o.z}`).toBe(true);
  });
});
