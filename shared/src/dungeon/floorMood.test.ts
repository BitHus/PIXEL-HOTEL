import { describe, expect, it } from 'vitest';
import { generateFloor } from './generate.ts';
import { FLOOR_MOODS, floorMoodOf, getFloorMood, MOOD_SCATTER_MAX, moodLine, moodPropLook } from './floorMood.ts';

const HEX = /^#[0-9a-f]{6}$/;
const MOTES = ['dust', 'drips', 'embers', 'spores', 'snow'];

describe('RT4 floor moods', () => {
  it('the data is well formed: unique ids, colours, weights for 3 floors, short names', () => {
    const ids = new Set(FLOOR_MOODS.map((m) => m.id));
    expect(ids.size).toBe(FLOOR_MOODS.length);
    expect(FLOOR_MOODS.length).toBeGreaterThanOrEqual(5);
    for (const m of FLOOR_MOODS) {
      for (const c of [m.fog, m.sky, m.ground, m.fire]) expect(c).toMatch(HEX);
      expect(m.weights).toHaveLength(3);
      expect(m.name.length).toBeLessThanOrEqual(24);
      expect(moodLine(m, 3).length).toBeLessThanOrEqual(64);
      expect(MOTES).toContain(m.motes);
      expect(m.floorTint.every((v) => v > 0.7 && v < 1.3)).toBe(true);
      expect(m.flame).toHaveLength(3);
      if (m.scatter) expect(m.scatter.perMille).toBeLessThanOrEqual(60);
    }
    expect(MOOD_SCATTER_MAX).toBeLessThanOrEqual(24);
  });

  it('the same seed and floor always give the same mood; a mood never shows on a floor it has weight 0', () => {
    for (let seed = 1; seed < 400; seed++) {
      for (const floor of [1, 2, 3, 4]) {
        const m = floorMoodOf(seed * 7919, floor);
        expect(floorMoodOf(seed * 7919, floor)).toBe(m);
        expect(m.weights[Math.min(3, floor) - 1]).toBeGreaterThan(0);
      }
    }
    expect(FLOOR_MOODS.some((m) => m.weights[0] === 0)).toBe(true); // the Bone Hall waits for floor 2
  });

  it('variety: over many runs every floor sees at least 4 moods, none above 55%, and floors of one run differ often', () => {
    for (const floor of [1, 2, 3]) {
      const count = new Map<string, number>();
      for (let seed = 1; seed <= 1000; seed++) {
        const id = floorMoodOf(seed * 104729 + 13, floor).id;
        count.set(id, (count.get(id) ?? 0) + 1);
      }
      expect(count.size).toBeGreaterThanOrEqual(4);
      for (const n of count.values()) expect(n).toBeLessThan(550);
    }
    let differ = 0;
    for (let seed = 1; seed <= 200; seed++) if (floorMoodOf(seed, 1).id !== floorMoodOf(seed, 2).id) differ++;
    expect(differ).toBeGreaterThan(100);
  });

  it('a floor goes deeper in look: the Bone Hall is most common on floor 3 and never on floor 1', () => {
    const share = (floor: number) => {
      let n = 0;
      for (let seed = 1; seed <= 1000; seed++) if (floorMoodOf(seed * 31 + 5, floor).id === 'bone_hall') n++;
      return n;
    };
    expect(share(1)).toBe(0);
    expect(share(3)).toBeGreaterThan(share(2));
  });

  it('look only: picking a mood never touches the floor (same layout, enemies, chests)', () => {
    const a = generateFloor(4242, 2, 2);
    floorMoodOf(4242, 2);
    const b = generateFloor(4242, 2, 2);
    expect(b).toEqual(a);
  });

  it('the line names the floor and the mood; swaps change only listed looks', () => {
    const m = getFloorMood('bone_hall')!;
    expect(moodLine(m, 3)).toBe('Floor 3: The Bone Hall. Red fires burn in the braziers.');
    expect(moodPropLook(m, 'candles')).toBe('brazier');
    expect(moodPropLook(m, 'barrel')).toBe('barrel');
    expect(getFloorMood('nope')).toBeNull();
  });
});
