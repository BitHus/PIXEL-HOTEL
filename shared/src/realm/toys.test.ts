import { describe, expect, it } from 'vitest';
import { REALM_JUMP_APEX, REALM_MOVE_SPEED } from '../config/realm.ts';
import { REALM_SPRING_APEX, REALM_SPRING_JUMP_APEX, REALM_SPRING_MIN_APEX } from '../config/toys.ts';
import { kindIndex, setCell, type RealmGrid } from './grid.ts';
import { motionIdle, motionOf, springLandApex, stepMotion, type RealmMotion } from './jump.ts';
import { flat } from './testKit.ts';
import { realmSongNote, realmToyAt, realmToyUnder } from './toys.ts';

const DT = 16;
const run = (g: RealmGrid, m: RealmMotion, frames: number, dx = 0, jumpAt: ReadonlySet<number> = new Set()) => {
  let cur = m;
  let maxH = m.h;
  const bounces: number[] = [];
  for (let f = 0; f < frames; f++) {
    const r = stepMotion(g, cur, dx, 0, DT, jumpAt.has(f));
    cur = r.m;
    maxH = Math.max(maxH, cur.h);
    if (r.bounce) bounces.push(r.bounce.apex);
  }
  return { m: cur, maxH, bounces };
};
const step = (REALM_MOVE_SPEED * DT) / 1000;

/** flat() with a spring cushion as the top block at (x, 3, z) (stand level stays 4). */
function withSpring(x: number, z: number): RealmGrid {
  const g = flat();
  setCell(g, x, 3, z, kindIndex(g, 'spring_cushion'));
  return g;
}

describe('C3 toys on the realm grid', () => {
  it('reads the toy use of a placed kind, null for terrain and air', () => {
    const g = flat();
    setCell(g, 1, 3, 1, kindIndex(g, 'song_block'));
    setCell(g, 2, 3, 1, kindIndex(g, 'call_bell'));
    expect(realmToyAt(g, 1, 3, 1)).toBe('song');
    expect(realmToyAt(g, 2, 3, 1)).toBe('bell');
    expect(realmToyAt(g, 3, 3, 1)).toBeNull(); // grass
    expect(realmToyAt(g, 3, 5, 1)).toBeNull(); // air
    expect(realmToyUnder(g, 1.5, 4, 1.5)).toBe('song');
  });

  it('a song block plays its height plus the tile under it, a staircase plays a scale', () => {
    const g = flat();
    setCell(g, 1, 4, 1, kindIndex(g, 'song_block')); // on grass: tile 0, y 4
    setCell(g, 2, 3, 1, kindIndex(g, 'planks'));
    setCell(g, 2, 4, 1, kindIndex(g, 'song_block')); // on planks: +1
    setCell(g, 3, 4, 1, kindIndex(g, 'song_block'));
    setCell(g, 3, 5, 1, kindIndex(g, 'song_block')); // a song block on a song block: y 5
    expect(realmSongNote(g, 1, 4, 1)).toBe(4);
    expect(realmSongNote(g, 2, 4, 1)).toBe(5);
    expect(realmSongNote(g, 3, 5, 1)).toBe(5);
    expect(realmSongNote(g, 3, 6, 1)).toBeNull();
  });
});

describe('C3 spring cushion (the jump rule, higher)', () => {
  it('a Jump on a cushion goes to REALM_SPRING_JUMP_APEX, then bounces lower until it stands', () => {
    const g = withSpring(2, 2);
    const r = run(g, motionOf({ x: 2.5, y: 4, z: 2.5 }), 400, 0, new Set([0]));
    expect(r.maxH - 4).toBeGreaterThan(REALM_SPRING_JUMP_APEX - 0.1);
    expect(r.maxH - 4).toBeLessThanOrEqual(REALM_SPRING_JUMP_APEX + 1e-9);
    expect(r.bounces[0]).toBe(REALM_SPRING_JUMP_APEX);
    for (let i = 1; i < r.bounces.length; i++) expect(r.bounces[i]!).toBeLessThan(r.bounces[i - 1]!);
    expect(r.bounces.at(-1)!).toBeGreaterThanOrEqual(REALM_SPRING_MIN_APEX);
    expect(r.bounces.length).toBeGreaterThan(1);
    expect(r.m.grounded).toBe(true);
    expect(r.m.h).toBe(4);
    expect(motionIdle(r.m)).toBe(true);
  });

  it('walking onto a cushion throws the body up REALM_SPRING_APEX', () => {
    const g = withSpring(4, 2);
    const r = run(g, motionOf({ x: 2.5, y: 4, z: 2.5 }), 90, step);
    expect(r.bounces[0]).toBe(REALM_SPRING_APEX);
    expect(r.maxH - 4).toBeGreaterThan(REALM_JUMP_APEX);
  });

  it('a plain jump next to it stays a plain jump; standing on it does nothing', () => {
    const g = withSpring(4, 2);
    const plain = run(g, motionOf({ x: 2.5, y: 4, z: 2.5 }), 80, 0, new Set([0]));
    expect(plain.bounces).toEqual([]);
    expect(plain.maxH - 4).toBeLessThanOrEqual(REALM_JUMP_APEX + 1e-9);
    const still = run(g, motionOf({ x: 4.5, y: 4, z: 2.5 }), 30);
    expect(still.bounces).toEqual([]);
    expect(still.m.h).toBe(4);
  });

  it('the cushion clears a 3-high wall that a plain jump cannot', () => {
    const g = withSpring(2, 2);
    for (let z = 0; z < 10; z++) for (let y = 4; y < 7; y++) setCell(g, 4, y, z, kindIndex(g, 'stone'));
    const r = run(g, motionOf({ x: 2.5, y: 4, z: 2.5 }), 200, step, new Set([0]));
    expect(r.m.x).toBeGreaterThan(4);
  });

  it('springLandApex: none without a cushion, a buffered Jump gives the high one, a tiny fall stands', () => {
    const g = withSpring(2, 2);
    expect(springLandApex(g, 5.5, 4, 5.5, -10, true)).toBe(0);
    expect(springLandApex(g, 2.5, 4, 2.5, -1, true)).toBe(REALM_SPRING_JUMP_APEX);
    expect(springLandApex(g, 2.5, 4, 2.5, -1, false)).toBe(0);
    expect(springLandApex(g, 2.5, 4, 2.5, -15, false)).toBeLessThanOrEqual(REALM_SPRING_JUMP_APEX);
  });
});
