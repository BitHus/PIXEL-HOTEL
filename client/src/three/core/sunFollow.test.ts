import { describe, expect, it } from 'vitest';
import { followStep, lightAxes, shadowTexel, snapShadowCentre, SUN_FOLLOW_COARSE, type V3 } from './sunFollow.ts';

const OFFSET: V3 = { x: -14, y: 23.4, z: 10 }; // the stage's sun
const ORIGIN: V3 = { x: 5, y: 0.6, z: 5 };
const dot = (a: V3, b: V3): number => a.x * b.x + a.y * b.y + a.z * b.z;
const sub = (a: V3, b: V3): V3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });

describe('TM3 sun follow: texel-snapped shadow box', () => {
  it('the light axes are unit vectors at right angles to each other and to the light direction', () => {
    const { right, up } = lightAxes(OFFSET);
    expect(Math.hypot(right.x, right.y, right.z)).toBeCloseTo(1, 9);
    expect(Math.hypot(up.x, up.y, up.z)).toBeCloseTo(1, 9);
    expect(dot(right, up)).toBeCloseTo(0, 9);
    expect(dot(right, OFFSET)).toBeCloseTo(0, 9);
    expect(dot(up, OFFSET)).toBeCloseTo(0, 9);
    expect(right.y).toBeCloseTo(0, 9);
  });

  it('the follow step is a whole number of texels near the coarse step, for every quality tier map size', () => {
    for (const size of [2048, 1024, 512]) {
      const texel = shadowTexel(40, size);
      const step = followStep(texel, SUN_FOLLOW_COARSE);
      expect(step / texel).toBeCloseTo(Math.round(step / texel), 9);
      expect(Math.abs(step - SUN_FOLLOW_COARSE)).toBeLessThanOrEqual(texel / 2 + 1e-9);
    }
    expect(followStep(2, 1)).toBe(2); // never under one texel
  });

  it('the snapped centre sits on the texel grid of the light (whole steps from the origin) and stays close to the avatar', () => {
    const step = followStep(shadowTexel(40, 2048), SUN_FOLLOW_COARSE);
    const { right, up } = lightAxes(OFFSET);
    for (let i = 0; i < 200; i++) {
      const at: V3 = { x: (i * 7.31) % 48, y: 0.6, z: (i * 3.77) % 36 };
      const c = snapShadowCentre(at, ORIGIN, OFFSET, step);
      const rel = sub(c, ORIGIN);
      for (const axis of [right, up]) {
        const n = dot(rel, axis) / step;
        expect(Math.abs(n - Math.round(n))).toBeLessThan(1e-6);
      }
      const moved = sub(c, at);
      expect(Math.hypot(dot(moved, right), dot(moved, up))).toBeLessThanOrEqual(step * Math.SQRT1_2 + 1e-6);
      expect(c.y).toBeCloseTo(ORIGIN.y, 9); // it stays on the ground plane
      expect(Math.hypot(moved.x, moved.z)).toBeLessThan(step * 1.5);
    }
  });

  it('a small walk does not move the box at all, a long walk moves it by whole steps (no shimmer), and snapping is stable', () => {
    const step = followStep(shadowTexel(40, 1024), SUN_FOLLOW_COARSE);
    const { right, up } = lightAxes(OFFSET);
    let moves = 0;
    let last = snapShadowCentre({ x: 10, y: 0.6, z: 10 }, ORIGIN, OFFSET, step);
    expect(snapShadowCentre(last, ORIGIN, OFFSET, step).x).toBeCloseTo(last.x, 9);
    for (let i = 1; i <= 400; i++) {
      const c = snapShadowCentre({ x: 10 + i * 0.02, y: 0.6, z: 10 + i * 0.01 }, ORIGIN, OFFSET, step);
      const d = sub(c, last);
      const len = Math.hypot(d.x, d.y, d.z);
      if (len > 1e-9) {
        moves++;
        for (const axis of [right, up]) {
          const n = dot(d, axis) / step;
          expect(Math.abs(n - Math.round(n))).toBeLessThan(1e-6);
        }
      }
      last = c;
    }
    // 8 units east + 4 south in 400 frames: the box moved a handful of times, not every frame.
    expect(moves).toBeGreaterThan(4);
    expect(moves).toBeLessThan(30);
  });
});
