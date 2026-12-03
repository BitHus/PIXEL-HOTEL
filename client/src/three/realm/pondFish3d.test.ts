import { describe, expect, it } from 'vitest';
import { FISH_WALK_STEPS, fishSeed, pondFishPath, shadowAt } from './pondFish3d.ts';

const pond = Array.from({ length: 12 }, (_, i) => ({ x: 10 + (i % 4), y: 3, z: 5 + Math.floor(i / 4) }));
const inPond = (c: { x: number; z: number }) => pond.some((p) => p.x === c.x && p.z === c.z);

describe('pond fish shadows (WG8)', () => {
  it('a path stays on the pond, is seeded, closes into a loop and steps to neighbours', () => {
    const path = pondFishPath(pond, fishSeed('mudfin', 0));
    expect(pondFishPath(pond, fishSeed('mudfin', 0))).toEqual(path);
    expect(path.length).toBe(2 * FISH_WALK_STEPS);
    expect(path.every(inPond)).toBe(true);
    for (let i = 0; i < path.length; i++) {
      const a = path[i]!;
      const b = path[(i + 1) % path.length]!;
      expect(Math.abs(a.x - b.x) + Math.abs(a.z - b.z)).toBeLessThanOrEqual(1);
    }
  });
  it('different kinds swim different ways; a lone column or no pond is safe', () => {
    expect(pondFishPath(pond, fishSeed('mudfin', 0))).not.toEqual(pondFishPath(pond, fishSeed('reed_minnow', 1)));
    expect(pondFishPath([], 1)).toEqual([]);
    expect(shadowAt([], 5)).toBeNull();
    const one = pondFishPath([{ x: 1, y: 2, z: 3 }], 9);
    const s = shadowAt(one, 12.3)!;
    expect(s.x).toBeGreaterThanOrEqual(1);
    expect(s.x).toBeLessThanOrEqual(2);
  });
  it('the shadow stays inside the pond cells (with the side wiggle) at any time', () => {
    const path = pondFishPath(pond, 77);
    for (let t = 0; t < 400; t += 0.37) {
      const s = shadowAt(path, t, 3.1)!;
      expect(s.x).toBeGreaterThanOrEqual(10 - 0.1);
      expect(s.x).toBeLessThanOrEqual(14.1);
      expect(s.z).toBeGreaterThanOrEqual(5 - 0.1);
      expect(s.z).toBeLessThanOrEqual(8.1);
    }
  });
});
