import { describe, expect, it } from 'vitest';
import { REALM_H, REALM_MAX, REALM_START_SIZE } from '../config/realm.ts';
import { getCell, inside, isLava, isSolid, kindIndex, kindOf, newGrid, R_AIR, R_BEDROCK, R_LAVA, R_STONE, realmWindow, setCell, topSolid } from './grid.ts';

describe('realm grid', () => {
  it('the window is centred in the 64 x 64 footprint and only widens as the land grows', () => {
    expect(realmWindow(REALM_START_SIZE)).toEqual({ x0: 20, z0: 20, x1: 44, z1: 44 });
    expect(realmWindow(REALM_MAX)).toEqual({ x0: 0, z0: 0, x1: 64, z1: 64 });
    const a = realmWindow(24);
    const b = realmWindow(32);
    expect(b.x0).toBeLessThanOrEqual(a.x0);
    expect(b.x1).toBeGreaterThanOrEqual(a.x1);
  });
  it('outside the window reads air (and is never written), below y 0 bedrock', () => {
    const g = newGrid(1, 1, REALM_START_SIZE);
    setCell(g, 25, 3, 25, R_STONE);
    setCell(g, 5, 3, 5, R_STONE);
    expect(getCell(g, 25, 3, 25)).toBe(R_STONE);
    expect(getCell(g, 5, 3, 5)).toBe(R_AIR);
    expect(g.cells.filter((c) => c !== 0)).toHaveLength(1);
    expect(getCell(g, 25, -1, 25)).toBe(R_BEDROCK);
    expect(getCell(g, 25, REALM_H, 25)).toBe(R_AIR);
    expect(inside(g, 19, 3, 25)).toBe(false);
    expect(inside(g, 20, 3, 25)).toBe(true);
    expect(topSolid(g, 25, 25)).toBe(3);
  });
  it('kinds carry flags: bedrock and placed blocks are solid, lava is liquid, air nothing', () => {
    const g = newGrid(1, 1, REALM_MAX);
    const brick = kindIndex(g, 'brick');
    expect(kindIndex(g, 'brick')).toBe(brick);
    setCell(g, 1, 1, 1, brick);
    setCell(g, 2, 1, 1, R_LAVA);
    expect([isSolid(g, 1, 1, 1), isLava(g, 1, 1, 1)]).toEqual([true, false]);
    expect([isSolid(g, 2, 1, 1), isLava(g, 2, 1, 1)]).toEqual([false, true]);
    expect(kindOf(g, 1, 1, 1)).toBe('brick');
    expect(kindOf(g, 3, 1, 1)).toBe('air');
  });
});
