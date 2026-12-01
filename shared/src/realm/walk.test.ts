import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { REALM_LEDGE_PUSH, REALM_MOVE_SPEED } from '../config/realm.ts';
import { getCell, R_AIR, R_DIRT, R_LAVA, R_STONE, setCell } from './grid.ts';
import { emptyGrid, flat } from './testKit.ts';
import { bodyCells, findRealmPath, fits, moveStep, settle, standCell, standable, standOn, steps } from './walk.ts';

describe('realm tap-walk', () => {
  it('steps up one block (with head room) and never two', () => {
    const g = flat();
    setCell(g, 4, 4, 4, R_DIRT);
    expect(steps(g, { x: 3, y: 4, z: 4 }).some((s) => s.cell.x === 4 && s.cell.z === 4 && s.cell.y === 5)).toBe(true);
    setCell(g, 4, 5, 4, R_DIRT);
    expect(steps(g, { x: 3, y: 4, z: 4 }).some((s) => s.cell.x === 4 && s.cell.z === 4)).toBe(false);
  });
  it('drops down up to 3 blocks', () => {
    const g = flat();
    for (let y = 1; y < 4; y++) setCell(g, 5, y, 5, R_AIR);
    expect(steps(g, { x: 4, y: 4, z: 5 }).find((s) => s.cell.x === 5 && s.cell.z === 5)?.cell.y).toBe(1);
  });
  it('finds a path round a wall and over a one-block step', () => {
    const g = flat();
    for (let z = 0; z < 7; z++) {
      setCell(g, 4, 4, z, R_STONE);
      setCell(g, 4, 5, z, R_STONE);
    }
    const { path, reached } = findRealmPath(g, { x: 1, y: 4, z: 1 }, (c) => c.x === 6 && c.z === 1, { x: 6, y: 4, z: 1 });
    expect(reached).toBe(true);
    expect(path.some((c) => c.z === 7)).toBe(true);
  });
  it('never walks into lava and walks as close as it can to an unreachable goal', () => {
    const g = flat();
    for (let z = 0; z < 10; z++) setCell(g, 4, 3, z, R_LAVA);
    for (let z = 0; z < 10; z++) for (let y = 4; y < 6; y++) setCell(g, 5, y, z, R_STONE);
    const res = findRealmPath(g, { x: 1, y: 4, z: 1 }, (c) => c.x === 7, { x: 7, y: 4, z: 1 });
    expect(res.reached).toBe(false);
    expect(res.path.every((c) => getCell(g, c.x, c.y - 1, c.z) !== R_LAVA)).toBe(true);
  });
  it('stands on a block only with two free cells above it', () => {
    const g = flat();
    expect(standOn(g, { x: 2, y: 3, z: 2 })).toEqual({ x: 2, y: 4, z: 2 });
    setCell(g, 2, 5, 2, R_STONE);
    expect(standOn(g, { x: 2, y: 3, z: 2 })).toBeNull();
    expect(standable(g, 2, 4, 2)).toBe(false);
  });
});

describe('realm free movement', () => {
  it('walks on the flat at the asked distance', () => {
    const b = moveStep(flat(), { x: 2.5, y: 4, z: 2.5 }, REALM_MOVE_SPEED * 0.5, 0);
    expect(b.x).toBeCloseTo(4.5);
    expect([b.y, b.z]).toEqual([4, 2.5]);
  });
  it('slides along a wall: the part of the move into it stops, the rest goes on', () => {
    const g = flat();
    for (let z = 0; z < 10; z++) for (const y of [4, 5]) setCell(g, 5, y, z, R_STONE);
    const b = moveStep(g, { x: 3.5, y: 4, z: 2.5 }, 2, 2);
    expect(b.x).toBeLessThan(4.71);
    expect(b.x).toBeGreaterThan(4.6);
    expect(b.z).toBeCloseTo(4.5);
    expect(b.y).toBe(4);
  });
  it('hops up a one-block step by itself, never a two-block wall, and not without head room', () => {
    const g = flat();
    setCell(g, 5, 4, 2, R_DIRT);
    expect(moveStep(g, { x: 3.5, y: 4, z: 2.5 }, 2, 0).y).toBe(5);
    setCell(g, 5, 5, 2, R_DIRT);
    expect(moveStep(g, { x: 3.5, y: 4, z: 2.5 }, 2, 0).x).toBeLessThan(4.71);
    const low = flat();
    setCell(low, 5, 4, 2, R_DIRT);
    setCell(low, 3, 6, 2, R_STONE);
    setCell(low, 4, 6, 2, R_STONE);
    expect(moveStep(low, { x: 3.5, y: 4, z: 2.5 }, 2, 0).y).toBe(4);
  });
  it('steps down up to 3 blocks, stops at a deeper drop and at lava', () => {
    const g = flat();
    for (let y = 1; y <= 3; y++) setCell(g, 5, y, 2, R_AIR);
    expect(moveStep(g, { x: 3.5, y: 4, z: 2.5 }, 2, 0).y).toBe(1);
    const pit = flat();
    for (let y = 2; y <= 3; y++) setCell(pit, 5, y, 2, R_AIR);
    const two = moveStep(pit, { x: 4.5, y: 4, z: 2.5 }, 1, 0);
    expect(two.x).toBeCloseTo(5.5);
    expect(two.y).toBe(2);
    const deep = emptyGrid();
    for (let z = 0; z < 10; z++) for (let x = 0; x < 10; x++) for (let y = 0; y < (x < 5 ? 8 : 1); y++) setCell(deep, x, y, z, R_STONE);
    expect(moveStep(deep, { x: 3.5, y: 8, z: 2.5 }, 2, 0).x).toBeLessThan(5.31);
    const hot = flat();
    setCell(hot, 5, 4, 2, R_LAVA);
    expect(moveStep(hot, { x: 3.5, y: 4, z: 2.5 }, 2, 0).x).toBeLessThan(4.71);
  });
  it('LEDGE STOP: a soft push never takes a drop of 2 or more, a full push does, one block always goes', () => {
    const pit = flat();
    for (let y = 2; y <= 3; y++) setCell(pit, 5, y, 2, R_AIR);
    const soft = { ledgeStop: true, push: REALM_LEDGE_PUSH - 0.05 };
    const held = moveStep(pit, { x: 4.5, y: 4, z: 2.5 }, 1, 0, soft);
    expect(held.y).toBe(4);
    expect(held.x).toBeLessThan(5.31);
    expect(moveStep(pit, { x: 4.5, y: 4, z: 2.5 }, 1, 0, { ledgeStop: true, push: 1 }).y).toBe(2);
    expect(moveStep(pit, { x: 4.5, y: 4, z: 2.5 }, 1, 0, { push: 0.1 }).y).toBe(2);
    const step = flat();
    setCell(step, 5, 3, 2, R_AIR);
    expect(moveStep(step, { x: 4.5, y: 4, z: 2.5 }, 1, 0, soft).y).toBe(3);
  });
  it('NO HOP: with noHop a one-block step is a wall; without it the body hops', () => {
    const g = flat();
    setCell(g, 5, 4, 2, R_DIRT);
    const stopped = moveStep(g, { x: 3.5, y: 4, z: 2.5 }, 2, 0, { noHop: true });
    expect(stopped.y).toBe(4);
    expect(stopped.x).toBeLessThan(4.71);
    expect(moveStep(g, { x: 3.5, y: 4, z: 2.5 }, 2, 0, { noHop: false }).y).toBe(5);
  });
  it('never ends inside a block (property), with or without ledge stop and no hop', () => {
    const g = flat(12, 12);
    for (const [x, z] of [
      [5, 5],
      [6, 5],
      [7, 8],
      [3, 8],
    ])
      setCell(g, x!, 4, z!, R_STONE);
    setCell(g, 6, 5, 5, R_STONE);
    setCell(g, 2, 3, 2, R_AIR);
    setCell(g, 2, 2, 2, R_AIR);
    fc.assert(
      fc.property(
        fc.array(fc.tuple(fc.double({ min: -0.6, max: 0.6, noNaN: true }), fc.double({ min: -0.6, max: 0.6, noNaN: true }), fc.boolean(), fc.double({ min: 0, max: 1, noNaN: true })), { maxLength: 40 }),
        (moves) => {
          let b = { x: 4.5, y: 4, z: 4.5 };
          for (const [dx, dz, flag, push] of moves) {
            b = moveStep(g, b, dx, dz, { ledgeStop: flag, noHop: !flag, push });
            expect(fits(g, b.x, b.z, b.y)).toBe(true);
          }
        },
      ),
    );
  });
  it('the body covers 1 to 4 columns', () => {
    expect(bodyCells({ x: 2.5, y: 4, z: 2.5 })).toEqual([{ x: 2, y: 4, z: 2 }]);
    expect(bodyCells({ x: 2.9, y: 4, z: 2.9 })).toHaveLength(4);
  });
});

describe('realm take-over from a path', () => {
  it('a body halfway down a step is lifted out of the wall, so the stick cannot walk through it', () => {
    const g = flat();
    setCell(g, 4, 4, 4, R_DIRT);
    const half = settle(g, { x: 5.1, y: 4, z: 4.5 });
    expect(fits(g, half.x, half.z, half.y)).toBe(true);
    expect(half.y).toBe(5);
    const free = { x: 2.5, y: 4, z: 2.5 };
    expect(settle(g, free)).toBe(free);
  });
  it('hanging over a ledge, a tap-walk starts from the column that holds the body up', () => {
    const g = flat();
    setCell(g, 5, 3, 4, R_AIR);
    expect(standCell(g, { x: 5.1, y: 4, z: 4.5 })).toEqual({ x: 4, y: 4, z: 4 });
    expect(standCell(g, { x: 4.5, y: 4, z: 4.5 })).toEqual({ x: 4, y: 4, z: 4 });
  });
});
