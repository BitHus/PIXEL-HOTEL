// SQ2 FIRST VIEW + CAMERA: the per-place zoom floor (S-21: the square never zooms out past the town wall + a ring) and the per-place
// first-view yaw (the square looks north; the compass goes back to it). Pure maths + the yaw state; the rig wiring is checked headless.
import { describe, expect, it } from 'vitest';
import { clampZoom, ISO_PITCH, ISO_VIEW_H, ISO_YAW0, ISO_ZOOM_MAX, ISO_ZOOM_MIN, spanZoomFloor } from './isoCamera.ts';
import { nearestStartYaw, YawCtl } from './yawCtl.ts';

const SCREENS = [[412, 915], [360, 780], [1280, 720], [1920, 1080], [800, 800]] as const;

describe('spanZoomFloor', () => {
  it('no span = the plain minimum', () => {
    expect(spanZoomFloor(null, 412, 915)).toBe(ISO_ZOOM_MIN);
    expect(spanZoomFloor(0, 412, 915)).toBe(ISO_ZOOM_MIN);
  });

  it('at the floor the screen spans at most `span` units of ground, across and in depth, and exactly that on one of them', () => {
    for (const span of [40, 52, 70]) {
      for (const [w, h] of SCREENS) {
        const z = spanZoomFloor(span, w, h);
        const across = (ISO_VIEW_H / z) * (w / h);
        const depth = ISO_VIEW_H / z / Math.sin(ISO_PITCH);
        expect(across).toBeLessThanOrEqual(span + 1e-9);
        expect(depth).toBeLessThanOrEqual(span + 1e-9);
        expect(Math.max(across, depth)).toBeCloseTo(span, 6);
      }
    }
  });

  it('a smaller span = a higher floor; never above the max zoom; clampZoom honours it', () => {
    expect(spanZoomFloor(30, 412, 915)).toBeGreaterThan(spanZoomFloor(52, 412, 915));
    expect(spanZoomFloor(1, 412, 915)).toBe(ISO_ZOOM_MAX);
    const f = spanZoomFloor(52, 412, 915);
    expect(clampZoom(0.1, f)).toBe(f);
    expect(clampZoom(2, f)).toBe(2);
    expect(clampZoom(0.1)).toBe(ISO_ZOOM_MIN);
  });
});

describe('first-view yaw per place', () => {
  it('nearestStartYaw goes to the given home, never several turns away', () => {
    expect(nearestStartYaw(0.2)).toBeCloseTo(ISO_YAW0);
    expect(nearestStartYaw(0.2, 0)).toBeCloseTo(0);
    expect(nearestStartYaw(6.1, 0)).toBeCloseTo(Math.PI * 2);
    expect(nearestStartYaw(-3, 0)).toBeCloseTo(0);
  });

  it('face() jumps (no spring) to the equivalent nearest the yaw now; reset(home) eases back to it', () => {
    const c = new YawCtl(ISO_YAW0 + Math.PI * 2);
    c.face(0);
    expect(c.yaw).toBeCloseTo(Math.PI * 2);
    expect(c.goal).toBeCloseTo(Math.PI * 2);
    expect(c.vel).toBe(0);
    c.nudge(1, false);
    c.reset(0);
    expect(c.goal).toBeCloseTo(Math.PI * 2);
    c.reset();
    expect(c.goal).toBeCloseTo(ISO_YAW0 + Math.PI * 2);
  });
});
