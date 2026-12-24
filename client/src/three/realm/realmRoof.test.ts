import { expect, it } from 'vitest';
import { FACING_VEC, FAMILY_BLOCKS, formOf, kindIndex, newGrid, placedKind, REALM_MAX, setCell } from '@pixel-hotel/shared';
import { roofStandY } from './realmWalker.ts';
import { meshLookOf } from './realmLooks.ts';
import { chunkSlab, meshChunk } from './realmMesher.ts';
import { atlasId, atlasTable } from './realmChunks.ts';
import { SHEET_H, SHEET_W } from '../blocks/faceAtlas.ts';
import { buildPacked, PAINTED, POS_Q } from './realmMeshCore.ts';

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
    expect(atlasTable(g, look).atlasRow![kindIndex(g, id)]).toBe(PAINTED.indexOf(id) + 1); // 24 Dec: painted like the slopes
    FACING_VEC.forEach(([dx, dz], face) => {
      const kind = id + '@' + face;
      put(5, 5, kind);
      const points = top();
      for (const u of [0, 1]) for (const v of [0, 1]) {
        expect(points.get((5 + u) + ',' + (5 + v))).toBeCloseTo((u - 0.5) * dx + (v - 0.5) * dz > 0 ? 5 : 4.04);
      }
      const table = atlasTable(g, look);
      expect(table.atlasRow![kindIndex(g, kind)]).toBe(PAINTED.indexOf(id) + 1);
      const solid = buildPacked(chunkSlab(g, 0, 0), { ...table, join: undefined }).solid!; // the slope itself; its edge boards: realmJoins.test.ts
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
  put(5, 5, 'granite_slab@h'); // S4: the boots sit on a grown slab's half-high top
  expect(roofStandY(g, body)).toBe(4.5);
});

it('paints every splice-tree family block from the atlas on the land (never a plain colour cube)', () => {
  const { g, put, look } = scene();
  for (const b of FAMILY_BLOCKS) {
    const f = formOf(b.id);
    if (f) {
      // S4: a grown shape uses its material's row (0 = its material has no painted row: the colour cube it always was)
      expect(PAINTED).not.toContain(b.id);
      const kind = placedKind(b.id, 1);
      put(5, 5, kind);
      expect(atlasId(kind)).toBe(f.material);
      expect(atlasTable(g, look).atlasRow![kindIndex(g, kind)]).toBe(PAINTED.indexOf(f.material) + 1);
      continue;
    }
    expect(PAINTED).toContain(b.id);
    put(5, 5, b.id);
    expect(atlasTable(g, look).atlasRow![kindIndex(g, b.id)]).toBe(PAINTED.indexOf(b.id) + 1);
  }
  expect(atlasTable(g, look).atlasRow![kindIndex(g, 'granite_slab@h')]).toBe(PAINTED.indexOf('granite') + 1);
  // the atlas stays inside every phone's texture limit (at most 4096 px each way)
  expect(SHEET_H).toBeLessThanOrEqual(4096);
  expect(SHEET_W).toBeLessThanOrEqual(4096);
});

it('SPLICE TREE S4: a grown slab is meshed half high, a post as a thin pillar; the block beside them keeps its side face', () => {
  const { g, put, look } = scene();
  const bounds = (kind: string) => {
    const g2 = newGrid(1, 1, REALM_MAX);
    setCell(g2, 5, 4, 5, kindIndex(g2, kind));
    const { pos } = meshChunk(g2, 0, 0, meshLookOf(() => g2.palette)).solid;
    const xs: number[] = [];
    const ys: number[] = [];
    for (let i = 0; i < pos.length; i += 3) {
      xs.push(pos[i]!);
      ys.push(pos[i + 1]!);
    }
    return { x: [Math.min(...xs), Math.max(...xs)], y: [Math.min(...ys), Math.max(...ys)], n: pos.length / 3 };
  };
  expect(bounds('granite_slab@h')).toEqual({ x: [5, 6], y: [4, 4.5], n: 24 });
  expect(bounds('granite_post')).toEqual({ x: [5.28, 5.72], y: [4, 5], n: 24 });
  expect(bounds('granite')).toMatchObject({ x: [5, 6], y: [4, 5] });
  // a cube right of a post still shows its face toward the post (the post does not hide it)
  put(5, 5, 'granite_post');
  put(6, 5, 'granite');
  const { pos, nrm } = meshChunk(g, 0, 0, look).solid;
  let west = 0;
  for (let i = 0; i < pos.length; i += 3) if (nrm[i] === -1 && pos[i] === 6) west++;
  expect(west).toBe(4);
  // the packed mesh (worker path) is exact on the 0.01 grid
  const packed = buildPacked(chunkSlab(g, 0, 0), atlasTable(g, look)).solid!;
  expect(packed.pos.length % 3).toBe(0);
  expect(POS_Q).toBe(100);
});
