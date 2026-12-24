// B7 (23 Dec): every cube on the land has a drawn face, the blocks with a shape of their own wear it, and nothing floats on a half shape.
import { describe, expect, it } from 'vitest';
import { BLOCK_TYPES, formOf, kindIndex, newGrid, placedKind, REALM_MAX, setCell } from '@pixel-hotel/shared';
import { landModelOf } from './landModels.ts';
import { atlasTable } from './realmChunks.ts';
import { isSeeThrough, meshLookOf } from './realmLooks.ts';
import { buildPacked, FORM_FENCE, FORM_MODEL, meshSlab, PAINTED } from './realmMeshCore.ts';
import { chunkSlab } from './realmMesher.ts';
import { realmRareSpots } from './realmRares.ts';

const land = (cells: readonly (readonly [number, number, number, string])[]) => {
  const g = newGrid(1, 1, REALM_MAX);
  for (const [x, y, z, k] of cells) setCell(g, x, y, z, kindIndex(g, k));
  const table = atlasTable(g, meshLookOf(() => g.palette));
  return { g, table, mesh: () => meshSlab(chunkSlab(g, 0, 0), table).solid };
};
const tris = (cells: readonly (readonly [number, number, number, string])[]): number => land(cells).mesh().idx.length / 3;

describe('blocks on the land', () => {
  it('no block is one flat colour: each has a painted row, its material has one, or it is glass', () => {
    const flat = BLOCK_TYPES.map((b) => b.id as string).filter((id) => !PAINTED.includes(formOf(id)?.material ?? id) && !isSeeThrough(id));
    // the two toys are vertex-coloured models
    expect(flat.sort()).toEqual(['kick_ball', 'stone_slab', 'toy_door'].filter((id) => flat.includes(id)));
    expect(new Set(PAINTED).size).toBe(PAINTED.length);
    expect(PAINTED.length).toBeLessThanOrEqual(255);
  });

  it('every model stays in its cell, on the 0.01 steps, within the triangle budget', () => {
    for (const b of BLOCK_TYPES) {
      const pair = landModelOf(b.id);
      for (const m of pair ? [pair.open, pair.capped] : []) {
        if (!m) continue;
        expect(m.idx.length / 3, b.id).toBeLessThanOrEqual(640);
        for (let i = 0; i < m.pos.length; i++) {
          const v = m.pos[i]!;
          expect(v).toBeGreaterThanOrEqual(0);
          if (i % 3 !== 1) expect(v).toBeLessThanOrEqual(1);
          expect(Math.abs(v * 100 - Math.round(v * 100))).toBeLessThan(1e-3);
        }
      }
    }
  });

  it('a cut stone is a true cube; the moonwell shows its sunken water only with air above it, and a boxed-in stone costs nothing', () => {
    expect(tris([[4, 4, 4, 'obsidian']])).toBe(92); // NO COPIES 24 DEC: its gold line and cut edge are drawn round the group (faceVariants.ts), a loose one costs as much as a legendary frame
    expect(tris([[4, 4, 4, 'obsidian'], [5, 4, 4, 'obsidian'], [6, 4, 4, 'obsidian']]) - tris([[4, 4, 4, 'obsidian'], [5, 4, 4, 'obsidian']])).toBe(32); // one more in a row
    expect(tris([[4, 4, 4, 'hearthstar']])).toBe(92); // the raised frame of a legendary
    expect(tris([[4, 4, 4, 'moonwell']])).toBe(108);
    const pair = (id: string): number => tris([[4, 4, 4, id], [4, 5, 4, 'stone']]);
    expect(pair('moonwell')).toBe(pair('hearthstar')); // closed under another block
    const around = [[3, 4, 4], [5, 4, 4], [4, 3, 4], [4, 5, 4], [4, 4, 3], [4, 4, 5]] as const;
    const shell = around.map(([x, y, z]) => [x, y, z, 'stone'] as const);
    expect(tris([...shell, [4, 4, 4, 'obsidian']])).toBe(tris(shell) - 12); // only the six inner faces it hides are gone
  });

  it('a fence reaches to the fence beside it and packs inside the chunk', () => {
    const { g, table } = land([[4, 4, 4, 'plank_fence'], [4, 4, 5, 'plank_fence'], [8, 4, 4, 'toy_door']]);
    expect(table.form![kindIndex(g, 'plank_fence')]).toBe(FORM_FENCE);
    expect(table.form![kindIndex(g, 'toy_door')]).toBe(FORM_MODEL);
    const s = land([[4, 4, 4, 'plank_fence'], [4, 4, 5, 'plank_fence']]).mesh();
    const xs = s.pos.filter((_, i) => i % 3 === 0);
    expect([Math.min(...xs), Math.max(...xs)]).toEqual([4.4, 4.6]); // the rails run along z only
    expect(buildPacked(chunkSlab(g, 0, 0), table).solid).not.toBeNull();
  });

  it('emblems and auras sit on whole cubes only', () => {
    const at = (id: string) => realmRareSpots(land([[4, 4, 4, placedKind(id, 2)]]).g).length;
    expect(at('marble')).toBe(1);
    for (const id of ['marble_slab', 'marble_post', 'marble_stairs']) expect(at(id), id).toBe(0);
  });
});
