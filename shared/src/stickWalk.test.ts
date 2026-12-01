import { describe, expect, it } from 'vitest';
import { findPath, type NavGrid } from './nav.ts';
import { bodyFits, STICK_BODY_PX, STICK_LOOK_PX, stickGoal } from './stickWalk.ts';

/** A grid of 32 px cells from rows of text: '#' = blocked, a digit = a free cell of that level, '.' = level 0. */
function grid(rows: string[]): NavGrid {
  const blocked: boolean[] = [];
  const level: number[] = [];
  for (const row of rows) {
    for (const ch of row) {
      blocked.push(ch === '#');
      level.push(/\d/.test(ch) ? Number(ch) : 0);
    }
  }
  return { cols: rows[0]!.length, rows: rows.length, cell: 32, blocked, level };
}

const open = grid(['......', '......', '......', '......', '......', '......']);

describe('stickGoal (3D STICK IN ROOMS: free walking with wall slide)', () => {
  it('goes STICK_LOOK_PX straight ahead in an open room', () => {
    const g = stickGoal(open, { x: 96, y: 96 }, { x: 1, y: 0 });
    expect(g.x).toBeCloseTo(96 + STICK_LOOK_PX, 6);
    expect(g.y).toBeCloseTo(96, 6);
  });

  it('normalises the direction (a diagonal goes the same distance)', () => {
    const g = stickGoal(open, { x: 96, y: 96 }, { x: 3, y: 3 }, 20);
    expect(Math.hypot(g.x - 96, g.y - 96)).toBeCloseTo(20, 6);
  });

  it('no direction or no distance = stand still', () => {
    expect(stickGoal(open, { x: 50, y: 50 }, { x: 0, y: 0 })).toEqual({ x: 50, y: 50 });
    expect(stickGoal(open, { x: 50, y: 50 }, { x: 1, y: 0 }, 0)).toEqual({ x: 50, y: 50 });
  });

  it('stops at the room edge, the body just inside', () => {
    const g = stickGoal(open, { x: 170, y: 96 }, { x: 1, y: 0 });
    expect(g.x).toBeLessThanOrEqual(192 - STICK_BODY_PX);
    expect(g.x).toBeGreaterThan(192 - STICK_BODY_PX - 5);
  });

  it('slides along a wall when pushed into it at an angle', () => {
    const walled = grid(['......', '......', '######', '......', '......', '......']);
    // Standing just above the wall row, pushing down-right: only the x part moves.
    const from = { x: 40, y: 64 - STICK_BODY_PX - 1 };
    const g = stickGoal(walled, from, { x: 1, y: 1 });
    expect(g.y).toBeLessThan(64 - STICK_BODY_PX + 0.01);
    expect(g.x).toBeGreaterThan(from.x + 20);
  });

  it('straight into a wall = no move', () => {
    const walled = grid(['......', '......', '######', '......', '......', '......']);
    const from = { x: 40, y: 64 - STICK_BODY_PX - 1 };
    const g = stickGoal(walled, from, { x: 0, y: 1 });
    expect(g.y - from.y).toBeLessThan(1.01);
    expect(g.x).toBe(from.x);
  });

  it('never cuts a blocked corner diagonally', () => {
    const corner = grid(['......', '......', '..#...', '......', '......', '......']);
    // From the cell up-left of the block, heading down-right through its corner.
    const g = stickGoal(corner, { x: 48, y: 48 }, { x: 1, y: 1 }, 60);
    for (const p of [g]) expect(bodyFits(corner, p, p)).toBe(true);
    // The goal never lies inside the block's cell.
    expect(g.x >= 64 && g.x < 96 && g.y >= 64 && g.y < 96).toBe(false);
  });

  it('walks up a one-level step but not a two-level one (ST3 stairs)', () => {
    const steps = grid(['......', '.12...', '......']);
    // Level 0 -> 1 is a step.
    const up = stickGoal(steps, { x: 16, y: 48 }, { x: 1, y: 0 }, 30);
    expect(up.x).toBeGreaterThan(32 + STICK_BODY_PX);
    const tall = grid(['......', '.3....', '......']);
    const no = stickGoal(tall, { x: 16, y: 48 }, { x: 1, y: 0 }, 30);
    expect(no.x).toBeLessThanOrEqual(32 - STICK_BODY_PX);
  });

  it('a body stuck in a blocked cell moves out freely', () => {
    const stuck = grid(['......', '.#....', '......']);
    const g = stickGoal(stuck, { x: 48, y: 48 }, { x: 1, y: 0 }, 40);
    expect(g.x).toBeGreaterThan(48 + 30);
  });

  it('the goal is one GameAPI.walk (findPath) accepts: a path straight to it', () => {
    const walled = grid(['......', '......', '###...', '......', '......', '......']);
    const from = { x: 40, y: 50 };
    const goal = stickGoal(walled, from, { x: 1, y: 0.4 });
    const path = findPath(walled, from, goal);
    expect(path).not.toBeNull();
    expect(path![path!.length - 1]).toEqual(goal);
  });
});
