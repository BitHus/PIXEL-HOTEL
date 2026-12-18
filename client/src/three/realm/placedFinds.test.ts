// BIG-LAND-4 (19 Dec): a wild find PLACED on the land draws as its find model, not a cube (realmMeshCore FORM_FIND + wildFinds3d.ts);
// one with a solid block on top keeps its cube (nothing floats); nothing goes on top and nobody stands on one (shared kinds + grid flags).
import { describe, expect, it } from 'vitest';
import { isFindKind, isStandTop, kindIndex, newGrid, R_STONE, REALM_MAX, realmNoTop, realmShapeOf, setCell, WILD_FIND_DEFS } from '@pixel-hotel/shared';
import { meshChunk, type MeshArrays } from './realmMesher.ts';
import { meshLookOf } from './realmLooks.ts';
import { placedFindModel, placedFindsNear, WILD_BUDGET } from './wildFindsPlan.ts';

const faces = (m: MeshArrays): number => m.idx.length / 6;

describe('placed wild finds on the land', () => {
  it('every wild find is a find kind with a model; placed stairs, terrain and plain blocks are not', () => {
    for (const f of WILD_FIND_DEFS) {
      expect(isFindKind(f.id), f.id).toBe(true);
      expect(placedFindModel(f.id), f.id).toBe(true);
      expect(realmShapeOf(f.id)).toBe('find');
      expect(realmNoTop(f.id)).toBe(true);
    }
    for (const k of ['granite', 't:stone', 'grass', 'granite_stairs@1']) {
      expect(isFindKind(k), k).toBe(false);
      expect(placedFindModel(k), k).toBe(false);
    }
  });

  it('nobody stands on a placed find (like a post); it is still solid (a wall to walk round)', () => {
    const g = newGrid(1, 1, REALM_MAX);
    const bush = kindIndex(g, 'wild_bush');
    setCell(g, 5, 3, 5, bush);
    expect(isStandTop(g, 5, 3, 5)).toBe(false);
    expect(g.flags[bush]! & 1).toBe(1);
  });

  it('the mesher draws no cube for a lone placed find, and the ground under it keeps its top face', () => {
    const g = newGrid(1, 1, REALM_MAX);
    const look = meshLookOf(() => g.palette);
    setCell(g, 3, 2, 3, R_STONE);
    const ground = faces(meshChunk(g, 0, 0, look).solid);
    expect(ground).toBe(6);
    setCell(g, 3, 3, 3, kindIndex(g, 'reed_bundle'));
    expect(faces(meshChunk(g, 0, 0, look).solid)).toBe(ground);
    expect(placedFindsNear(g, { x: 3, z: 3 }).map((f) => [f.kind, f.x, f.y, f.z])).toEqual([['reed_bundle', 3, 3, 3]]);
  });

  it('a placed find with a block on top keeps its cube (an older stack never floats) and is not drawn as a model', () => {
    const g = newGrid(1, 1, REALM_MAX);
    const look = meshLookOf(() => g.palette);
    setCell(g, 3, 3, 3, kindIndex(g, 'wild_bush'));
    setCell(g, 3, 4, 3, R_STONE);
    // bush cube (5 faces: its top is under the stone) + stone (6, its bottom face shows: the bush is never opaque for a neighbour)
    expect(faces(meshChunk(g, 0, 0, look).solid)).toBe(11);
    expect(placedFindsNear(g, { x: 3, z: 3 })).toEqual([]);
  });

  it('only finds within reach, nearest first, never more than the shared budget', () => {
    const g = newGrid(1, 1, REALM_MAX);
    const idx = kindIndex(g, 'clover_patch');
    for (let x = 0; x < 12; x++) for (let z = 0; z < 6; z++) setCell(g, 40 + x, 2, 40 + z, idx);
    setCell(g, 5, 2, 5, idx); // far away
    const near = placedFindsNear(g, { x: 40.5, z: 40.5 });
    expect(near.length).toBe(WILD_BUDGET.shown);
    expect(near[0]).toMatchObject({ x: 40, z: 40 });
    expect(near.some((f) => f.x === 5)).toBe(false);
  });
});
