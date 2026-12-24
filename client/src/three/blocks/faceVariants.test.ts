import { describe, expect, it } from 'vitest';
import { kindIndex, newGrid, REALM_MAX, setCell } from '@pixel-hotel/shared';
import { ATLAS_PAIRS, FACES, meshSlab, PAINTED, sidePick, streamPick } from '../realm/realmMeshCore.ts';
import { atlasTable } from '../realm/realmChunks.ts';
import { meshLookOf } from '../realm/realmLooks.ts';
import { chunkSlab } from '../realm/realmMesher.ts';
import { faceSlot, ROOM_FACES } from './faceAtlas.ts';
import { EXTRA_FACES, extraTile, faceTiles, FRAMED, FREE_TILES, ROOM_FACE_COUNT } from './faceVariants.ts';

describe('block faces that are no copies', () => {
  it('the extra faces have a place of their own in the sheet that no seen face uses', () => {
    expect(ROOM_FACE_COUNT).toBe(ROOM_FACES.length);
    expect(EXTRA_FACES.length).toBeLessThanOrEqual(FREE_TILES);
    const tiles = EXTRA_FACES.map((_, i) => extraTile(i));
    expect(new Set(tiles).size).toBe(tiles.length);
    const own = [...PAINTED, ...ROOM_FACES].flatMap((id) => [faceSlot(id) * 2, faceSlot(id) * 2 + 1]); // tops too: a small find on a find leaves the top below in sight
    for (const t of tiles) expect(own).not.toContain(t);
    for (const t of tiles) expect(t).toBeGreaterThan(1);
    for (const [id] of EXTRA_FACES) if (id !== 'gold') expect(PAINTED).toContain(id);
  });
  it('the stream lies side by side in one row (the shader looks for it there)', () => {
    const [, a, b, c] = faceTiles('tidestone', 'side')!;
    expect([b, c]).toEqual([a! + 1, a! + 2]);
    expect(Math.floor(a! / 2 / ATLAS_PAIRS)).toBe(Math.floor(c! / 2 / ATLAS_PAIRS));
    expect([streamPick(false, false), streamPick(false, true), streamPick(true, true), streamPick(true, false)]).toEqual([0, 1, 2, 3]);
  });
  it('two faces that touch are never the same one', () => {
    const round = [0, 4, 1, 5];
    for (const n of [2, 3, 4, 5]) for (let x = -3; x < 6; x++) for (let y = 0; y < 5; y++) for (let z = -3; z < 6; z++) {
      round.forEach((f, i) => expect(sidePick(n, x, y, z, f)).not.toBe(sidePick(n, x, y, z, round[(i + 1) % 4]!)));
      for (const f of [4, 5]) expect(sidePick(n, x, y, z, f)).not.toBe(sidePick(n, x + 1, y, z, f));
      for (const f of [0, 1]) expect(sidePick(n, x, y, z, f)).not.toBe(sidePick(n, x, y, z + 1, f));
      for (const f of round) expect(sidePick(n, x, y, z, f)).not.toBe(sidePick(n, x, y + 1, z, f));
    }
  });
  it('a joined face covers its square exactly, faces outward and stays on the 0.01 grid; inside a group it costs two triangles', () => {
    for (const id of ['quartz', 'tidestone', 'woven_rug', 'gilded_marble']) {
      expect(FRAMED[id]).toBeDefined();
      const g = newGrid(1, 1, REALM_MAX);
      const k = kindIndex(g, id);
      const [x0, z0] = [Math.ceil(g.x0 / 16) * 16 + 4, Math.ceil(g.z0 / 16) * 16 + 4];
      for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) setCell(g, x0 + x, 5 + y, z0, k);
      const m = meshSlab(chunkSlab(g, Math.floor(x0 / 16), Math.floor(z0 / 16)), atlasTable(g, meshLookOf(() => g.palette))).solid;
      const area = FACES.map(() => 0);
      let middle = 0;
      for (let i = 0; i < m.idx.length; i += 3) {
        const p = [0, 1, 2].map((j) => [0, 1, 2].map((c) => m.pos[m.idx[i + j]! * 3 + c]!));
        const [u, v] = [1, 2].map((j) => p[j]!.map((q, c) => q - p[0]![c]!)) as [number[], number[]];
        const n = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
        const at = [0, 1, 2].map((c) => m.nrm[m.idx[i]! * 3 + c]!);
        const f = FACES.findIndex((q) => q.n.every((w, c) => w === at[c]));
        const s = n.reduce((t, w, c) => t + w * at[c]!, 0) / 2;
        expect(s).toBeGreaterThan(0);
        area[f]! += s;
        const c = [0, 1, 2].map((j) => (p[0]![j]! + p[1]![j]! + p[2]![j]!) / 3);
        if (f === 4 && c[0]! > x0 + 1 && c[0]! < x0 + 2 && c[1]! > 6 && c[1]! < 7) middle++;
      }
      expect(area.map((a) => Math.round(a * 1000) / 1000)).toEqual([3, 3, 3, 3, 9, 9]);
      expect(middle).toBe(2);
      for (const v of m.pos) expect(Math.abs(v * 100 - Math.round(v * 100))).toBeLessThan(1e-6);
      expect(m.uv.every((v) => v >= 0 && v <= 1)).toBe(true);
    }
  });
});
