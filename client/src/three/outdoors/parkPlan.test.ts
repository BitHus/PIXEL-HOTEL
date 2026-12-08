import { describe, expect, it } from 'vitest';
import { createRoom, doorX, isWaterCell, lakeBlockers, LAKE_COLS, LAKE_ROWS, parkGateRect } from '@pixel-hotel/shared';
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

  it('the gravel path runs from the gate to the pier on land, past the trees', () => {
    const first = plan.path[0]!;
    expect(first.z).toBeGreaterThanOrEqual(H - 0.01);
    const trees = lakeBlockers().map((b) => ({ x0: b.x / 32, z0: b.y / 32, x1: (b.x + b.w) / 32, z1: (b.y + b.h) / 32 }));
    for (let i = 1; i < plan.path.length; i++) {
      const a = plan.path[i - 1]!;
      const b = plan.path[i]!;
      for (let k = 0; k <= 10; k++) {
        const x = a.x + ((b.x - a.x) * k) / 10;
        const z = Math.min(H - 0.01, a.z + ((b.z - a.z) * k) / 10);
        expect(isWaterCell(Math.floor(x), Math.floor(z)), `water at ${x},${z}`).toBe(false);
        for (const t of trees) expect(x > t.x0 - 0.2 && x < t.x1 + 0.2 && z > t.z0 - 0.2 && z < t.z1 + 0.2, `tree at ${x},${z}`).toBe(false);
      }
    }
  });
});
