import { describe, expect, it } from 'vitest';
import { followHop, FROG_BEHIND } from './frogFollow3d.ts';

describe('Frawg comes along outdoors', () => {
  const trail = Array.from({ length: 41 }, (_, i) => ({ x: i * 0.1, y: i < 20 ? 0 : 1, z: 0 }));
  it('sits while you are near and hops onto your own footsteps, at their height, when you walk on', () => {
    expect(followHop({ x: 2.5, y: 1, z: 0 }, trail, trail.at(-1)!)).toBeNull();
    const to = followHop({ x: 0, y: 0, z: 0 }, trail, trail.at(-1)!)!;
    expect(to.x).toBeCloseTo(4 - FROG_BEHIND);
    expect(to.y).toBe(1);
  });
});
