import { describe, expect, it } from 'vitest';
import { intentOf, placeProblem, punch } from './actions.ts';
import { CHUNK, meshChunk, rayBlock } from './mesher.ts';
import { findPath, standable, steps } from './path.ts';
import { AIR, DIRT, GRASS, LAVA, makeRealm, Realm, REALM_H, STONE } from './world.ts';

const C = { [GRASS]: { top: [0, 1, 0], side: [1, 0, 0], sideTile: true }, [DIRT]: { top: [1, 0, 0], side: [1, 0, 0] }, [STONE]: { top: [0.5, 0.5, 0.5], side: [0.5, 0.5, 0.5] }, [LAVA]: { top: [1, 0.5, 0], side: [1, 0.5, 0] } } as const;

/** A flat test realm: stone up to y = 2, grass on y = 3 (stand level 4). */
function flat(w = 8, d = 8): Realm {
  const r = new Realm(w, 10, d);
  for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) for (let y = 0; y < 4; y++) r.set(x, y, z, y === 3 ? GRASS : STONE);
  return r;
}

describe('voxel realm', () => {
  it('is the same for the same seed and has grass on top, stone below, lava somewhere and a free spawn', () => {
    const a = makeRealm(7);
    const b = makeRealm(7);
    expect(a.realm.data).toEqual(b.realm.data);
    expect(makeRealm(8).realm.data).not.toEqual(a.realm.data);
    const { realm, spawn } = a;
    expect(realm.data.includes(LAVA)).toBe(true);
    expect(standable(realm, spawn.x, spawn.y, spawn.z)).toBe(true);
    expect(realm.get(spawn.x, spawn.y - 1, spawn.z)).toBe(GRASS);
    expect(realm.get(spawn.x, 1, spawn.z)).toBe(STONE);
    for (let i = 0; i < realm.w * realm.d; i++) expect(realm.top(i % realm.w, Math.floor(i / realm.w))).toBeLessThan(REALM_H - 4);
  });
});

describe('voxel walking', () => {
  it('steps up one block (with head room) and never two', () => {
    const r = flat();
    r.set(4, 4, 4, DIRT);
    expect(steps(r, { x: 3, y: 4, z: 4 }).some((s) => s.cell.x === 4 && s.cell.z === 4 && s.cell.y === 5)).toBe(true);
    r.set(4, 5, 4, DIRT);
    expect(steps(r, { x: 3, y: 4, z: 4 }).some((s) => s.cell.x === 4 && s.cell.z === 4)).toBe(false);
  });
  it('drops down up to 3 blocks', () => {
    const r = flat();
    for (let y = 1; y < 4; y++) r.set(5, y, 5, AIR);
    expect(steps(r, { x: 4, y: 4, z: 5 }).find((s) => s.cell.x === 5 && s.cell.z === 5)?.cell.y).toBe(1);
  });
  it('finds a path round a wall and over a one-block step', () => {
    const r = flat();
    for (let z = 0; z < 7; z++) {
      r.set(4, 4, z, STONE);
      r.set(4, 5, z, STONE);
    }
    const { path, reached } = findPath(r, { x: 1, y: 4, z: 1 }, (c) => c.x === 6 && c.z === 1, { x: 6, y: 4, z: 1 });
    expect(reached).toBe(true);
    expect(path.some((c) => c.z === 7)).toBe(true);
  });
  it('never walks into lava and walks as close as it can to an unreachable goal', () => {
    const r = flat();
    for (let z = 0; z < 8; z++) r.set(4, 3, z, LAVA);
    for (let z = 0; z < 8; z++) for (let y = 4; y < 6; y++) r.set(5, y, z, STONE);
    const res = findPath(r, { x: 1, y: 4, z: 1 }, (c) => c.x === 7, { x: 7, y: 4, z: 1 });
    expect(res.reached).toBe(false);
    expect(res.path.every((c) => r.get(c.x, c.y - 1, c.z) !== LAVA)).toBe(true);
  });
});

describe('voxel mesher', () => {
  it('draws only faces that touch air: a single block has 6, two side by side 10', () => {
    const r = new Realm(CHUNK, CHUNK, CHUNK);
    r.set(3, 3, 3, STONE);
    expect(meshChunk(r, 0, 0, 0, C).solid.idx.length / 6).toBe(6);
    r.set(4, 3, 3, STONE);
    expect(meshChunk(r, 0, 0, 0, C).solid.idx.length / 6).toBe(10);
  });
  it('puts lava in its own list with a lower top', () => {
    const r = new Realm(CHUNK, CHUNK, CHUNK);
    r.set(2, 0, 2, LAVA);
    const m = meshChunk(r, 0, 0, 0, C);
    expect(m.solid.idx.length).toBe(0);
    expect(Math.max(...m.lava.pos.filter((_, i) => i % 3 === 1))).toBeCloseTo(0.82);
  });
  it('the ray finds the first block and the face it entered', () => {
    const r = flat();
    const hit = rayBlock(r, [2.5, 9, 2.5], [0, -1, 0], 50);
    expect(hit).toMatchObject({ x: 2, y: 3, z: 2, n: [0, 1, 0] });
    const through = rayBlock(r, [2.5, 9, 2.5], [0, -1, 0], 50, (_x, y) => y === 3);
    expect(through?.y).toBe(2);
  });
});

describe('voxel actions', () => {
  it('punches in reach, walks on the far floor, places with a block tool', () => {
    const feet = { x: 2, y: 4, z: 2 };
    expect(intentOf(feet, { x: 3, y: 3, z: 2, n: [0, 1, 0] }, 'fist')).toBe('punch');
    expect(intentOf(feet, { x: 4, y: 3, z: 2, n: [0, 1, 0] }, 'fist')).toBe('walk');
    expect(intentOf(feet, { x: 4, y: 4, z: 2, n: [-1, 0, 0] }, 'fist')).toBe('punch');
    expect(intentOf(feet, { x: 4, y: 3, z: 2, n: [0, 1, 0] }, DIRT)).toBe('place');
    expect(intentOf(feet, { x: 6, y: 3, z: 2, n: [0, 1, 0] }, DIRT)).toBe('walk');
  });
  it('breaks dirt in 2 and stone in 3 hits, grass drops dirt, the bottom layer never breaks', () => {
    const r = flat();
    expect(punch(r, { x: 1, y: 3, z: 1 }, 0)).toMatchObject({ broke: false });
    expect(punch(r, { x: 1, y: 3, z: 1 }, 1)).toMatchObject({ broke: true, drop: DIRT });
    expect(r.get(1, 3, 1)).toBe(AIR);
    expect(punch(r, { x: 1, y: 2, z: 1 }, 1)).toMatchObject({ broke: false });
    expect(punch(r, { x: 1, y: 2, z: 1 }, 2)).toMatchObject({ broke: true, drop: STONE });
    expect(punch(r, { x: 1, y: 0, z: 1 }, 9)).toBeNull();
  });
  it('never places into the avatar, a taken cell or off the realm; lava can be filled', () => {
    const r = flat();
    const body = [{ x: 2, y: 4, z: 2 }];
    expect(placeProblem(r, { x: 2, y: 5, z: 2 }, body)).toBe('avatar');
    expect(placeProblem(r, { x: 3, y: 3, z: 2 }, body)).toBe('taken');
    expect(placeProblem(r, { x: -1, y: 4, z: 2 }, body)).toBe('outside');
    r.set(5, 3, 5, LAVA);
    expect(placeProblem(r, { x: 5, y: 3, z: 5 }, body)).toBeNull();
  });
});
