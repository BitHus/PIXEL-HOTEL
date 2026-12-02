// WG2 TRUNK HOOK: tree trunks carried on the grid (setRealmTrunks) are solid for the walk; the grid's cells never change.
import { describe, expect, it } from 'vitest';
import { getCell, R_AIR } from './grid.ts';
import { flat } from './testKit.ts';
import { findRealmPath, fits, moveStep, setRealmTrunks, standable, trunkAt } from './walk.ts';

describe('realm walk: tree trunks (WG2 hook)', () => {
  it('a trunk cell is not a stand spot and the body does not fit in it; clearing the hook opens it again', () => {
    const g = flat();
    expect(standable(g, 5, 4, 5)).toBe(true);
    setRealmTrunks(g, new Set(['5,4,5', '5,5,5']));
    expect(trunkAt(g, 5, 4, 5)).toBe(true);
    expect(getCell(g, 5, 4, 5)).toBe(R_AIR); // the cells stay air: codec and golden hash untouched
    expect(standable(g, 5, 4, 5)).toBe(false);
    expect(fits(g, 5.5, 5.5, 4)).toBe(false);
    setRealmTrunks(g, null);
    expect(standable(g, 5, 4, 5)).toBe(true);
    expect(fits(g, 5.5, 5.5, 4)).toBe(true);
  });

  it('a tap-walk path goes round a trunk, never through it', () => {
    const g = flat();
    setRealmTrunks(g, new Set(['5,4,5', '5,5,5']));
    const res = findRealmPath(g, { x: 3, y: 4, z: 5 }, (c) => c.x === 7 && c.z === 5, { x: 7, y: 4, z: 5 });
    expect(res.reached).toBe(true);
    expect(res.path.some((c) => c.x === 5 && c.z === 5)).toBe(false);
  });

  it('the stick stops at a trunk (wall slide like a block)', () => {
    const g = flat();
    setRealmTrunks(g, new Set(['5,4,5', '5,5,5']));
    let b = { x: 3.5, y: 4, z: 5.5 };
    for (let i = 0; i < 20; i++) b = moveStep(g, b, 0.2, 0);
    expect(b.x).toBeLessThan(5);
  });
});
