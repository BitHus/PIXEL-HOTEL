import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { REALM_HOP_PAUSE_MS, REALM_JUMP_APEX, REALM_MOVE_SPEED } from '../config/realm.ts';
import { inside, newGrid, R_AIR, R_DIRT, R_GRASS, R_LAVA, R_STONE, setCell, type RealmGrid } from './grid.ts';
import { airPlaceTarget, bodyOfMotion, fitsAtHeight, hopPauseOn, motionIdle, motionOf, restMotion, stepMotion, type RealmMotion } from './jump.ts';
import { flat } from './testKit.ts';

const DT = 16;
const run = (g: RealmGrid, m: RealmMotion, frames: number, dx = 0, dz = 0, jumpAt: ReadonlySet<number> = new Set()) => {
  let cur = m;
  let maxH = m.h;
  const jumps: number[] = [];
  const lands: number[] = [];
  for (let f = 0; f < frames; f++) {
    const r = stepMotion(g, cur, dx, dz, DT, jumpAt.has(f));
    cur = r.m;
    maxH = Math.max(maxH, cur.h);
    if (r.jumped) jumps.push(f);
    if (r.landed) lands.push(f);
  }
  return { m: cur, maxH, jumps, lands };
};
const step = (REALM_MOVE_SPEED * DT) / 1000;

describe('realm jump (DC11 G1)', () => {
  it('rises to the apex above the take-off level and lands back on it', () => {
    const r = run(flat(), motionOf({ x: 2.5, y: 4, z: 2.5 }), 80, 0, 0, new Set([0]));
    expect(r.jumps).toEqual([0]);
    expect(r.maxH - 4).toBeGreaterThan(REALM_JUMP_APEX - 0.05);
    expect(r.maxH - 4).toBeLessThanOrEqual(REALM_JUMP_APEX + 1e-9);
    expect(r.lands.length).toBe(1);
    expect(r.m.grounded).toBe(true);
    expect(r.m.h).toBe(4);
    expect(motionIdle(r.m)).toBe(true);
  });

  it('bumps its head under a low ceiling and never passes through it', () => {
    const g = flat();
    setCell(g, 2, 6, 2, R_STONE);
    const r = run(g, motionOf({ x: 2.5, y: 4, z: 2.5 }), 40, 0, 0, new Set([0]));
    expect(r.maxH).toBeLessThanOrEqual(4 + 1e-9);
    expect(r.m.grounded).toBe(true);
    setCell(g, 2, 6, 2, R_AIR);
    setCell(g, 2, 7, 2, R_STONE);
    const r2 = run(g, motionOf({ x: 2.5, y: 4, z: 2.5 }), 40, 0, 0, new Set([0]));
    expect(r2.maxH).toBeCloseTo(5, 5);
  });

  it('jumps a deep two-wide gap that walking refuses', () => {
    const g = flat();
    for (const x of [5, 6]) for (let z = 0; z < 10; z++) for (let y = 0; y < 4; y++) setCell(g, x, y, z, R_AIR);
    const walk = run(g, motionOf({ x: 4.5, y: 4, z: 2.5 }), 60, step, 0);
    expect(walk.m.grounded).toBe(true);
    expect(walk.m.x).toBeLessThan(5.3);
    const jump = run(g, motionOf({ x: 4.65, y: 4, z: 2.5 }), 60, step, 0, new Set([0]));
    expect(jump.m.grounded).toBe(true);
    expect(jump.m.h).toBe(4);
    expect(jump.m.x).toBeGreaterThan(6.7);
  });

  it('climbs a one-block ledge but never a two-block wall', () => {
    const g = flat();
    for (let z = 0; z < 10; z++) for (const y of [4, 5]) setCell(g, 5, y, z, R_STONE);
    let m = motionOf({ x: 4.5, y: 4, z: 2.5 });
    for (let k = 0; k < 6; k++) m = run(g, m, 40, step, 0, new Set([0])).m;
    expect(m.x).toBeLessThan(4.71);
    expect(m.h).toBe(4);
  });

  it('COYOTE: a Jump just after walking off a ledge still fires; later it does not', () => {
    const g = flat();
    for (let x = 5; x < 10; x++) for (let z = 0; z < 10; z++) setCell(g, x, 3, z, R_AIR);
    let m = motionOf({ x: 4.5, y: 4, z: 2.5 });
    while (m.grounded) m = stepMotion(g, m, step, 0, DT, false).m;
    expect(m.fromJump).toBe(false);
    const soon = stepMotion(g, stepMotion(g, m, step, 0, 48, false).m, 0, 0, DT, true);
    expect(soon.jumped).toBe(true);
    const late = stepMotion(g, stepMotion(g, m, step, 0, 150, false).m, 0, 0, DT, true);
    expect(late.m.grounded).toBe(false);
    expect(late.jumped).toBe(false);
    // ... but a one-block fall lands within the buffer, so that press fires on the landing (Cubic feel).
    const after = run(g, late.m, 40);
    expect(after.lands.length).toBeGreaterThan(0);
    expect(after.jumps[0]! - after.lands[0]!).toBeLessThanOrEqual(1);
  });

  it('BUFFER: a press just before landing fires on landing; a much earlier press is dropped', () => {
    const g = flat();
    const m = motionOf({ x: 2.5, y: 4, z: 2.5 });
    const land = run(g, m, 80, 0, 0, new Set([0])).lands[0]!;
    const near = run(g, m, 120, 0, 0, new Set([0, land - 6]));
    expect(near.jumps.length).toBe(2);
    expect(near.jumps[1]! - land).toBeLessThanOrEqual(1);
    const early = run(g, m, 120, 0, 0, new Set([0, land - 14]));
    expect(early.jumps).toEqual([0]);
  });

  it('keeps the walk-off limits: no drop deeper than REALM_MAX_DROP, a soft push only one block', () => {
    const g = flat();
    for (let x = 5; x < 10; x++) for (let z = 0; z < 10; z++) for (let y = 0; y < 4; y++) setCell(g, x, y, z, R_AIR);
    let m = motionOf({ x: 4.5, y: 4, z: 2.5 });
    for (let f = 0; f < 60; f++) m = stepMotion(g, m, step, 0, DT, false, { ledgeStop: true, push: 1 }).m;
    expect(m.grounded).toBe(true);
    expect(m.x).toBeLessThan(5.3);
    const g2 = flat();
    for (let x = 5; x < 10; x++) for (let z = 0; z < 10; z++) for (const y of [2, 3]) setCell(g2, x, y, z, R_AIR);
    let s = motionOf({ x: 4.5, y: 4, z: 2.5 });
    for (let f = 0; f < 60; f++) s = stepMotion(g2, s, step * 0.3, 0, DT, false, { ledgeStop: true, push: 0.3 }).m;
    expect(s.h).toBe(4);
  });

  it('never comes down into lava', () => {
    const g = flat();
    for (let z = 0; z < 10; z++) for (const x of [5, 6, 7]) setCell(g, x, 3, z, R_LAVA);
    let m = motionOf({ x: 4.6, y: 4, z: 2.5 });
    for (let k = 0; k < 3; k++) m = run(g, m, 50, step, 0, new Set([0])).m;
    expect(m.grounded).toBe(true);
    expect(m.x).toBeLessThan(5.31);
  });
});

describe('airborne build (DC11 G4)', () => {
  it('the tower move: jump, place under the feet at the top, land one higher; one place per jump', () => {
    const g = flat();
    let m = motionOf({ x: 2.5, y: 4, z: 2.5 });
    for (let level = 4; level < 7; level++) {
      let placed = 0;
      let r = stepMotion(g, m, 0, 0, DT, true);
      for (let f = 0; f < 80 && !(r.landed && placed > 0); f++) {
        m = r.m;
        const t = airPlaceTarget(g, m);
        if (t) {
          expect(t).toMatchObject({ x: 2, y: level, z: 2, kind: 'place' });
          setCell(g, t.x, t.y, t.z, R_DIRT);
          m = { ...m, placed: true };
          placed++;
          expect(airPlaceTarget(g, m)).toBeNull();
        }
        r = stepMotion(g, m, 0, 0, DT, false);
      }
      m = r.m;
      expect(placed).toBe(1);
      expect(m.grounded).toBe(true);
      expect(m.h).toBe(level + 1);
    }
  });

  it('no target on the ground, before the feet clear the cell, or with nothing solid next to it (support)', () => {
    const g = flat();
    const ground = motionOf({ x: 2.5, y: 4, z: 2.5 });
    expect(airPlaceTarget(g, ground)).toBeNull();
    const rising = stepMotion(g, ground, 0, 0, 48, true).m;
    expect(rising.h).toBeLessThan(5);
    expect(airPlaceTarget(g, rising)).toBeNull();
    const floating: RealmMotion = { ...ground, h: 6.2, grounded: false, fromJump: true, vy: 0 };
    expect(airPlaceTarget(g, floating)).toBeNull();
  });

  it('the body sent to the API stands above the placed cell', () => {
    const m: RealmMotion = { ...motionOf({ x: 2.5, y: 4, z: 2.5 }), h: 5.1, grounded: false, fromJump: true };
    expect(bodyOfMotion(m)).toEqual({ x: 2.5, y: 5, z: 2.5 });
    expect(airPlaceTarget(flat(), m)).toMatchObject({ x: 2, y: 4, z: 2 });
  });
});

describe('hop pause (DC11 G3)', () => {
  it('only after a place made standing still, and only for REALM_HOP_PAUSE_MS', () => {
    expect(REALM_HOP_PAUSE_MS).toBe(120);
    expect(hopPauseOn(50, true)).toBe(true);
    expect(hopPauseOn(50, false)).toBe(false);
    expect(hopPauseOn(REALM_HOP_PAUSE_MS, true)).toBe(false);
  });
});

describe('the window', () => {
  /** A small land (window 12 columns) with flat ground over all of it and a few bumps. */
  function land(): RealmGrid {
    const g = newGrid(1, 1, 12);
    for (let z = g.z0; z < g.z0 + g.size; z++)
      for (let x = g.x0; x < g.x0 + g.size; x++) for (let y = 0; y < 4; y++) setCell(g, x, y, z, y === 3 ? R_GRASS : R_STONE);
    setCell(g, g.x0, 4, g.z0 + 3, R_DIRT);
    setCell(g, g.x0 + 1, 4, g.z0, R_DIRT);
    return g;
  }

  it('never leaves the window and always fits, whatever the stick and Jump do (property)', () => {
    const g = land();
    const input = fc.record({ dx: fc.double({ min: -1, max: 1, noNaN: true }), dz: fc.double({ min: -1, max: 1, noNaN: true }), jump: fc.boolean(), dt: fc.integer({ min: 1, max: 60 }) });
    fc.assert(
      fc.property(fc.array(input, { minLength: 1, maxLength: 120 }), fc.integer({ min: 0, max: 3 }), (moves, corner) => {
        const cx = corner & 1 ? g.x0 + g.size - 0.5 : g.x0 + 0.5;
        const cz = corner & 2 ? g.z0 + g.size - 0.5 : g.z0 + 0.5;
        let m = motionOf({ x: cx, y: 4, z: cz });
        for (const mv of moves) {
          const d = (REALM_MOVE_SPEED * mv.dt) / 1000;
          m = stepMotion(g, m, mv.dx * d, mv.dz * d, mv.dt, mv.jump, { ledgeStop: true, push: Math.hypot(mv.dx, mv.dz) }).m;
          if (!inside(g, Math.floor(m.x), 0, Math.floor(m.z))) return false;
          if (!fitsAtHeight(g, m.x, m.z, m.h)) return false;
          if (m.grounded && !Number.isInteger(m.h)) return false;
        }
        return true;
      }),
      { numRuns: 200, seed: 52 },
    );
  });

  it('is deterministic: the same inputs give the same motion', () => {
    const g = land();
    const a = run(g, motionOf({ x: g.x0 + 2.5, y: 4, z: g.z0 + 2.5 }), 90, step, step * 0.5, new Set([3, 40, 70]));
    const b = run(g, motionOf({ x: g.x0 + 2.5, y: 4, z: g.z0 + 2.5 }), 90, step, step * 0.5, new Set([3, 40, 70]));
    expect(a.m).toEqual(b.m);
  });
});

describe('standing body without a floor (owner 7 Dec)', () => {
  it('stands fine on the ground', () => {
    expect(restMotion(flat(), { x: 2.5, y: 4, z: 2.5 })).toBeNull();
  });
  it('falls when the block under it is gone, with no input', () => {
    const g = flat();
    setCell(g, 2, 4, 2, R_STONE);
    expect(restMotion(g, { x: 2.5, y: 5, z: 2.5 })).toBeNull();
    setCell(g, 2, 4, 2, R_AIR);
    const m = restMotion(g, { x: 2.5, y: 5, z: 2.5 });
    expect(m).not.toBeNull();
    const r = run(g, m!, 60);
    expect(r.m.grounded).toBe(true);
    expect(r.m.h).toBe(4);
  });
  it('comes up onto a block that closed round its feet', () => {
    const g = flat();
    setCell(g, 2, 4, 2, R_STONE);
    const r = run(g, restMotion(g, { x: 2.5, y: 4, z: 2.5 })!, 10);
    expect(r.m.grounded).toBe(true);
    expect(r.m.h).toBe(5);
  });
});
