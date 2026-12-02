import { describe, expect, it } from 'vitest';
import type { NavGrid } from '@pixel-hotel/shared';
import { dirTurn, RUN_LOOK_PX, RUN_RESEND_MS, runSteerGoal, steerDue } from './runSteer.ts';

// 6 x 3 cells of 16 px, a wall column at c = 4.
const grid = (): NavGrid => {
  const blocked: boolean[] = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) blocked.push(c === 4);
  return { cols: 6, rows: 3, cell: 16, blocked };
};

describe('runSteer', () => {
  it('turn angle', () => {
    expect(dirTurn({ x: 1, y: 0 }, { x: 1, y: 0 })).toBe(0);
    expect(dirTurn({ x: 1, y: 0 }, { x: 0, y: 1 })).toBeCloseTo(Math.PI / 2);
    expect(dirTurn({ x: 0, y: 0 }, { x: 0, y: 1 })).toBe(0);
  });
  it('sends first, on the beat, and on a turn', () => {
    const d = { x: 1, y: 0 };
    expect(steerDue(false, 0, -Infinity, d, d)).toBe(true);
    expect(steerDue(true, 50, 0, d, d)).toBe(false);
    expect(steerDue(true, RUN_RESEND_MS, 0, d, d)).toBe(true);
    expect(steerDue(true, 20, 0, { x: 0, y: 1 }, d)).toBe(true);
  });
  it('goal goes ahead in open floor', () => {
    const g = runSteerGoal(grid(), { x: 24, y: 24 }, { x: 1, y: 0 });
    expect(g).not.toBeNull();
    expect(g!.x).toBeGreaterThan(24);
    expect(g!.x).toBeLessThanOrEqual(24 + RUN_LOOK_PX);
  });
  it('a wall straight ahead gives null, a diagonal slides along it', () => {
    expect(runSteerGoal(grid(), { x: 64 - 7, y: 24 }, { x: 1, y: 0 })).toBeNull();
    const s = runSteerGoal(grid(), { x: 64 - 7, y: 24 }, { x: 1, y: 1 });
    expect(s).not.toBeNull();
    expect(s!.y).toBeGreaterThan(24);
  });
});
