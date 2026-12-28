import { describe, expect, it } from 'vitest';
import { easeToward, FOLLOW_GAP, KEEP_OFF, keepOff, pushTrail, TRAIL_MAX, trailPoint, type TrailPoint } from './companionTrail.ts';

const walk = (trail: TrailPoint[], from: number, to: number, step = 0.1): void => {
  for (let x = from; x <= to + 1e-9; x += step) pushTrail(trail, { x, y: 0, z: 0 });
};

describe('carnival pet trail', () => {
  it('keeps FOLLOW_GAP behind the avatar along its own footsteps', () => {
    const t: TrailPoint[] = [];
    walk(t, 0, 3);
    const p = trailPoint(t, FOLLOW_GAP)!;
    expect(p.x).toBeCloseTo(3 - FOLLOW_GAP, 5);
    expect(p.z).toBe(0);
  });
  it('follows round a corner instead of cutting across it', () => {
    const t: TrailPoint[] = [];
    walk(t, 0, 2);
    for (let z = 0.1; z <= 0.5 + 1e-9; z += 0.1) pushTrail(t, { x: 2, y: 0, z });
    const p = trailPoint(t, FOLLOW_GAP)!;
    // 0.5 up the side, the other 0.45 back along the first leg: on the path, not on the diagonal.
    expect(p.z).toBeCloseTo(0, 5);
    expect(p.x).toBeCloseTo(2 - (FOLLOW_GAP - 0.5), 5);
  });
  it('a jump (new room) starts the trail again', () => {
    const t: TrailPoint[] = [];
    walk(t, 0, 2);
    expect(pushTrail(t, { x: 20, y: 0, z: 20 })).toBe('jump');
    expect(t.length).toBe(1);
    expect(trailPoint(t, FOLLOW_GAP)).toEqual({ x: 20, y: 0, z: 20 });
  });
  it('never grows past TRAIL_MAX', () => {
    const t: TrailPoint[] = [];
    walk(t, 0, 30);
    let len = 0;
    for (let i = 1; i < t.length; i++) len += Math.abs(t[i]!.x - t[i - 1]!.x);
    expect(len).toBeLessThanOrEqual(TRAIL_MAX + 0.2);
  });
  it('an empty trail has no point; easing lands on the target smoothly', () => {
    expect(trailPoint([], 1)).toBeNull();
    const a = easeToward(0, 1, 0.016, 8);
    expect(a).toBeGreaterThan(0);
    expect(a).toBeLessThan(1);
    expect(easeToward(0, 1, 10, 8)).toBeCloseTo(1, 5);
  });
});

it('28 DEC: a walking pet never stands in the doll, and never in front of it', () => {
  const me = { x: 5, z: 5 };
  const far = { x: 5, z: 4 };
  expect(keepOff(far, me, 0)).toBe(far);
  // Just arrived (on the doll), and walked back over its own footsteps (in front): behind the shoulder.
  for (const goal of [{ x: 5, z: 5 }, { x: 5.1, z: 5.5 }]) for (const yaw of [0, 1, Math.PI, -2]) {
    const p = keepOff(goal, me, yaw);
    expect(Math.hypot(p.x - me.x, p.z - me.z)).toBeGreaterThanOrEqual(KEEP_OFF - 1e-9);
    expect((p.x - me.x) * Math.sin(yaw) + (p.z - me.z) * Math.cos(yaw)).toBeLessThanOrEqual(1e-9);
  }
  // A little behind: further along the same line.
  expect(keepOff({ x: 5, z: 4.6 }, me, 0)).toEqual({ x: 5, z: 5 - KEEP_OFF });
});
