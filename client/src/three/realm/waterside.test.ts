import { describe, expect, it } from 'vitest';
import {
  applyChange, createNewPlayer, decodeRealm, findSpawn, kindIndex, kindOf, newGrid, newRealm,
  placeRealmBlock, REALM_MAX, setCell, type Face,
} from '@pixel-hotel/shared';
import { atlasTable } from './realmChunks.ts';
import { meshLookOf } from './realmLooks.ts';
import { ATLAS_INSET, ATLAS_PAIRS, ATLAS_ROWS, buildPacked, meshSlab, PAINTED, POS_Q } from './realmMeshCore.ts';

/** Undo the atlas layout (SPLICE TREE S2: ATLAS_PAIRS side + top pairs per physical row): logical row, side face, local u and v. */
function atlasAt(u: number, v: number): { row: number; side: boolean; lu: number; lv: number } {
  const cols = u * 2 * ATLAS_PAIRS;
  const pair = Math.min(ATLAS_PAIRS - 1, Math.floor(cols / 2));
  const within = cols - 2 * pair;
  const side = within >= 1;
  const t = v * ATLAS_ROWS;
  const phys = Math.floor(t);
  return { row: phys * ATLAS_PAIRS + pair, side, lu: (within - (side ? 1 : 0) - ATLAS_INSET) / (1 - 2 * ATLAS_INSET), lv: (t - phys - ATLAS_INSET) / (1 - 2 * ATLAS_INSET) };
}
import { chunkSlab, lookTable } from './realmMesher.ts';
import { stairSample } from './stairMatch.ts';

const kit = ['dock_planks', 'pale_gravel', 'landing_stairs'] as const;

describe('waterside blocks on the land', () => {
  it('keeps the dock weave at one scale on two consecutive stairs in every direction', () => {
    const directions = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
    for (const [facing, [dx, dz]] of directions.entries()) {
      const grid = newGrid(1, 1, REALM_MAX);
      const stairs = kindIndex(grid, 'landing_stairs@' + facing);
      setCell(grid, 6, 1, 6, stairs);
      setCell(grid, 6 + dx, 2, 6 + dz, stairs);
      setCell(grid, 6 + 2 * dx, 2, 6 + 2 * dz, kindIndex(grid, 'dock_planks'));
      const { solid, glass, lava } = buildPacked(chunkSlab(grid, 0, 0), atlasTable(grid, meshLookOf(() => grid.palette)));
      expect(glass).toBeNull();
      expect(lava).toBeNull();
      const { pos, nrm, uv } = solid!;
      let tops = 0, fronts = 0, dock = 0;
      for (let v = 0; v < pos.length / 3; v++) {
        const x = pos[v * 3]! / POS_Q, y = pos[v * 3 + 1]! / POS_Q, z = pos[v * 3 + 2]! / POS_Q;
        const top = nrm[v * 3 + 1]! > 0;
        const front = nrm[v * 3]! * dx + nrm[v * 3 + 2]! * dz < 0;
        if (!top && !front) continue;
        // Undo the atlas row, column and inset on the packed GPU coordinates.
        const at = atlasAt(uv[v * 2]! / 65535, uv[v * 2 + 1]! / 65535);
        const localV = at.lv;
        // The GPU stores a normalized uint16. Undoing the row and inset scales its half-step error.
        const expectV = (want: number) => expect(Math.abs(localV - want)).toBeLessThanOrEqual(ATLAS_ROWS / (2 * 65535 * (1 - 2 * ATLAS_INSET)) + 1e-12);
        if (at.row === 1) {
          if (!top) continue;
          dock++;
          expect(at.side).toBe(false);
          expect(at.lu).toBeCloseTo(x - (6 + 2 * dx), 3);
          expectV(7 + 2 * dz - z);
          continue;
        }
        const across = -(x - 6.5) * dz + (z - 6.5) * dx + 0.5;
        const along = (x - 6.5) * dx + (z - 6.5) * dz + 0.5;
        expect(at.side).toBe(!top);
        expect(at.lu).toBeCloseTo(across, 3);
        if (top) {
          tops++;
          expectV(along - (y > 2 ? 1 : 0));
        } else {
          fronts++;
          expectV(y - 1 - Math.floor(along));
        }
      }
      expect([tops, fronts, dock]).toEqual([16, 16, 4]);
    }
  });

  it('keeps orchard and coastal faces on separate painted rows in the packed land mesh', () => {
    const grid = newGrid(1, 1, REALM_MAX);
    for (const [i, id] of ['limewash', 'grape_trellis', 'terracotta_edge', 'shell_tile', 'rope_post', 'sea_brick'].entries()) {
      setCell(grid, 4, 1, 4, kindIndex(grid, id));
      const { solid } = buildPacked(chunkSlab(grid, 0, 0), atlasTable(grid, meshLookOf(() => grid.palette)));
      const { uv, nrm } = solid!;
      for (let v = 0; v < uv.length / 2; v++) {
        const at = atlasAt(uv[v * 2]! / 65535, uv[v * 2 + 1]! / 65535);
        expect(at.row).toBe(i + 4);
        expect(!at.side).toBe(nrm[v * 3 + 1]! > 0);
      }
    }
  });

  it('uses the selected stack, keeps only stair facing on reload and accepts the loaded step as a sample', () => {
    for (const id of [...kit, 'limewash', 'grape_trellis', 'terracotta_edge', 'shell_tile', 'rope_post', 'sea_brick'] as const) {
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

  it('uses only the selected landing stair when matching an oak stair and keeps both after reload', () => {
    const player = applyChange(createNewPlayer(undefined, 0), { reason: 'debug', materials: { oak_stairs: 1, landing_stairs: 1 } }, 0)!;
    const state = { ...player, realm: newRealm(9) };
    const grid = decodeRealm(state.realm);
    const sp = findSpawn(grid);
    const face: Face = { x: sp.x + 1, y: sp.y - 1, z: sp.z, n: [0, 1, 0] };
    const oak = placeRealmBlock(state, grid, face, 'oak_stairs', 100, null, 2);
    if (!oak.ok) throw new Error(oak.problem);
    const loaded = decodeRealm(oak.state.realm);
    const sample = stairSample(loaded, { ...oak.cell, n: face.n }, 'landing_stairs')!;
    const landing = placeRealmBlock(oak.state, loaded, { ...oak.cell, n: [-1, 0, 0] }, sample.tool, 200, null, sample.facing);
    if (!landing.ok) throw new Error(landing.problem);
    expect(landing.state.player.materials.landing_stairs ?? 0).toBe(0);
    expect(landing.state.player.materials.oak_stairs).toBe(oak.state.player.materials.oak_stairs);
    const reloaded = decodeRealm(landing.state.realm);
    expect(kindOf(reloaded, oak.cell.x, oak.cell.y, oak.cell.z)).toBe('oak_stairs@2');
    expect(kindOf(reloaded, landing.cell.x, landing.cell.y, landing.cell.z)).toBe('landing_stairs@2');
  });

  it('keeps one opaque batch and rotates the painted treads with all four stair facings', () => {
    const grid = newGrid(1, 1, REALM_MAX);
    const look = meshLookOf(() => grid.palette);
    const ids = ['t:stone', ...kit.slice(0, 2), ...[0, 1, 2, 3].map((n) => 'landing_stairs@' + n)];
    for (const [i, id] of ids.entries()) {
      setCell(grid, 4, 1, 4, kindIndex(grid, id));
      const slab = chunkSlab(grid, 0, 0);
      const { solid, lava, glass } = meshSlab(slab, { ...atlasTable(grid, look), join: undefined }); // the gravel's kerb: realmJoins.test.ts
      expect(lava.idx.length + glass.idx.length).toBe(0);
      const reference = meshSlab(slab, lookTable(grid, look)).solid;
      expect(solid.pos).toEqual(reference.pos);
      expect(solid.idx).toEqual(reference.idx);
      const top: number[] = [];
      for (let v = 0; v < solid.pos.length / 3; v++) {
        const up = solid.nrm[v * 3 + 1] === 1;
        const at = atlasAt(solid.uv[v * 2]!, solid.uv[v * 2 + 1]!);
        expect(at.row).toBe(i === 0 ? PAINTED.indexOf('stone') + 1 : Math.min(3, i)); // 25 Dec: wild stone is painted too
        expect(at.side).toBe(!up);
        if (up && solid.pos[v * 3 + 1] === 2) top.push(v);
      }
      if (i < 3) continue;
      const center = [0, 2].map((axis) => top.reduce((sum, v) => sum + solid.pos[v * 3 + axis]!, 0) / top.length);
      expect(center).toEqual([[4.5, 4.25], [4.75, 4.5], [4.5, 4.75], [4.25, 4.5]][i - 3]);
    }
  });
});
