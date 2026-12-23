import { expect, it } from 'vitest';
import { kindIndex, newGrid, REALM_MAX, setCell } from '@pixel-hotel/shared';
import { atlasTable } from './realmChunks.ts';
import { JOIN_GLASS, JOIN_GROUND, JOIN_HEDGE, JOIN_PATH, JOIN_WAY, runOn } from './realmJoins.ts';
import { joinOf, meshLookOf } from './realmLooks.ts';
import { type MeshArrays, meshSlab, packMesh, POS_Q } from './realmMeshCore.ts';
import { chunkSlab } from './realmMesher.ts';

type At = readonly [number, number, number, string];
/** The chunk at the origin with these blocks in the air (y 5 and up). */
function mesh(...blocks: At[]): { solid: MeshArrays; glass: MeshArrays } {
  const g = newGrid(1, 1, REALM_MAX);
  for (const [x, y, z, k] of blocks) setCell(g, x, y, z, kindIndex(g, k));
  return meshSlab(chunkSlab(g, 0, 0), atlasTable(g, meshLookOf(() => g.palette)));
}
const tris = (m: MeshArrays): number => m.idx.length / 3;
/** The corners as points. */
const points = (m: MeshArrays): number[][] => Array.from({ length: m.pos.length / 3 }, (_, i) => m.pos.slice(i * 3, i * 3 + 3));

it('knows which land kinds join', () => {
  const j = (k: string): number => joinOf(k).join;
  expect(['glass', 'red_glass', 'window_pane'].map(j)).toEqual([JOIN_GLASS, JOIN_GLASS, JOIN_GLASS]);
  expect(['hedge_block', 'firefly_hedge'].map(j)).toEqual([JOIN_HEDGE, JOIN_HEDGE]);
  expect([j('pale_gravel'), j('cobblestone'), j('t:path'), j('grass')]).toEqual([JOIN_PATH, JOIN_PATH, JOIN_WAY, JOIN_GROUND]);
  expect(['brick', 'stone', 'plank_stairs@1', 'roof_tiles@2', 'leaded_window', 'lava'].map(j)).toEqual([0, 0, 0, 0, 0, 0]);
});

it('makes glass beside glass one window: no pane between them, also between two colours', () => {
  const one = mesh([5, 5, 5, 'glass']);
  expect(tris(one.glass)).toBe(12);
  for (const next of ['glass', 'red_glass']) expect(tris(mesh([5, 5, 5, 'glass'], [6, 5, 5, next]).glass)).toBe(20);
  // the frame: 12 edges on a single block; two blocks share a run, so four edges fewer each and only thin bars between
  expect(tris(one.solid)).toBe(12 * 8);
  expect(tris(mesh([5, 5, 5, 'glass'], [6, 5, 5, 'glass']).solid)).toBe(2 * (8 * 8 + 4 * 4));
});

it('frames a window in a wall only round the opening', () => {
  const wall: At[] = [];
  for (let x = 4; x <= 7; x++) for (let y = 5; y <= 7; y++) wall.push([x, y, 5, (x === 5 || x === 6) && y === 6 ? 'glass' : 'brick']);
  const { glass, solid } = mesh(...wall);
  expect(tris(glass)).toBe(2 * 2 * 2);
  const plain = mesh(...wall.map(([x, y, z]): At => [x, y, z, 'brick'])).solid;
  // per pane, front and back: three frame edges (their wall side left out) and half a bar; the wall shows six faces more round the hole
  expect(tris(solid) - tris(plain)).toBe(2 * 2 * (3 * 6 + 4) + 6 * 2 - 2 * 2 * 2);
});

it('closes a hedge row: the ends stand back, the joint does not', () => {
  const xs = (m: MeshArrays): number[] => points(m).map((p) => p[0]!);
  const row = mesh([5, 5, 5, 'hedge_block'], [6, 5, 5, 'hedge_block']).solid;
  expect(Math.min(...xs(row))).toBeCloseTo(5.06);
  expect(Math.max(...xs(row))).toBeCloseTo(6.94);
  expect(row.nrm.filter((_, i) => i % 3 === 0 && Math.abs(row.nrm[i]!) === 1)).toHaveLength(8); // only the two ends look along x
  // a corner closes the sliver its neighbours leave open
  const corner = mesh([5, 5, 5, 'hedge_block'], [6, 5, 5, 'hedge_block'], [5, 5, 6, 'hedge_block']).solid;
  expect(points(corner).some((p, i) => p[0] === 6 && corner.nrm[i * 3] === 1)).toBe(true);
});

it('lays a kerb only where a path meets grass or air, never on a stacked wall or against a building', () => {
  const kerb = (m: MeshArrays): number => points(m).filter((p) => p[1]! > 6.001 && p[1]! < 6.1).length;
  const lone = kerb(mesh([5, 5, 5, 'pale_gravel']).solid);
  expect(lone).toBeGreaterThan(0);
  expect(kerb(mesh([5, 5, 5, 'pale_gravel'], [6, 5, 5, 'cobblestone']).solid)).toBe(lone * 2 * 0.75);
  expect(kerb(mesh([5, 5, 5, 'pale_gravel'], [6, 5, 5, 'brick']).solid)).toBe(lone * 0.75);
  expect(kerb(mesh([5, 5, 5, 'pale_gravel'], [6, 5, 5, 'grass']).solid)).toBe(lone);
  expect(kerb(mesh([5, 5, 5, 'cobblestone'], [5, 4, 5, 'cobblestone']).solid)).toBe(0);
  expect([runOn(0, true, true), runOn(0, false, false), runOn(1, false, false)]).toEqual([0.07, 0, 1]);
  expect(runOn(1, true, true)).toBeCloseTo(0.93);
});

it('caps a ridge and boards the free edges of a roof, and leaves a running slope alone', () => {
  const above = (m: MeshArrays, y: number): number => points(m).filter((p) => p[1]! > y).length;
  const ridge = mesh([5, 5, 5, 'roof_tiles@2'], [5, 5, 6, 'roof_tiles@0']).solid;
  expect(above(ridge, 6.06)).toBeGreaterThan(0);
  // a slope that climbs on into the next row has no cap at its high edge
  const cap = (m: MeshArrays): number => points(m).filter((p) => Math.abs(p[2]! - 5.87) < 1e-6 && p[1]! > 6).length;
  expect(cap(ridge)).toBeGreaterThan(0);
  expect(cap(mesh([5, 5, 5, 'roof_tiles@2'], [5, 6, 6, 'roof_tiles@2']).solid)).toBe(0);
});

it('never leaves its own cell sideways, so the packed corners stay exact at a chunk edge', () => {
  for (const k of ['glass', 'hedge_block', 'pale_gravel', 'roof_tiles@1', 'slate_roof@2']) {
    const { solid, glass } = mesh([0, 5, 0, k], [0, 5, 1, k]);
    for (const m of [solid, glass]) {
      for (const p of points(m)) expect(Math.min(p[0]!, p[2]!)).toBeGreaterThanOrEqual(0);
      const packed = packMesh(m, 0, 0, 1, true);
      if (packed) expect(Math.max(...packed.pos)).toBeLessThan(10 * POS_Q);
    }
  }
});
