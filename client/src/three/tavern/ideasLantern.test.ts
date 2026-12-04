import { describe, expect, it } from 'vitest';
import { FIREFLY_MS, fireflyAt, firefliesOut, LANTERN_ARM_MS, LANTERN_COUNT, LANTERN_DARK_FIRST_MS, LANTERN_DARK_STEP_MS, LANTERN_NOTES, lanternChime, lanternSpots, newLanterns, stepLanterns, type LanternEvent, type LanternState } from './ideasLantern.ts';

const FLOOR = { x: 0, y: 64, w: 448, h: 384 };
const DOOR = { x: 64, y: 448, w: 64, h: 16 };
const SPOTS = lanternSpots(FLOOR, DOOR);
const ALL_DARK = LANTERN_DARK_FIRST_MS + LANTERN_COUNT * LANTERN_DARK_STEP_MS;

function run(s: LanternState, steps: [boolean, { x: number; y: number } | null, number][]): { s: LanternState; ev: LanternEvent[] } {
  const ev: LanternEvent[] = [];
  for (const [open, at, now] of steps) {
    const r = stepLanterns(s, SPOTS, open, at, now);
    s = r.state;
    ev.push(...r.events);
  }
  return { s, ev };
}

describe('N5 lantern walk', () => {
  it('five posts along the front edge, outside the floor, none in the doorway, left to right', () => {
    expect(SPOTS).toHaveLength(5);
    for (const p of SPOTS) {
      expect(p.y).toBeGreaterThan(FLOOR.y + FLOOR.h);
      expect(p.x).toBeGreaterThanOrEqual(FLOOR.x);
      expect(p.x).toBeLessThanOrEqual(FLOOR.x + FLOOR.w);
      expect(p.x > DOOR.x - 14 && p.x < DOOR.x + DOOR.w + 14).toBe(false);
    }
    for (let i = 1; i < SPOTS.length; i++) expect(SPOTS[i]!.x).toBeGreaterThan(SPOTS[i - 1]!.x);
    expect(lanternSpots(FLOOR, null)).toHaveLength(5);
  });
  it('open = all burn and nothing happens', () => {
    const s = newLanterns(true);
    const r = run(s, [[true, SPOTS[0]!, 0], [true, SPOTS[1]!, 99_999]]);
    expect(r.ev).toEqual([]);
    expect(r.s.lit).toEqual([true, true, true, true, true]);
  });
  it('closing: the lamps go dark one by one, in order', () => {
    const r = run(newLanterns(true), [[false, null, 1000], [false, null, 1000 + LANTERN_DARK_FIRST_MS], [false, null, 1000 + LANTERN_DARK_FIRST_MS + LANTERN_DARK_STEP_MS], [false, null, 1000 + ALL_DARK]]);
    expect(r.ev).toEqual([{ t: 'dark', i: 0 }, { t: 'dark', i: 1 }, { t: 'dark', i: 2 }, { t: 'dark', i: 3 }, { t: 'dark', i: 4 }]);
    expect(r.s.lit).toEqual([false, false, false, false, false]);
    expect(r.s.phase).toBe('walk');
  });
  it('a lamp beside you does not blink straight back on; walking past lights it, each a step higher; five = fireflies for a minute', () => {
    let { s, ev } = run(newLanterns(true), [[false, SPOTS[0]!, 0], [false, SPOTS[0]!, LANTERN_DARK_FIRST_MS + 10]]);
    expect(ev).toEqual([{ t: 'dark', i: 0 }]);
    const t0 = ALL_DARK + LANTERN_ARM_MS;
    ({ s, ev } = run(s, [[false, SPOTS[0]!, t0], [false, { x: SPOTS[2]!.x, y: SPOTS[2]!.y - 30 }, t0 + 100], [false, { x: SPOTS[2]!.x, y: SPOTS[2]!.y - 30 }, t0 + 200]]));
    expect(ev.filter((e) => e.t === 'lit')).toEqual([{ t: 'lit', i: 0, n: 1 }, { t: 'lit', i: 2, n: 2 }]);
    expect(firefliesOut(s, t0 + 200)).toBe(false);
    ({ s, ev } = run(s, [[false, SPOTS[1]!, t0 + 300], [false, SPOTS[3]!, t0 + 400], [false, SPOTS[4]!, t0 + 500]]));
    expect(ev).toEqual([{ t: 'lit', i: 1, n: 3 }, { t: 'lit', i: 3, n: 4 }, { t: 'lit', i: 4, n: 5 }, { t: 'all' }]);
    expect(s.phase).toBe('done');
    expect(s.lit.every(Boolean)).toBe(true);
    expect(firefliesOut(s, t0 + 500 + FIREFLY_MS - 1)).toBe(true);
    expect(firefliesOut(s, t0 + 500 + FIREFLY_MS)).toBe(false);
    // Standing there afterwards does nothing more.
    expect(run(s, [[false, SPOTS[0]!, t0 + 5000]]).ev).toEqual([]);
    expect(run(s, [[false, SPOTS[0]!, t0 + 600 + FIREFLY_MS]]).s.firefliesUntil).toBe(0);
  });
  it('far away lights nothing; not in the tavern lights nothing', () => {
    const t = ALL_DARK + LANTERN_ARM_MS + 1;
    const r = run(newLanterns(true), [[false, null, 0], [false, { x: SPOTS[0]!.x, y: SPOTS[0]!.y - 200 }, t], [false, null, t + 1]]);
    expect(r.ev.some((e) => e.t === 'lit')).toBe(false);
  });
  it('a game that starts closed has dark lamps that can be lit at once; opening resets everything', () => {
    let { s, ev } = run(newLanterns(false), [[false, SPOTS[4]!, 5]]);
    expect(ev).toEqual([{ t: 'lit', i: 4, n: 1 }]);
    ({ s, ev } = run(s, [[true, null, 10]]));
    expect(ev).toEqual([{ t: 'reopen' }]);
    expect(s).toMatchObject({ phase: 'open', lit: [true, true, true, true, true], relit: [false, false, false, false, false], firefliesUntil: 0 });
  });
  it('the chime rises and the fifth ends on a tail', () => {
    const firsts = [1, 2, 3, 4, 5].map((n) => lanternChime(n)[0]![0]);
    for (let i = 1; i < firsts.length; i++) expect(firsts[i]!).toBeGreaterThan(firsts[i - 1]!);
    expect(firsts[0]).toBe(LANTERN_NOTES[0]);
    expect(lanternChime(5).length).toBeGreaterThan(lanternChime(4).length);
    expect(lanternChime(99)).toEqual(lanternChime(5));
    expect(lanternChime(0)).toEqual(lanternChime(1));
  });
  it('fireflies stay near the middle; reduced motion = still', () => {
    for (let i = 0; i < 12; i++) {
      const a = fireflyAt(i, 12, 3, false, 4, 3);
      expect(Math.abs(a.x)).toBeLessThanOrEqual(4.5);
      expect(Math.abs(a.z)).toBeLessThanOrEqual(3.5);
      expect(a.y).toBeGreaterThan(0.4);
      expect(a.glow).toBeGreaterThanOrEqual(0);
      expect(fireflyAt(i, 12, 3, true, 4, 3)).toEqual(fireflyAt(i, 12, 77, true, 4, 3));
    }
  });
});
