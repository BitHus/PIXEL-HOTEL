import { expect, it } from 'vitest';
import { FACING_VEC, FAMILY_BLOCKS, kindIndex, newGrid, REALM_MAX, setCell } from '@pixel-hotel/shared';
import { roofStandY } from './realmWalker.ts';
import { meshLookOf } from './realmLooks.ts';
import { chunkSlab, meshChunk } from './realmMesher.ts';
import { atlasTable } from './realmChunks.ts';
import { ATLAS_PAIRS, ATLAS_ROWS, buildPacked, PAINTED, POS_Q } from './realmMeshCore.ts';

function scene() {
  const g = newGrid(1, 1, REALM_MAX);
  const put = (x: number, z: number, name: string) => setCell(g, x, 4, z, kindIndex(g, name));
  const look = meshLookOf(() => g.palette);
  const mesh = () => meshChunk(g, 0, 0, look).solid;
  const top = () => {
    const { pos, nrm } = mesh();
    const result = new Map<string, number>();
    for (let i = 0; i < pos.length; i += 3) {
      if (nrm[i + 1]! <= 0) continue;
      result.set(pos[i] + ',' + pos[i + 2], pos[i + 1]!);
    }
    return result;
  };
  return { g, put, look, mesh, top };
}

it('keeps old flat roofs intact and pitches all three new finishes toward the selected high edge', () => {
  for (const id of ['roof_tiles', 'wood_shingles', 'slate_roof']) {
    const { g, put, look, top } = scene();
    put(5, 5, id);
    expect([...top().values()]).toEqual([5, 5, 5, 5]);
    expect(atlasTable(g, look).atlasRow![kindIndex(g, id)]).toBe(0);
    FACING_VEC.forEach(([dx, dz], face) => {
      const kind = id + '@' + face;
      put(5, 5, kind);
      const points = top();
      for (const u of [0, 1]) for (const v of [0, 1]) {
        expect(points.get((5 + u) + ',' + (5 + v))).toBeCloseTo((u - 0.5) * dx + (v - 0.5) * dz > 0 ? 5 : 4.04);
      }
      const table = atlasTable(g, look);
      expect(table.atlasRow![kindIndex(g, kind)]).toBe(PAINTED.indexOf(id) + 1);
      const solid = buildPacked(chunkSlab(g, 0, 0), table).solid!;
      expect(solid.pos).toContain(4.04 * POS_Q);
      expect(solid.idx.length).toBe(36);
    });
  }
});

it('folds a hip or valley across a chunk boundary, then straightens when a return is removed', () => {
  for (const sign of [1, -1]) {
    const { put, top, mesh } = scene();
    // Only the centre is in chunk 0. Mirror the facing to keep both neighbours in the border.
    const facing = sign === 1 ? 2 : 0;
    put(15, 15, 'roof_tiles@' + facing);
    put(15, 16, 'slate_roof@' + (sign === 1 ? 1 : 3));
    expect([...top().values()].filter(h => h === 5)).toHaveLength(2);
    put(16, 15, 'roof_tiles@' + facing);
    expect([...top().values()].filter(h => h === 5)).toHaveLength(sign === 1 ? 1 : 3);
    const { nrm } = mesh();
    expect(nrm[0]).not.toBe(nrm[9]);
    put(16, 15, 'plank_stairs@' + facing);
    expect([...top().values()].filter(h => h === 5)).toHaveLength(2);
  }
});

it('draws the feet on the sloped surface including the folded outside corner', () => {
  const { g, put } = scene();
  const body = { x: 5.25, y: 5, z: 5.25 };
  expect(roofStandY(g, body)).toBe(5);
  put(5, 5, 'roof_tiles@0');
  expect(roofStandY(g, body)).toBeCloseTo(4.76);
  put(5, 4, 'roof_tiles@1');
  put(6, 5, 'roof_tiles@0');
  expect(roofStandY(g, body)).toBeCloseTo(4.28);
  expect(body.y).toBe(5);
});

it('paints every splice-tree family block from the atlas on the land (never a plain colour cube)', () => {
  const { g, put, look } = scene();
  for (const b of FAMILY_BLOCKS) {
    expect(PAINTED).toContain(b.id);
    put(5, 5, b.id);
    expect(atlasTable(g, look).atlasRow![kindIndex(g, b.id)]).toBe(PAINTED.indexOf(b.id) + 1);
  }
  // the atlas stays inside every phone's texture limit (64 px rows, at most 4096 px each way; SPLICE TREE S3: 120 rows in 2 pairs)
  expect(ATLAS_ROWS * 64).toBeLessThanOrEqual(4096);
  expect(ATLAS_PAIRS * 2 * 64).toBeLessThanOrEqual(4096);
});
