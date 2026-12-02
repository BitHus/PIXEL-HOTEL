// The /voxel.html page glue: the page-local punch. The realm rules are tested in shared/src/realm/*.test.ts (REALM S1, S2); the
// mesher moved to client/src/three/realm (realmMesher.test.ts, REALM S3).
import { describe, expect, it } from 'vitest';
import { getCell, newGrid, R_AIR, R_DIRT, R_GRASS, R_STONE, REALM_MAX, type RealmGrid, setCell } from '@pixel-hotel/shared';
import { punch } from './protoPunch.ts';

/** A flat test grid: stone up to y = 2, grass on y = 3 (stand level 4). */
function flat(w = 8, d = 8): RealmGrid {
  const g = newGrid(1, 1, REALM_MAX);
  for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) for (let y = 0; y < 4; y++) setCell(g, x, y, z, y === 3 ? R_GRASS : R_STONE);
  return g;
}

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
