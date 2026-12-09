import { FLOOR_MOODS, generateFloor, getFloorMood, MOOD_SCATTER_MAX } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { MOTE_SPECS, moodFog, moodOf, moodScatter } from './cryptMood.ts';

describe('RT4 crypt moods (render side)', () => {
  it('the mood follows the run seed and its floor', () => {
    const a = moodOf({ seed: 77, floor: 2 });
    expect(moodOf({ seed: 77, floor: 2 })).toBe(a);
    const seen = new Set<string>();
    for (let s = 1; s < 200; s++) seen.add(moodOf({ seed: s, floor: 1 }).id);
    expect(seen.size).toBeGreaterThanOrEqual(4);
  });

  it('the dark twist halves the fog colour; a plain floor keeps it', () => {
    expect(moodFog({ fog: '#1f2538' }, false)).toBe('#1f2538');
    expect(moodFog({ fog: '#204060' }, true)).toBe('#102030');
  });

  it('scatter: only on plain floor, never on a prop, the exit or next to the start, capped', () => {
    const plan = generateFloor(9001, 3, 2);
    const m = plan.map;
    const start = { c: Math.floor(m.spawn.x / 32), r: Math.floor(m.spawn.y / 32) };
    const bones = moodScatter(m, getFloorMood('bone_hall')!, start);
    expect(bones.length).toBeGreaterThan(0);
    expect(bones.length).toBeLessThanOrEqual(MOOD_SCATTER_MAX);
    const busy = new Set((m.decor ?? []).map((d) => `${d.c},${d.r}`));
    for (const s of bones) {
      expect(m.blocks[s.r * m.cols + s.c]).not.toBe('wall');
      expect(busy.has(`${s.c},${s.r}`)).toBe(false);
      expect(s.c === m.exit.c && s.r === m.exit.r).toBe(false);
      expect(Math.abs(s.c - start.c) <= 1 && Math.abs(s.r - start.r) <= 1).toBe(false);
      expect(s.look).toBe('bones');
    }
    expect(moodScatter(m, getFloorMood('old_crypt')!, start)).toEqual([]);
  });

  it('every mood has a particle spec within the budget', () => {
    for (const mood of FLOOR_MOODS) {
      const s = MOTE_SPECS[mood.motes];
      expect(s.count).toBeLessThanOrEqual(64);
      expect(s.size).toBeGreaterThan(0);
    }
  });
});
