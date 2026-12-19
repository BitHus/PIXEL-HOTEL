// LAND BUDGET 19 DEC (docs/PERF-19DEC.md): the land (gen 2 island, 6 x 6 chunks of 16) is the heaviest place by triangles: live 96k bare,
// 102.6k with placed finds + one pour of water, 125-139 draw calls on a phone (360 x 780 @2, main + shadow pass, e2e/tools/perf-19dec.mjs).
// LIVE CAPS (browser only, so NOT asserted here; check with perf-19dec.mjs after a land change): LAND_CALLS_CAP 150, LAND_TRIS_CAP 110,000.
// What can be counted without WebGL is the TERRAIN MESH (the worker mesher's own arrays, realmMeshCore): the whole island, main pass and
// the sun's shadow pass (the terrain casts, so every triangle counts twice). The rest of the live number (plants, trees, critters,
// finds, water, sky, people, sprites) is the measured gap (about 40k) and is tracked by perf-19dec.mjs, not here.
// Measured 19 Dec on 3 seeds: 27.9k to 28.2k triangles, 36 chunks, so the caps below sit a little above: growth gets noticed.
import { decodeRealm, newRealmTerrain, REALM_CHUNK } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { meshLookOf } from './realmLooks.ts';
import { meshChunk } from './realmMesher.ts';

/** The live caps from the task (documented, browser-measured). */
const LAND_CALLS_CAP = 150;
const LAND_TRIS_CAP = 110_000;
/** Offline caps: terrain triangles of the whole island (one pass) and terrain draw calls (solid + lava + glass per chunk, two passes). */
const TERRAIN_TRIS_MAX = 33_000;
const TERRAIN_CALLS_MAX = 100;

function island(seed: number): { tris: number; meshes: number; chunks: number } {
  const g = decodeRealm(newRealmTerrain(seed, undefined, 2));
  const look = meshLookOf(() => g.palette);
  const n = g.size / REALM_CHUNK;
  let tris = 0;
  let meshes = 0;
  for (let cz = 0; cz < n; cz++)
    for (let cx = 0; cx < n; cx++) {
      const m = meshChunk(g, cx, cz, look);
      for (const a of [m.solid, m.lava, m.glass]) {
        const t = a.idx.length / 3;
        if (t > 0) {
          tris += t;
          meshes++;
        }
      }
    }
  return { tris, meshes, chunks: n * n };
}

describe('land budget (terrain mesh, offline)', () => {
  for (const seed of [1, 7, 42]) {
    it(`island seed ${seed}: terrain triangles and calls stay under the cap`, () => {
      const r = island(seed);
      expect(r.chunks).toBe(36);
      expect(r.tris).toBeLessThanOrEqual(TERRAIN_TRIS_MAX);
      // the shadow pass draws the casters again: the live frame sees about twice the terrain
      expect(r.tris * 2).toBeLessThanOrEqual(LAND_TRIS_CAP);
      expect(r.meshes * 2).toBeLessThanOrEqual(TERRAIN_CALLS_MAX);
      expect(r.meshes * 2).toBeLessThanOrEqual(LAND_CALLS_CAP);
    });
  }
});
