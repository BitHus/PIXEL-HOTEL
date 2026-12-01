import { describe, expect, it } from 'vitest';
import { REALM_REACH } from '../config/realm.ts';
import { breakable, R_BEDROCK, R_DIRT, R_LAVA, R_STONE, setCell } from './grid.ts';
import { inRealmReach } from './reach.ts';
import { intentOf, openCellProblem, pickTarget, placeCellOf, stillValid } from './target.ts';
import { emptyGrid, flat } from './testKit.ts';

describe('realm reach', () => {
  it('reaches REALM_REACH.side sideways, up and down by its own numbers, a bonus widens the side', () => {
    const feet = { x: 5, y: 4, z: 5 };
    const s = REALM_REACH.side;
    expect(inRealmReach(feet, { x: 5 + s, y: 4, z: 5 - s })).toBe(true);
    expect(inRealmReach(feet, { x: 6 + s, y: 4, z: 5 })).toBe(false);
    expect(inRealmReach(feet, { x: 6 + s, y: 4, z: 5 }, 1)).toBe(true);
    expect(inRealmReach(feet, { x: 5, y: 4 + REALM_REACH.up, z: 5 })).toBe(true);
    expect(inRealmReach(feet, { x: 5, y: 5 + REALM_REACH.up, z: 5 })).toBe(false);
    expect(inRealmReach(feet, { x: 5, y: 4 - REALM_REACH.down, z: 5 })).toBe(true);
    expect(inRealmReach(feet, { x: 5, y: 3 - REALM_REACH.down, z: 5 })).toBe(false);
  });
});

describe('realm intent', () => {
  it('punches in reach, walks on the far floor, places with a block tool', () => {
    const feet = { x: 2, y: 4, z: 2 };
    expect(intentOf(feet, { x: 3, y: 3, z: 2, n: [0, 1, 0] }, 'fist')).toBe('punch');
    expect(intentOf(feet, { x: 4, y: 3, z: 2, n: [0, 1, 0] }, 'fist')).toBe('walk');
    expect(intentOf(feet, { x: 4, y: 4, z: 2, n: [-1, 0, 0] }, 'fist')).toBe('punch');
    expect(intentOf(feet, { x: 4, y: 3, z: 2, n: [0, 1, 0] }, 'dirt')).toBe('place');
    expect(intentOf(feet, { x: 3 + REALM_REACH.side, y: 3, z: 2, n: [0, 1, 0] }, 'dirt')).toBe('walk');
  });
  it('a place fills the cell the face looks into', () => {
    expect(placeCellOf({ x: 3, y: 3, z: 2, n: [0, 1, 0] })).toEqual({ x: 3, y: 4, z: 2 });
    expect(placeCellOf({ x: 3, y: 3, z: 2, n: [-1, 0, 0] })).toEqual({ x: 2, y: 3, z: 2 });
  });
  it('never places into the avatar, a taken cell or off the realm; lava can be filled', () => {
    const g = flat();
    const body = [{ x: 2, y: 4, z: 2 }];
    expect(openCellProblem(g, { x: 2, y: 5, z: 2 }, body)).toBe('avatar');
    expect(openCellProblem(g, { x: 3, y: 3, z: 2 }, body)).toBe('taken');
    expect(openCellProblem(g, { x: -1, y: 4, z: 2 }, body)).toBe('outside');
    expect(openCellProblem(g, { x: 3, y: 25, z: 2 }, body)).toBe('outside');
    setCell(g, 5, 3, 5, R_LAVA);
    expect(openCellProblem(g, { x: 5, y: 3, z: 5 }, body)).toBeNull();
  });
});

describe('realm y 0 and bedrock', () => {
  it('the bottom layer y 0 never breaks, nor bedrock anywhere, nor lava or air', () => {
    const g = flat();
    expect(breakable(g, 1, 0, 1)).toBe(false);
    expect(breakable(g, 1, 1, 1)).toBe(true);
    setCell(g, 1, 2, 1, R_BEDROCK);
    expect(breakable(g, 1, 2, 1)).toBe(false);
    setCell(g, 1, 1, 1, R_LAVA);
    expect(breakable(g, 1, 1, 1)).toBe(false);
    expect(breakable(g, 1, 6, 1)).toBe(false);
  });
});

describe('realm one target', () => {
  it('the fist targets the wall in front first, else the floor ahead; never behind', () => {
    const g = flat();
    const b = { x: 4.5, y: 4, z: 4.5 };
    expect(pickTarget(g, b, { x: 1, z: 0 }, 'fist')).toMatchObject({ kind: 'punch', x: 5, y: 3, z: 4 });
    setCell(g, 5, 4, 4, R_DIRT);
    expect(pickTarget(g, b, { x: 1, z: 0 }, 'fist')).toMatchObject({ x: 5, y: 4, z: 4, n: [-1, 0, 0] });
    setCell(g, 3, 4, 4, R_DIRT);
    expect(pickTarget(g, b, { x: -1, z: 0 }, 'fist')).toMatchObject({ x: 3, y: 4, z: 4 });
    const t = pickTarget(g, b, { x: 0, z: 1 }, 'fist')!;
    expect(t.z).toBeGreaterThanOrEqual(4);
  });
  it('a block tool targets the free cell in front at the feet, never the body, and the bottom layer is never punched', () => {
    const g = flat();
    const b = { x: 4.5, y: 4, z: 4.5 };
    expect(pickTarget(g, b, { x: 0, z: -1 }, R_DIRT)).toMatchObject({ kind: 'place', x: 4, y: 4, z: 3, n: [0, 1, 0] });
    const thin = emptyGrid();
    for (let z = 0; z < 5; z++) for (let x = 0; x < 5; x++) setCell(thin, x, 0, z, R_STONE);
    expect(pickTarget(thin, { x: 2.5, y: 1, z: 2.5 }, { x: 1, z: 0 }, 'fist')).toBeNull();
  });
  it('a target goes stale when the avatar walks out of reach or the block breaks', () => {
    const g = flat();
    const b = { x: 4.5, y: 4, z: 4.5 };
    const t = pickTarget(g, b, { x: 1, z: 0 }, 'fist')!;
    expect(stillValid(g, b, t)).toBe(true);
    expect(stillValid(g, { x: t.x - REALM_REACH.side - 0.5, y: 4, z: 4.5 }, t)).toBe(false);
    setCell(g, t.x, t.y, t.z, 0);
    expect(stillValid(g, b, t)).toBe(false);
  });
});
