import { describe, expect, it } from 'vitest';
import { catStools, petPerch, spawnPerch, stepCatPerch, type CatPerch, type CatPerchInput, type CatStool } from './catStool.ts';
import { CAT_JUMP_MS, CAT_STOOL_STAY_MS, CAT_STOOL_WAIT_MS } from './config.ts';
import { createNewPlayer, OPENING_BEFORE_22DEC } from './newPlayer.ts';
import type { Point } from './types.ts';

const stool: CatStool = { uid: 7, index: 0, typeId: 'bar_stool', x: 100, y: 100 };
const input = (nowMs: number, over: Partial<CatPerchInput> = {}): CatPerchInput => ({
  nowMs,
  dtMs: 100,
  rng: () => 0,
  stools: [stool],
  taken: () => false,
  approach: (from) => [from, { x: 100, y: 130 }],
  ...over,
});

/** Runs the perch until it reaches `phase` (at most 30 s). */
function run(perch: CatPerch, cat: Point, from: number, phase: CatPerch['phase'], over: Partial<CatPerchInput> = {}) {
  let p = perch;
  let at = cat;
  for (let t = from; t < from + 60_000; t += 100) {
    const r = stepCatPerch(p, at, input(t, over));
    p = r.perch;
    at = { x: r.x, y: r.y };
    if (p.phase === phase) return { p, at, t, r };
  }
  throw new Error(`never ${phase}`);
}

describe('the cat and an empty stool', () => {
  it('finds the stools of the start tavern', () => {
    const s = createNewPlayer(OPENING_BEFORE_22DEC);
    expect(catStools(s.items, s.player.shopRoomId).length).toBeGreaterThan(0);
  });

  it('waits, walks over, hops up, stays and hops down again', () => {
    const start = spawnPerch(0, () => 0);
    expect(stepCatPerch(start, { x: 10, y: 130 }, input(CAT_STOOL_WAIT_MS[0] - 1)).perch.phase).toBe('floor');
    const up = run(start, { x: 10, y: 130 }, CAT_STOOL_WAIT_MS[0], 'up');
    expect(up.at).toEqual({ x: 100, y: 100 });
    expect(up.r.lift).toBe(1);
    const down = run(up.p, up.at, up.t, 'down');
    expect(down.t - up.t).toBeGreaterThanOrEqual(CAT_STOOL_STAY_MS[0]);
    const floor = run(down.p, down.at, down.t, 'floor');
    expect(floor.t - down.t).toBeLessThanOrEqual(CAT_JUMP_MS + 100);
    expect(floor.at).toEqual({ x: 100, y: 130 });
  });

  it('gives the stool to a guest at once and never picks a taken one', () => {
    const up = run(spawnPerch(0, () => 0), { x: 10, y: 130 }, 0, 'up');
    expect(stepCatPerch(up.p, up.at, input(up.t + 100, { taken: () => true })).perch.phase).toBe('down');
    const r = stepCatPerch(spawnPerch(0, () => 0), { x: 10, y: 130 }, input(CAT_STOOL_WAIT_MS[0], { taken: () => true }));
    expect(r.perch.phase).toBe('floor');
  });

  it('a pet keeps her up longer', () => {
    const up = run(spawnPerch(0, () => 0), { x: 10, y: 130 }, 0, 'up');
    const p = petPerch(up.p, up.t + CAT_STOOL_STAY_MS[0] - 100);
    expect(p.phase === 'up' && up.p.phase === 'up' && p.until > up.p.until).toBe(true);
  });
});
