// REALM WATER 3D: the water mesh of a chunk (tops, sides only toward air, winding, wave and shore attributes).
import { describe, expect, it } from 'vitest';
import { chunkOf, decodeRealm, R_AIR, getCell, kindIndex, newGrid, newRealmTerrain, R_STONE, R_WATER, REALM_CHUNK, REALM_MAX, type RealmGrid, setCell, storeChunk } from '@pixel-hotel/shared';
import { gridOf, syncChunks } from './realmSync.ts';
import { meshWater, WATER_SIDE_SHADE, WATER_TOP, type WaterMesh } from './water3d.ts';

/** An all-air grid whose window is the whole footprint. */
const empty = (): RealmGrid => newGrid(1, 1, REALM_MAX);
const quads = (m: WaterMesh): number => m.idx.length / 6;
/** A stone floor at y 0..ground-1 under the whole chunk (0, 0). */
const floor = (g: RealmGrid, ground: number): void => {
  for (let x = 0; x < 2 * REALM_CHUNK; x++) for (let z = 0; z < 2 * REALM_CHUNK; z++) for (let y = 0; y < ground; y++) setCell(g, x, y, z, R_STONE);
};
const tops = (m: WaterMesh): number => m.nrm.filter((v, i) => i % 3 === 1 && v === 1).length / 4;

describe('realm water mesh', () => {
  it('a water cell in a closed hole draws only its top quad, WATER_TOP up, waving', () => {
    const g = empty();
    floor(g, 5);
    setCell(g, 4, 4, 4, R_WATER);
    const m = meshWater(g, 0, 0);
    expect(quads(m)).toBe(1);
    expect(m.pos.filter((_, i) => i % 3 === 1).every((y) => y === 4 + WATER_TOP)).toBe(true);
    expect(m.wave).toEqual([1, 1, 1, 1]);
    // A lone column meets the shore on all four edges (a foam ring).
    expect(m.edges).toEqual(Array(16).fill(1));
  });

  it('a pool of 3 x 3: the middle column has no shore edge, a corner column two', () => {
    const g = empty();
    floor(g, 5);
    for (let x = 3; x < 6; x++) for (let z = 3; z < 6; z++) setCell(g, x, 4, z, R_WATER);
    const m = meshWater(g, 0, 0);
    expect(quads(m)).toBe(9);
    const quadEdges = (q: number) => m.edges.slice(q * 16, q * 16 + 4);
    const sums = Array.from({ length: 9 }, (_, q) => quadEdges(q).reduce((a, b) => a + b, 0)).sort();
    expect(sums).toEqual([0, 1, 1, 1, 1, 2, 2, 2, 2]);
  });

  it('depth tint: a lone puddle is all shallow; a wide pool is shallow at its banks and deeper in the middle; sides are mid', () => {
    const g = empty();
    floor(g, 5);
    setCell(g, 13, 4, 13, R_WATER);
    const lone = meshWater(g, 0, 0);
    expect(lone.deep.length).toBe(16);
    expect(lone.deep.every((v) => v === 0)).toBe(true);
    for (let x = 2; x < 10; x++) for (let z = 2; z < 10; z++) setCell(g, x, 4, z, R_WATER);
    const m = meshWater(g, 0, 0);
    // Corner values of the top quad of a column: the first vertex's 4 values (x0z0, x0z1, x1z1, x1z0).
    const corners = (x: number, z: number): number[] => {
      for (let v = 0; v < m.pos.length / 3; v += 4) if (m.pos[v * 3] === x && m.pos[v * 3 + 2] === z && m.nrm[v * 3 + 1] === 1) return m.deep.slice(v * 4, v * 4 + 4);
      return [];
    };
    const edge = corners(2, 2);
    const middle = corners(5, 5);
    expect(edge[0]).toBe(0); // the bank corner
    expect(Math.min(...middle)).toBeGreaterThan(Math.max(...edge));
    expect(m.deep.every((v) => v >= 0 && v <= 1)).toBe(true);
    // A column 3 deep reads deeper than a 1-deep one at the same bank distance.
    const g2 = empty();
    floor(g2, 2);
    for (let y = 2; y < 5; y++) setCell(g2, 4, y, 4, R_WATER);
    setCell(g2, 4, 4, 5, R_WATER);
    const m2 = meshWater(g2, 0, 0);
    const top = (x: number, z: number): number[] => {
      for (let v = 0; v < m2.pos.length / 3; v += 4) if (m2.pos[v * 3] === x && m2.pos[v * 3 + 2] === z && m2.nrm[v * 3 + 1] === 1) return m2.deep.slice(v * 4, v * 4 + 4);
      return [];
    };
    expect(top(4, 4).reduce((p, c) => p + c, 0)).toBeGreaterThan(top(4, 5).reduce((p, c) => p + c, 0));
    const side = m2.shade.findIndex((s) => s === WATER_SIDE_SHADE);
    expect(m2.deep.slice(side * 4, side * 4 + 4)).toEqual([0.6, 0.6, 0.6, 0.6]);
  });

  it('water on a ledge (air beside it) draws side faces; blocks and water beside it draw none', () => {
    const g = empty();
    floor(g, 4);
    setCell(g, 4, 4, 4, R_WATER); // stands on the floor, air on all four sides at y 4
    const m = meshWater(g, 0, 0);
    expect(quads(m)).toBe(5);
    expect(tops(m)).toBe(1);
    expect(m.shade.filter((s) => s === WATER_SIDE_SHADE).length).toBe(16);
    setCell(g, 5, 4, 4, R_STONE);
    setCell(g, 3, 4, 4, R_WATER);
    expect(quads(meshWater(g, 0, 0))).toBe(2 + 5); // two tops; the pair shows 5 open sides (n, s of each + the far x side)
  });

  it('water at the window edge (the gen 2 sea running off the land) draws its outer side and no foam along the edge', () => {
    const g = empty();
    floor(g, 4);
    setCell(g, 0, 4, 4, R_WATER); // x 0 = the window's west edge
    setCell(g, 1, 4, 4, R_STONE);
    setCell(g, 0, 4, 3, R_STONE);
    setCell(g, 0, 4, 5, R_STONE);
    const m = meshWater(g, 0, 0);
    expect(tops(m)).toBe(1);
    expect(quads(m)).toBe(2); // the top + the outer (-x) side
    expect(m.nrm.slice(12, 15)).toEqual([-1, 0, 0]);
    expect(m.edges.slice(0, 4)).toEqual([1, 0, 1, 1]); // +x shore (stone), -x the edge (no foam), +z / -z stone
  });

  it('a column of 3 water cells: one top, no faces between them; sides of the lower cells do not wave', () => {
    const g = empty();
    floor(g, 2);
    for (let y = 2; y < 5; y++) setCell(g, 4, y, 4, R_WATER);
    const m = meshWater(g, 0, 0);
    expect(tops(m)).toBe(1);
    expect(quads(m)).toBe(1 + 3 * 4);
    // Only the top cell's sides carry wave corners (2 of 4 each), plus the 4 top corners.
    expect(m.wave.filter((w) => w === 1).length).toBe(4 + 4 * 2);
  });

  it('water under a block has no top face', () => {
    const g = empty();
    floor(g, 5);
    setCell(g, 4, 4, 4, R_WATER);
    setCell(g, 4, 5, 4, R_STONE);
    expect(quads(meshWater(g, 0, 0))).toBe(0);
  });

  it('every quad is wound so its face normal points the way of its normal attribute', () => {
    const g = empty();
    floor(g, 3);
    for (let x = 2; x < 6; x++) for (let z = 2; z < 5; z++) setCell(g, x, 3, z, R_WATER);
    setCell(g, 9, 3, 9, R_WATER);
    const m = meshWater(g, 0, 0);
    const v = (i: number) => [m.pos[i * 3]!, m.pos[i * 3 + 1]!, m.pos[i * 3 + 2]!];
    for (let q = 0; q < m.idx.length; q += 6) {
      const [a, b, c] = [v(m.idx[q]!), v(m.idx[q + 1]!), v(m.idx[q + 2]!)];
      const e1 = [b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!];
      const e2 = [c[0]! - a[0]!, c[1]! - a[1]!, c[2]! - a[2]!];
      const cr = [e1[1]! * e2[2]! - e1[2]! * e2[1]!, e1[2]! * e2[0]! - e1[0]! * e2[2]!, e1[0]! * e2[1]! - e1[1]! * e2[0]!];
      const n = [m.nrm[m.idx[q]! * 3]!, m.nrm[m.idx[q]! * 3 + 1]!, m.nrm[m.idx[q]! * 3 + 2]!];
      expect(cr[0]! * n[0]! + cr[1]! * n[1]! + cr[2]! * n[2]!).toBeGreaterThan(0);
    }
  });

  it('only the chunk asked for: water in the next chunk is not drawn here', () => {
    const g = empty();
    floor(g, 5);
    setCell(g, REALM_CHUNK + 2, 4, 2, R_WATER);
    expect(quads(meshWater(g, 0, 0))).toBe(0);
    expect(quads(meshWater(g, 1, 0))).toBe(1);
  });

  it('the client grid sync lays POURED water back in a re-decoded chunk (the diff stores it as air)', () => {
    const saved = newRealmTerrain(7);
    const client = gridOf(saved);
    const apiGrid = decodeRealm({ ...saved, palette: [...saved.palette] });
    const x = apiGrid.x0 + 3;
    const z = apiGrid.z0 + 3;
    // A block placed in the chunk, while a poured water cell sits there too (saved only as a key).
    setCell(apiGrid, x + 2, 12, z, kindIndex(apiGrid, 'brick'));
    const next = { ...saved, palette: apiGrid.palette, chunks: { ...saved.chunks }, water: [`${x},12,${z}`] };
    const { cx, cz } = chunkOf(x, z);
    storeChunk(next, apiGrid, cx, cz);
    syncChunks(client, next, [{ cx, cz }]);
    expect(getCell(client, x, 12, z)).toBe(R_WATER);
    expect(getCell(client, x + 2, 12, z)).not.toBe(R_WATER);
  });

  it('a gen 2 island (lake, river, sea ring): every water column gets exactly one top or a covered top, fast enough for the main thread', () => {
    const g = decodeRealm(newRealmTerrain(5, 96, 2));
    let tops = 0;
    let open = 0;
    const t0 = performance.now();
    for (let cz = 0; cz < Math.ceil(g.d / REALM_CHUNK); cz++)
      for (let cx = 0; cx < Math.ceil(g.w / REALM_CHUNK); cx++) {
        const m = meshWater(g, cx, cz);
        tops += m.nrm.filter((v, i) => i % 3 === 1 && v === 1).length / 4;
      }
    const ms = performance.now() - t0;
    for (let z = g.z0; z < g.z0 + g.size; z++)
      for (let x = g.x0; x < g.x0 + g.size; x++)
        for (let y = g.h - 2; y > 0; y--)
          if (getCell(g, x, y, z) === R_WATER) {
            if (getCell(g, x, y + 1, z) === R_AIR) open++;
            break;
          }
    expect(open).toBeGreaterThan(64); // the lake alone is 64+ columns
    expect(tops).toBe(open);
    expect(ms).toBeLessThan(2000); // a few ms in a browser; generous for a loaded CI box
  });
});
