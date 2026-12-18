// U15 THE GUIDE FROG: seat, hops, squash and stretch, puff and croak timing.
import { describe, expect, it } from 'vitest';
import { croakNow, FROG_HOP_MAX, FROG_PUFF_EVERY_MS, FROG_SEAT_GAP, frogHops, frogLeave, frogSeat, frogStart, hopPose, throatPuff } from './guideFrog.ts';

const dist = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z);

describe('guide frog (U15)', () => {
  it('sits beside the target on the player side, never further than the player', () => {
    const t = { x: 5, z: 5 };
    const s = frogSeat(t, { x: 5, z: 9 });
    expect(dist(s, t)).toBeCloseTo(FROG_SEAT_GAP);
    expect(s.z).toBeGreaterThan(5);
    expect(dist(frogSeat(t, { x: 5.3, z: 5 }), t)).toBeCloseTo(0.3);
    expect(frogSeat(t, t)).toEqual({ x: 5 + FROG_SEAT_GAP, z: 5 });
  });
  it('pops up beside the player, not on it', () => {
    const p = { x: 2, z: 2 };
    expect(dist(frogStart(p, { x: 6, z: 2 }), p)).toBeGreaterThan(0.3);
    expect(dist(frogStart(p, p), p)).toBeGreaterThan(0.3);
  });
  it('hops of equal length, none over the max, ending on the seat', () => {
    const hops = frogHops({ x: 0, z: 0 }, { x: 3, z: 0 });
    expect(hops.length).toBe(Math.ceil(3 / FROG_HOP_MAX));
    expect(hops.at(-1)).toEqual({ x: 3, z: 0 });
    let prev = { x: 0, z: 0 };
    for (const h of hops) {
      expect(dist(prev, h)).toBeLessThanOrEqual(FROG_HOP_MAX + 1e-9);
      prev = h;
    }
    expect(frogHops({ x: 1, z: 1 }, { x: 1, z: 1 })).toEqual([]);
    const away = frogLeave({ x: 1, z: 0 }, { x: 0, z: 0 });
    expect(away.every((a) => a.x > 1)).toBe(true);
  });
  it('a hop squashes, stretches, arcs and lands at rest', () => {
    const crouch = hopPose(0.15);
    expect(crouch.sy).toBeLessThan(1);
    expect(crouch.sxz).toBeGreaterThan(1);
    expect(crouch.lift).toBe(0);
    const up = hopPose(0.25);
    expect(up.sy).toBeGreaterThan(1);
    expect(up.lift).toBeGreaterThan(0);
    const top = hopPose(0.5);
    expect(top.lift).toBeGreaterThan(up.lift);
    const land = hopPose(0.9);
    expect(land.sy).toBeLessThan(1);
    expect(land.along).toBe(1);
    const end = hopPose(1);
    expect(end.sy).toBeCloseTo(1);
    expect(end.lift).toBe(0);
    for (let k = 0; k <= 1; k += 0.05) {
      const p = hopPose(k);
      expect(p.sy * p.sxz * p.sxz).toBeGreaterThan(0.85); // volume roughly kept
      expect(p.sy * p.sxz * p.sxz).toBeLessThan(1.2);
    }
  });
  it('the throat puffs once per period; a croak with the first puff and every third', () => {
    expect(throatPuff(0)).toBe(1);
    expect(throatPuff(260)).toBeGreaterThan(1.8);
    expect(throatPuff(1200)).toBe(1);
    expect(croakNow(-1, 0)).toBe(true);
    expect(croakNow(0, 100)).toBe(false);
    expect(croakNow(FROG_PUFF_EVERY_MS - 1, FROG_PUFF_EVERY_MS)).toBe(false);
    expect(croakNow(3 * FROG_PUFF_EVERY_MS - 1, 3 * FROG_PUFF_EVERY_MS)).toBe(true);
  });
});
