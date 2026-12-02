// FREE CAMERA ROTATION: the pure yaw state, the twist dead zone, and the screen -> world mapping at arbitrary yaw.
import { describe, expect, it } from 'vitest';
import { backWallsShow } from '../room/itemPose.ts';
import { cameraOffset, ISO_PITCH, panGround, viewYaw } from './isoCamera.ts';
import { groundDir } from './moveMode.ts';
import { angleDelta, nearestQuarter, SPIN_RAD_PER_S, settleGoal, TURN_STEP_FREE, TWIST_DEAD_RAD, TWIST_START, twistStep, wallsYaw, YawCtl } from './yawCtl.ts';

const YAWS = [0, 0.3, 0.785, 1.2, 2.5, 3.14, -1.1, -2.9, 5.5, 12.3];

describe('screen drag -> world delta at any yaw', () => {
  it('the floor follows the finger: a drag right moves the view along screen-left, any yaw', () => {
    for (const yaw of YAWS) {
      const g = panGround(10, 0, yaw, 0.05);
      // Screen right on the ground at this yaw (from the camera's own offset).
      const o = cameraOffset(yaw);
      const f = { x: -o.x, z: -o.z };
      const l = Math.hypot(f.x, f.z);
      const right = { x: -f.z / l, z: f.x / l };
      // The ground is dragged right = the camera moves left by dx * perPx.
      expect(g.x * right.x + g.z * right.z).toBeCloseTo(-0.5, 6);
      expect(g.x * (f.x / l) + g.z * (f.z / l)).toBeCloseTo(0, 6);
    }
  });
  it('a drag up moves the view forward (away from the camera) by dy / sin(pitch)', () => {
    for (const yaw of YAWS) {
      const g = panGround(0, -10, yaw, 0.05);
      const o = cameraOffset(yaw);
      const l = Math.hypot(o.x, o.z);
      // The finger drags up, the floor up: the camera slides toward the camera side (backwards).
      expect(g.x * (o.x / l) + g.z * (o.z / l)).toBeCloseTo(0.5 / Math.sin(ISO_PITCH), 6);
    }
  });
  it('the stick pushed up walks away from the camera, right walks to screen right, at any yaw', () => {
    for (const yaw of YAWS) {
      const o = cameraOffset(yaw);
      const l = Math.hypot(o.x, o.z);
      const away = { x: -o.x / l, z: -o.z / l };
      const up = groundDir(0, -1, o.x, o.z);
      expect(up.x).toBeCloseTo(away.x, 6);
      expect(up.z).toBeCloseTo(away.z, 6);
      const right = groundDir(1, 0, o.x, o.z);
      expect(right.x * away.x + right.z * away.z).toBeCloseTo(0, 6);
      // Screen right = the pan's right vector (cos yaw, -sin yaw).
      expect(right.x).toBeCloseTo(Math.cos(yaw), 6);
      expect(right.z).toBeCloseTo(-Math.sin(yaw), 6);
    }
  });
});

describe('twist', () => {
  it('a small wobble (a pure pinch) never rotates', () => {
    let s = TWIST_START;
    let applied = 0;
    for (const d of [0.02, -0.03, 0.04, -0.02, 0.03, 0.01]) {
      const r = twistStep(s, d);
      s = r.state;
      applied += r.applied;
    }
    expect(applied).toBe(0);
    expect(s.engaged).toBe(false);
  });
  it('a real twist engages past the dead zone without a jump, then follows every change', () => {
    let s = TWIST_START;
    let total = 0;
    for (let i = 0; i < 20; i++) {
      const r = twistStep(s, 0.02);
      s = r.state;
      total += r.applied;
    }
    expect(s.engaged).toBe(true);
    expect(total).toBeCloseTo(20 * 0.02 - TWIST_DEAD_RAD, 6);
    expect(twistStep(s, -0.05).applied).toBeCloseTo(-0.05, 9);
  });
  it('angleDelta wraps over the +-pi line', () => {
    expect(angleDelta(3.0, -3.0)).toBeCloseTo(2 * Math.PI - 6.0, 9);
    expect(angleDelta(-3.0, 3.0)).toBeCloseTo(6.0 - 2 * Math.PI, 9);
  });
});

describe('YawCtl', () => {
  it('a free drag settles where it was let go, a snapped one on a quarter', () => {
    const free = new YawCtl(viewYaw(0));
    free.rotate(0.4, 0);
    free.end(500, false);
    expect(free.goal).toBeCloseTo(viewYaw(0) + 0.4, 9);
    const snapped = new YawCtl(viewYaw(0));
    snapped.rotate(0.4, 0);
    snapped.end(500, true);
    expect(snapped.goal).toBeCloseTo(viewYaw(0), 9);
  });
  it('eases to the goal without overshoot and stops', () => {
    const c = new YawCtl(viewYaw(0));
    c.nudge(1, false);
    let last = c.yaw;
    for (let i = 0; i < 200; i++) {
      c.update(1 / 60);
      expect(c.yaw).toBeGreaterThanOrEqual(last - 1e-9);
      expect(c.yaw).toBeLessThanOrEqual(c.goal + 1e-9);
      last = c.yaw;
    }
    expect(c.yaw).toBeCloseTo(viewYaw(0) + TURN_STEP_FREE, 4);
  });
  it('the same turn at 30 and 144 fps ends at the same yaw (frame-rate independent)', () => {
    const run = (fps: number): number => {
      const c = new YawCtl(viewYaw(0));
      c.nudge(-1, false);
      for (let i = 0; i < fps * 0.5; i++) c.update(1 / fps);
      return c.yaw;
    };
    expect(run(30)).toBeCloseTo(run(144), 3);
  });
  it('snapped nudge turns a whole quarter; spin runs while held and settles on a quarter when snapped', () => {
    const c = new YawCtl(viewYaw(0));
    c.nudge(1, true);
    expect(c.goal).toBeCloseTo(viewYaw(1), 9);
    const s = new YawCtl(viewYaw(0));
    s.spin(1, false);
    s.update(0.5);
    expect(s.goal).toBeCloseTo(viewYaw(0) + SPIN_RAD_PER_S * 0.5, 9);
    s.spin(0, true);
    expect(s.goal).toBeCloseTo(nearestQuarter(viewYaw(0) + SPIN_RAD_PER_S * 0.5), 9);
  });
  it('reset goes back to the first view the short way', () => {
    const c = new YawCtl(viewYaw(0) + 6 * Math.PI + 0.3);
    c.reset();
    expect(Math.cos(c.goal)).toBeCloseTo(Math.cos(viewYaw(0)), 9);
    expect(Math.abs(c.goal - c.yaw)).toBeLessThanOrEqual(Math.PI + 1e-9);
  });
  it('a hard flick is capped', () => {
    expect(Math.abs(settleGoal(0, 1000, false))).toBeLessThanOrEqual(Math.PI);
  });
});

describe('back walls for wall items', () => {
  it('wallsYaw turns the shorter way to a view that shows the walls, and leaves a showing view alone', () => {
    for (const yaw of YAWS) {
      const w = wallsYaw(yaw);
      expect(backWallsShow(Math.cos(w))).toBe(true);
      expect(Math.abs(w - yaw)).toBeLessThanOrEqual(Math.PI - 1.3 + 1e-9);
      if (Math.cos(yaw) >= 0.2) expect(w).toBe(yaw);
    }
  });
});
