// SWIM 26 DEC (owner): water on the own land carries the body. Pure rules of walk.ts and jump.ts.
import { describe, expect, it } from 'vitest';
import { REALM_BODY_R, REALM_SWIM_SPEED } from '../config/realm.ts';
import { R_AIR, R_WATER, setCell, type RealmGrid } from './grid.ts';
import { motionOf, restMotion, stepMotion } from './jump.ts';
import { flat } from './testKit.ts';
import { findRealmPath, moveStep, settle, standable, standCell, steps, swimming, swimOn } from './walk.ts';

/** Flat land (stand level 4) with a pool, `depth` deep, its surface in row 3. */
const pool = (depth: number, x0 = 3, x1 = 5, z0 = 3, z1 = 5): RealmGrid => {
  const g = flat();
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) for (let y = 3; y > 3 - depth; y--) setCell(g, x, y, z, R_WATER);
  return g;
};

const walk = (g: RealmGrid, b: { x: number; y: number; z: number }, dx: number, dz: number, n = 20) => {
  for (let i = 0; i < n; i++) b = moveStep(g, b, dx / n, dz / n);
  return b;
};

describe('swimming on the own land', () => {
  it('walks in, floats in the top cell however deep it is, and climbs out on the other side', () => {
    for (const depth of [1, 2, 3]) {
      const g = pool(depth);
      const inn = walk(g, { x: 2.5, y: 4, z: 4.5 }, 2.5, 0);
      expect(inn.y).toBe(3);
      expect(swimming(g, inn)).toBe(true);
      const out = walk(g, inn, 3.5, 0);
      expect(out.y).toBe(4);
      expect(swimming(g, out)).toBe(false);
    }
  });

  it('gets out of a one-block hole on all four sides, walking and with a tap', () => {
    const g = pool(3, 4, 4, 4, 4);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      expect(walk(g, { x: 4.5, y: 3, z: 4.5 }, dx * 1.2, dz * 1.2).y).toBe(4);
      const to = { x: 4 + dx * 2, y: 4, z: 4 + dz * 2 };
      expect(findRealmPath(g, { x: 4, y: 3, z: 4 }, (c) => c.x === to.x && c.z === to.z, to, true).reached).toBe(true);
    }
  });

  it('climbs a bank two high, and never walks into water it could not leave', () => {
    const low = pool(1);
    // one block lower water: the surface lies two under the bank
    for (let x = 3; x <= 5; x++) for (let z = 3; z <= 5; z++) { setCell(low, x, 3, z, R_AIR); setCell(low, x, 2, z, R_WATER); }
    const inn = walk(low, { x: 2.5, y: 4, z: 4.5 }, 2, 0);
    expect(inn.y).toBe(2);
    expect(walk(low, inn, 3, 0).y).toBe(4);
    expect(steps(low, { x: 5, y: 2, z: 4 }, true).some((s) => s.cell.x === 6 && s.cell.y === 4)).toBe(true);
    for (let x = 3; x <= 5; x++) for (let z = 3; z <= 5; z++) { setCell(low, x, 2, z, R_AIR); setCell(low, x, 1, z, R_WATER); }
    const edge = walk(low, { x: 2.5, y: 4, z: 4.5 }, 2, 0);
    expect(edge.y).toBe(4);
    expect(edge.x).toBeLessThan(3 + REALM_BODY_R + 0.01);
  });

  it('a tap path swims at the slower cost, and only when asked; dry stand cells stay dry', () => {
    const g = pool(2);
    const from = { x: 2, y: 4, z: 4 };
    expect(steps(g, from).some((s) => s.cell.x === 3)).toBe(false);
    const level = steps(g, { x: 4, y: 3, z: 4 }, true).find((s) => s.cell.x === 5 && s.cell.z === 4)!;
    expect(level.cost).toBeCloseTo(1 / REALM_SWIM_SPEED);
    const goal = { x: 4, y: 3, z: 4 };
    expect(findRealmPath(g, from, (c) => c.x === 4 && c.z === 4 && c.y === 3, goal, true).reached).toBe(true);
    expect(standable(g, 4, 3, 4)).toBe(false);
    expect(swimOn(g, { x: 4, y: 2, z: 4 })).toEqual(goal);
    expect(standCell(g, { x: 4.5, y: 3, z: 4.5 })).toEqual(goal);
  });

  it('a jump lands on the water, a jump out of it reaches the bank', () => {
    const g = pool(3);
    let m = { ...motionOf({ x: 4.5, y: 7, z: 4.5 }), grounded: false, fromJump: true, offMs: Infinity };
    for (let i = 0; i < 120 && !m.grounded; i++) m = stepMotion(g, m, 0, 0, 16, false).m;
    expect([m.grounded, m.h]).toEqual([true, 3]);
    m = stepMotion(g, { ...motionOf({ x: 5.4, y: 3, z: 4.5 }) }, 0, 0, 16, true).m;
    for (let i = 0; i < 120 && !m.grounded; i++) m = stepMotion(g, m, 0.05, 0, 16, false).m;
    expect(m.h).toBe(4);
  });

  it('floats still, comes up when water is poured over it, sinks to the floor when it is scooped away', () => {
    const g = pool(2);
    const b = { x: 4.5, y: 3, z: 4.5 };
    expect(restMotion(g, b)).toBeNull();
    setCell(g, 4, 4, 4, R_WATER);
    expect(settle(g, b).y).toBe(4);
    expect(restMotion(g, b)?.h).toBe(4);
    for (const y of [2, 3, 4]) setCell(g, 4, y, 4, R_AIR);
    let m = restMotion(g, b)!;
    for (let i = 0; i < 120 && !m.grounded; i++) m = stepMotion(g, m, 0, 0, 16, false).m;
    expect(m.h).toBe(2);
  });
});
