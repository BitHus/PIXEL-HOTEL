import { describe, expect, it } from 'vitest';
import { isWaterCell } from '@pixel-hotel/shared';
import { DUCKS, duckAt, duckPaddle, duckPlace, duckShore, duckWater, type Cell2 } from './parkLife.ts';

const wet = (p: Cell2): boolean => isWaterCell(Math.floor(p.x), Math.floor(p.z));

describe('the ducks swim up to be fed (JOYS D5)', () => {
  const from = duckAt(DUCKS[0]!, 0);

  it('finds the open water nearest a spot on land', () => {
    const shore = duckShore({ x: from.x, z: from.z + 4 })!;
    expect(duckWater(shore.x, shore.z)).toBe(true);
    expect(duckShore({ x: -200, z: -200 })).toBeNull();
  });

  it('paddles to the spot and never leaves the water', () => {
    for (const [dx, dz] of [[-6, 4], [-4, -3], [5, 5], [0, 9]] as const) {
      const spot = duckShore({ x: from.x + dx, z: from.z + dz })!;
      let p: Cell2 = from;
      for (let i = 0; i < 600; i++) {
        p = duckPaddle(p, duckPlace(spot, 1), 0.05);
        expect(wet(p), `${dx},${dz}`).toBe(true);
      }
      expect(Math.hypot(p.x - from.x, p.z - from.z)).toBeGreaterThan(0.1);
    }
  });
});
