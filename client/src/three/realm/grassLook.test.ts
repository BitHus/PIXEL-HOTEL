import { expect, it } from 'vitest';
import { kindIndex, newGrid, REALM_MAX, setCell } from '@pixel-hotel/shared';
import { atlasTable } from './realmChunks.ts';
import { meshLookOf } from './realmLooks.ts';
import { meshSlab } from './realmMeshCore.ts';
import { chunkSlab } from './realmMesher.ts';

it('gives grass on placed dirt the same top, fringe and seams as wild grass', () => {
  const mesh = (kind: string) => {
    const g = newGrid(1, 1, REALM_MAX);
    setCell(g, 4, 3, 5, kindIndex(g, 'grass'));
    setCell(g, 5, 3, 5, kindIndex(g, kind));
    return meshSlab(chunkSlab(g, 0, 0), atlasTable(g, meshLookOf(() => g.palette))).solid;
  };
  const wild = mesh('grass');
  expect(mesh('dirt@grass')).toEqual(wild);
  expect(mesh('dirt')).not.toEqual(wild);
});
