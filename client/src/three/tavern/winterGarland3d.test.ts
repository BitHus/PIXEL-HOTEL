import { describe, expect, it } from 'vitest';
import { createNewPlayer, DEFAULT_NEW_PLAYER } from '@pixel-hotel/shared';
import { backWallUp, garlandCells } from './winterGarland3d.ts';

describe('midwinter garland (FIXLIST tester 3 Dec evening #5)', () => {
  const tavern = createNewPlayer(DEFAULT_NEW_PLAYER).rooms.find((r) => r.kind === 'shop')!;

  it('hangs on the back-wall cells of the starter tavern, one row per column at most', () => {
    const cells = garlandCells(tavern);
    expect(cells.length).toBeGreaterThan(3);
    const cols = cells.map((c) => c.c);
    expect(new Set(cols).size).toBe(cols.length);
  });

  it('hides when the camera turns behind the back wall (the wall lowers there)', () => {
    expect(backWallUp(0)).toBe(true); // the first view looks from the front
    expect(backWallUp(Math.PI / 2)).toBe(true);
    expect(backWallUp(Math.PI)).toBe(false);
  });
});
