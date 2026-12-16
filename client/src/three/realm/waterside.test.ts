import { describe, expect, it } from 'vitest';
import {
  applyChange, createNewPlayer, decodeRealm, findSpawn, kindIndex, kindOf, newGrid, newRealm,
  placeRealmBlock, REALM_MAX, setCell, type Face,
} from '@pixel-hotel/shared';
import { atlasTable } from './realmChunks.ts';
import { meshLookOf } from './realmLooks.ts';
import { meshSlab } from './realmMeshCore.ts';
import { chunkSlab, lookTable } from './realmMesher.ts';
import { stairSample } from './stairMatch.ts';

const kit = ['dock_planks', 'pale_gravel', 'landing_stairs'] as const;

describe('waterside blocks on the land', () => {
  it('uses the selected stack, keeps only stair facing on reload and accepts the loaded step as a sample', () => {
    for (const id of kit) {
      const player = applyChange(createNewPlayer(undefined, 0), { reason: 'debug', materials: { [id]: 1 } }, 0)!;
      const state = { ...player, realm: newRealm(9) };
      const grid = decodeRealm(state.realm);
      const sp = findSpawn(grid);
      const face: Face = { x: sp.x + 1, y: sp.y - 1, z: sp.z, n: [0, 1, 0] };
      const r = placeRealmBlock(state, grid, face, id, 100, { x: sp.x + 0.5, y: sp.y, z: sp.z + 0.5 }, 3);
      if (!r.ok) throw new Error(r.problem);
      const reloaded = decodeRealm(r.state.realm);
      const stair = id === 'landing_stairs';
      expect(kindOf(reloaded, r.cell.x, r.cell.y, r.cell.z)).toBe(stair ? id + '@3' : id);
      expect(stairSample(reloaded, { ...r.cell, n: face.n }, id)).toEqual(stair ? { tool: id, facing: 3 } : null);
      expect(placeRealmBlock(r.state, grid, face, id, 200, null)).toEqual({ ok: false, problem: 'empty' });
    }
  });

  it('keeps one opaque batch and rotates the painted treads with all four stair facings', () => {
    const grid = newGrid(1, 1, REALM_MAX);
    const look = meshLookOf(() => grid.palette);
    const ids = ['stone', ...kit.slice(0, 2), ...[0, 1, 2, 3].map((n) => 'landing_stairs@' + n)];
    for (const [i, id] of ids.entries()) {
      setCell(grid, 4, 1, 4, kindIndex(grid, id));
      const slab = chunkSlab(grid, 0, 0);
      const { solid, lava, glass } = meshSlab(slab, atlasTable(grid, look));
      expect(lava.idx.length + glass.idx.length).toBe(0);
      const reference = meshSlab(slab, lookTable(grid, look)).solid;
      expect(solid.pos).toEqual(reference.pos);
      expect(solid.idx).toEqual(reference.idx);
      const top: number[] = [];
      for (let v = 0; v < solid.pos.length / 3; v++) {
        const up = solid.nrm[v * 3 + 1] === 1;
        expect(Math.floor(solid.uv[v * 2 + 1]! * 4)).toBe(Math.min(3, i));
        expect(solid.uv[v * 2]! > 0.5).toBe(i !== 0 && !up);
        if (up && solid.pos[v * 3 + 1] === 2) top.push(v);
      }
      if (i < 3) continue;
      const center = [0, 2].map((axis) => top.reduce((sum, v) => sum + solid.pos[v * 3 + axis]!, 0) / top.length);
      expect(center).toEqual([[4.5, 4.25], [4.75, 4.5], [4.5, 4.75], [4.25, 4.5]][i - 3]);
    }
  });
});
