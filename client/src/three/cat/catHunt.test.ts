import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { FurnitureItem, Point } from '@pixel-hotel/shared';
import {
  HUNT_BAT_MS, HUNT_CROUCH_PX, HUNT_FIRST_MS, HUNT_POUNCE_MS, HUNT_RADIUS_PX, HUNT_TOY, HUNT_WIGGLE_MS, crouchSpot, huntPose, huntToys, spawnHunt, stepHunt,
  type CatHunt, type HuntInput, type HuntStep,
} from './catHunt.ts';

const line = (a: Point, b: Point): Point[] => [a, b];
const toy = { uid: 7, x: 200, y: 200 };

/** Runs the hunt with a fixed frame until `until` says stop (or 2 minutes pass); returns every step. */
function run(start: Point, over: Partial<HuntInput> = {}, ms = 120_000, frame = 50): HuntStep[] {
  let h: CatHunt = spawnHunt(0, () => 0);
  let at = start;
  const out: HuntStep[] = [];
  for (let now = 0; now <= ms; now += frame) {
    const s = stepHunt(h, { nowMs: now, dtMs: frame, rng: () => 0.5, cat: at, free: true, toys: [toy], approach: line, reduced: false, ...over });
    h = s.hunt;
    at = { x: s.x, y: s.y };
    out.push(s);
  }
  return out;
}

describe('D25 the cat hunts the plush mouse', () => {
  it('only floor plushes in this room count', () => {
    const it = (uid: number, roomId: number | null, onItemUid: number | null, typeId = HUNT_TOY) => ({ uid, typeId, roomId, x: 10, y: 20, onItemUid }) as unknown as FurnitureItem;
    expect(huntToys([it(1, 3, null), it(2, 3, 9), it(3, 4, null), it(4, 3, null, 'chair')], 3)).toEqual([{ uid: 1, x: 10, y: 20 }]);
  });

  it('waits a while, stalks, wiggles, pounces, bats, then rests', () => {
    const steps = run({ x: 300, y: 200 }, {}, 30_000); // one hunt (the next waits HUNT_REST_MS)
    const phases = steps.map((s) => s.hunt.phase);
    const first = phases.indexOf('stalk');
    expect(first * 50).toBeGreaterThanOrEqual(HUNT_FIRST_MS[0]);
    const order = phases.filter((p, i) => i === 0 || p !== phases[i - 1]);
    expect(order.slice(0, 6)).toEqual(['rest', 'stalk', 'wiggle', 'pounce', 'bat', 'rest']);
    // She ends near the toy (landed on its front), never inside it.
    const lastBat = steps.filter((s) => s.hunt.phase === 'bat').at(-1)!;
    const d = Math.hypot(lastBat.x - toy.x, lastBat.y - toy.y);
    expect(d).toBeGreaterThan(0);
    expect(d).toBeLessThan(HUNT_CROUCH_PX);
    expect(phases.filter((p) => p === 'wiggle').length * 50).toBeGreaterThanOrEqual(HUNT_WIGGLE_MS - 50);
    expect(phases.filter((p) => p === 'bat').length * 50).toBeLessThanOrEqual(HUNT_BAT_MS + 100);
    expect(steps.some((s) => s.leap > 0 && s.leap < 1)).toBe(true);
    expect(phases.filter((p) => p === 'pounce').length * 50).toBeLessThanOrEqual(HUNT_POUNCE_MS + 100);
  });

  it('a toy out of reach, a long way round or no way never starts a hunt', () => {
    expect(run({ x: 200 + HUNT_RADIUS_PX + 5, y: 200 }).every((s) => !s.active)).toBe(true);
    expect(run({ x: 300, y: 200 }, { approach: () => null }).every((s) => !s.active)).toBe(true);
    expect(run({ x: 300, y: 200 }, { approach: (a, b) => [a, { x: a.x, y: a.y + 400 }, b] }).every((s) => !s.active)).toBe(true);
    expect(run({ x: 300, y: 200 }, { toys: [] }).every((s) => !s.active)).toBe(true);
  });

  it('a busy cat (tapped, perched, asleep) drops the hunt at once', () => {
    let h = spawnHunt(0, () => 0);
    let s = stepHunt(h, { nowMs: 20_000, dtMs: 50, rng: () => 0.5, cat: { x: 300, y: 200 }, free: true, toys: [toy], approach: line, reduced: false });
    expect(s.hunt.phase).toBe('stalk');
    h = s.hunt;
    s = stepHunt(h, { nowMs: 20_050, dtMs: 50, rng: () => 0.5, cat: { x: s.x, y: s.y }, free: false, toys: [toy], approach: line, reduced: false });
    expect(s.active).toBe(false);
    expect(s.hunt.phase).toBe('rest');
    expect(s.hunt.nextMs).toBeGreaterThan(20_050 + 40_000);
  });

  it('reduced motion: no wiggle and no leap', () => {
    const steps = run({ x: 300, y: 200 }, { reduced: true });
    expect(steps.some((s) => s.hunt.phase === 'bat')).toBe(true);
    expect(steps.every((s) => s.wiggle === 0 && s.leap === 0)).toBe(true);
  });

  it('the crouch spot sits HUNT_CROUCH_PX from the toy on her side, and the pose stays finite', () => {
    fc.assert(
      fc.property(fc.integer({ min: -500, max: 500 }), fc.integer({ min: -500, max: 500 }), (x, y) => {
        if (x === toy.x && y === toy.y) return true;
        const c = crouchSpot({ x, y }, toy);
        return Math.abs(Math.hypot(c.x - toy.x, c.y - toy.y) - HUNT_CROUCH_PX) < 1e-6;
      }),
    );
    for (const t of [0, 1.3, 1e6]) for (const v of Object.values(huntPose({ crouch: 1, wiggle: 1, leap: 0.5, bat: 1 }, t))) expect(Number.isFinite(v)).toBe(true);
    for (const v of Object.values(huntPose({ crouch: 0, wiggle: 0, leap: 0, bat: 0 }, 3))) expect(Math.abs(v)).toBe(0);
  });
});
