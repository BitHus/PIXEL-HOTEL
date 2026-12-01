// The /voxel.html page glue: the mesher and the page-local punch. The realm rules (terrain, walking, reach, target) are tested in
// shared/src/realm/*.test.ts (REALM S1).
import { describe, expect, it } from 'vitest';
import { getCell, newGrid, R_AIR, R_DIRT, R_GRASS, R_LAVA, R_STONE, REALM_MAX, type RealmGrid, setCell } from '@pixel-hotel/shared';
import { meshChunk, rayBlock } from './mesher.ts';
import { punch } from './protoPunch.ts';

const C = {
  [R_GRASS]: { top: [0, 1, 0], side: [1, 0, 0], sideTile: true },
  [R_DIRT]: { top: [1, 0, 0], side: [1, 0, 0] },
  [R_STONE]: { top: [0.5, 0.5, 0.5], side: [0.5, 0.5, 0.5] },
  [R_LAVA]: { top: [1, 0.5, 0], side: [1, 0.5, 0] },
} as const;

/** An all-air grid whose window is the whole footprint. */
const empty = (): RealmGrid => newGrid(1, 1, REALM_MAX);

/** A flat test grid: stone up to y = 2, grass on y = 3 (stand level 4). */
function flat(w = 8, d = 8): RealmGrid {
  const g = empty();
  for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) for (let y = 0; y < 4; y++) setCell(g, x, y, z, y === 3 ? R_GRASS : R_STONE);
  return g;
}

describe('voxel mesher', () => {
  it('draws only faces that touch air: a single block has 6, two side by side 10', () => {
    const g = empty();
    setCell(g, 3, 3, 3, R_STONE);
    expect(meshChunk(g, 0, 0, 0, C).solid.idx.length / 6).toBe(6);
    setCell(g, 4, 3, 3, R_STONE);
    expect(meshChunk(g, 0, 0, 0, C).solid.idx.length / 6).toBe(10);
  });
  it('puts lava in its own list with a lower top', () => {
    const g = empty();
    setCell(g, 2, 0, 2, R_LAVA);
    const m = meshChunk(g, 0, 0, 0, C);
    expect(m.solid.idx.length).toBe(0);
    expect(Math.max(...m.lava.pos.filter((_, i) => i % 3 === 1))).toBeCloseTo(0.82);
  });
  it('the ray finds the first block and the face it entered', () => {
    const g = flat();
    const hit = rayBlock(g, [2.5, 9, 2.5], [0, -1, 0], 50);
    expect(hit).toMatchObject({ x: 2, y: 3, z: 2, n: [0, 1, 0] });
    const through = rayBlock(g, [2.5, 9, 2.5], [0, -1, 0], 50, (_x, y) => y === 3);
    expect(through?.y).toBe(2);
  });
});

describe('voxel page punch', () => {
  it('breaks dirt in 2 and stone in 3 hits, grass drops dirt, the bottom layer never breaks', () => {
    const g = flat();
    expect(punch(g, { x: 1, y: 3, z: 1 }, 0)).toMatchObject({ broke: false });
    expect(punch(g, { x: 1, y: 3, z: 1 }, 1)).toMatchObject({ broke: true, drop: R_DIRT });
    expect(getCell(g, 1, 3, 1)).toBe(R_AIR);
    expect(punch(g, { x: 1, y: 2, z: 1 }, 1)).toMatchObject({ broke: false });
    expect(punch(g, { x: 1, y: 2, z: 1 }, 2)).toMatchObject({ broke: true, drop: R_STONE });
    expect(punch(g, { x: 1, y: 0, z: 1 }, 9)).toBeNull();
  });
});
