import { describe, expect, it } from 'vitest';
import { SNOW_HEIGHT, snowFlake } from './snowfall3d.ts';

describe('snowFlake', () => {
  it('falls with time and faster flakes fall further', () => {
    const slow = snowFlake({ x: 0, y: 10, z: 0 }, 0.6, 0, 1, 0);
    const fast = snowFlake({ x: 0, y: 10, z: 0 }, 1.2, 0, 1, 0);
    expect(slow.y).toBeLessThan(10);
    expect(fast.y).toBeLessThan(slow.y);
  });
  it('wraps to the top of the box when it reaches the ground', () => {
    const f = snowFlake({ x: 0, y: 0.05, z: 0 }, 1, 0, 1, 0);
    expect(f.y).toBeGreaterThan(SNOW_HEIGHT - 2);
    expect(f.y).toBeLessThanOrEqual(SNOW_HEIGHT);
  });
  it('sways only a little', () => {
    const f = snowFlake({ x: 1, y: 5, z: 1 }, 1, 1, 0.1, 3);
    expect(Math.abs(f.x - 1)).toBeLessThan(0.05);
    expect(Math.abs(f.z - 1)).toBeLessThan(0.05);
  });
});
