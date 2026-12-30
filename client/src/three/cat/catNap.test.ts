import { describe, expect, it } from 'vitest';
import { createRoom, doorY, roomApart, type FurnitureItem, type Point } from '@pixel-hotel/shared';
import { NAP_FIRST_MS, NAP_MIN_WARMTH, NAP_PATH_MAX_PX, napRugs, spawnNap, stepNap, tavernHearthSpot, type NapInput } from './catNap.ts';

const item = (uid: number, typeId: string, x: number, y: number, extra: Partial<FurnitureItem> = {}): FurnitureItem => ({ uid, typeId, roomId: 1, x, y, facing: 'down', ...extra }) as FurnitureItem;
const line = (a: Point, b: Point): Point[] => [a, b];
const half = (): number => 0.5;

describe('D25 the cat picks the warmest rug', () => {
  it('ranks the rugs by the lights near them; no lights = no warmth', () => {
    const items = [item(1, 'rug', 100, 300), item(2, 'swirl_rug', 400, 300), item(3, 'stove', 420, 260), item(4, 'rug', 100, 300, { roomId: 2 })];
    const r = napRugs(items, 1);
    expect(r.map((x) => x.uid)).toEqual([2, 1]);
    expect(r[0]!.warmth).toBeGreaterThan(r[1]!.warmth);
    expect(napRugs([item(1, 'rug', 100, 300)], 1)[0]!.warmth).toBe(0);
    // A rug on a table is not on the floor.
    expect(napRugs([item(1, 'rug', 100, 300, { onItemUid: 9 })], 1)).toEqual([]);
  });

  it('tester 18 Dec: the tavern built-in hearth warms a rug with no placed light near it, enough for a nap', () => {
    const room = createRoom(2, 'shop', 1, 1, 'square_shop');
    const hearth = tavernHearthSpot(room);
    expect(hearth).toEqual({ x: 16, y: doorY(room) - 2.6 * 32 });
    // The big tavern has it on the back wall, by the bar.
    const big = createRoom(2, 'shop', 1, 1);
    expect(tavernHearthSpot(big).y).toBe(roomApart(big)!.shift + 16);
    const items = [item(1, 'rug', 48, hearth.y + 16), item(2, 'rug', 600, 300)];
    expect(napRugs(items, 1).every((r) => r.warmth === 0)).toBe(true);
    const warm = napRugs(items, 1, [hearth]);
    expect(warm[0]!.uid).toBe(1);
    expect(warm[0]!.warmth).toBeGreaterThanOrEqual(NAP_MIN_WARMTH);
    expect(warm[0]!.warmth).toBeGreaterThan(warm[1]!.warmth);
  });

  it('rests first, then walks to the warmest rug, sleeps, wakes', () => {
    const rugs = napRugs([item(1, 'rug', 200, 232), item(3, 'stove', 200, 200)], 1);
    const inp = (nowMs: number, cat: Point, dtMs = 100, free = true): NapInput => ({ nowMs, dtMs, rng: half, cat, free, rugs, approach: line });
    let n = spawnNap(0, half);
    expect(stepNap(n, inp(NAP_FIRST_MS[0] - 1, { x: 100, y: 200 })).active).toBe(false);
    let s = stepNap(n, inp(40_000, { x: 100, y: 200 }));
    expect(s.active).toBe(true);
    expect(s.nap.phase).toBe('walk');
    n = s.nap;
    let cat = { x: s.x, y: s.y };
    let t = 40_000;
    for (let i = 0; i < 200 && n.phase === 'walk'; i++) {
      t += 100;
      s = stepNap(n, inp(t, cat));
      n = s.nap;
      cat = { x: s.x, y: s.y };
    }
    expect(n.phase).toBe('sleep');
    expect(s.asleep).toBe(true);
    expect(Math.hypot(cat.x - rugs[0]!.x, cat.y - rugs[0]!.y)).toBeLessThan(0.01);
    // A tap (not free) wakes her at once.
    expect(stepNap(n, inp(t + 100, cat, 100, false)).nap.phase).toBe('rest');
    // Left alone she wakes when the nap is over.
    expect(stepNap(n, inp(n.nextMs, cat)).nap.phase).toBe('rest');
  });

  it('never naps on a cold rug, a far rug, or one that moved', () => {
    const cold = napRugs([item(1, 'rug', 200, 232)], 1);
    expect(stepNap(spawnNap(0, half), { nowMs: 60_000, dtMs: 100, rng: half, cat: { x: 0, y: 0 }, free: true, rugs: cold, approach: line }).active).toBe(false);
    const warm = napRugs([item(1, 'rug', 2000, 232), item(3, 'stove', 2000, 200)], 1);
    expect(stepNap(spawnNap(0, half), { nowMs: 60_000, dtMs: 100, rng: half, cat: { x: 2000 - NAP_PATH_MAX_PX - 50, y: 200 }, free: true, rugs: warm, approach: line }).active).toBe(false);
    const s = stepNap(spawnNap(0, half), { nowMs: 60_000, dtMs: 100, rng: half, cat: { x: 1900, y: 200 }, free: true, rugs: warm, approach: line });
    expect(s.active).toBe(true);
    const moved = warm.map((r) => ({ ...r, x: r.x + 32 }));
    expect(stepNap(s.nap, { nowMs: 60_100, dtMs: 100, rng: half, cat: { x: s.x, y: s.y }, free: true, rugs: moved, approach: line }).active).toBe(false);
  });
});
