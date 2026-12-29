import { expect, it } from 'vitest';
import { inPondCell, woodsCell } from '@pixel-hotel/shared';
import { bankEdge, groundY } from '../woods/woodsLand.ts';
import { PARK_BEASTS } from './parkBeasts.ts';

it('the otter and the badger walk on dry, flat, open ground all the way', () => {
  for (const b of PARK_BEASTS) {
    expect(b.way.length).toBeGreaterThan(1);
    b.way.slice(1).forEach(([x1, z1], i) => {
      const [x0, z0] = b.way[i]!;
      for (let k = 0; k <= 10; k++) {
        const [x, z] = [x0 + ((x1 - x0) * k) / 10, z0 + ((z1 - z0) * k) / 10];
        expect(woodsCell(Math.floor(x), Math.floor(z)), `${b.kind} ${x},${z}`).toBe('open');
        expect(inPondCell(Math.floor(x), Math.floor(z))).toBe(false);
        expect(bankEdge(x, z)).toBeGreaterThan(0.3);
        expect(groundY(x, z)).toBeCloseTo(0, 1);
      }
    });
  }
});
