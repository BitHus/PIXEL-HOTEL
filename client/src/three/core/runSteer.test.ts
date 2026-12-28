import { describe, expect, it, vi } from 'vitest';
import { PerspectiveCamera } from 'three';
import type { NavGrid } from '@pixel-hotel/shared';
import { stickVec } from './moveMode.ts';
import { createRunSteer, dirTurn, RUN_LOOK_PX, RUN_RESEND_MS, runSteerGoal, steerDue } from './runSteer.ts';

// 6 x 3 cells of 16 px, a wall column at c = 4.
const grid = (): NavGrid => {
  const blocked: boolean[] = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) blocked.push(c === 4);
  return { cols: 6, rows: 3, cell: 16, blocked };
};

describe('runSteer', () => {
  it('retries a released stick once at the current position, unless movement resumes or the run ends', () => {
    vi.stubGlobal('addEventListener', vi.fn());
    try {
      let held = true;
      let waiting = false;
      const pos = { x: 24, y: 24 };
      const send = vi.fn();
      const steer = createRunSteer({
        stick: () => ({ x: 1, y: 0, m: held ? 1 : 0 }), camera: () => new PerspectiveCamera(),
        grid, pos: () => pos, enabled: () => true, wait: () => waiting, send,
      });
      steer.update(0);
      held = false;
      waiting = true;
      steer.update(10);
      expect(steer.steering).toBe(false);
      expect(send).toHaveBeenCalledTimes(1);
      pos.x += 2;
      waiting = false;
      steer.update(30);
      steer.update(40);
      expect(send).toHaveBeenCalledTimes(2);
      expect(send).toHaveBeenLastCalledWith(pos);
      waiting = true;
      steer.stop(); // By place
      steer.cancelStop();
      waiting = false;
      steer.update(50);
      expect(send).toHaveBeenCalledTimes(2);
      waiting = true;
      steer.stop();
      steer.reset();
      waiting = false;
      steer.update(60);
      expect(send).toHaveBeenCalledTimes(2);
    } finally {
      vi.unstubAllGlobals();
    }
  });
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
  it('S27-1: a thumb 8 degrees off the axis (snapped straight) rounds a corner that is 1 px in the way', () => {
    // The tester's spot: free below row 5 and left of column 5; the body's right edge is 1.4 px past the corner at (80, 80).
    const blocked = Array.from({ length: 100 }, (_, i) => i < 50 && i % 10 >= 5);
    const from = { x: 75.4, y: 88.7 };
    const a = ((-90 - 8) * Math.PI) / 180;
    const goal = runSteerGoal({ cols: 10, rows: 10, cell: 16, blocked }, from, stickVec(Math.cos(a) * 60, Math.sin(a) * 60, 50));
    expect(from.y - goal!.y).toBeGreaterThan(20);
  });
});
