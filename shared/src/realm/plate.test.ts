import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { REALM_CHUNK, REALM_GEN_PLATE, REALM_H, REALM_PLATE_BUILD_TOP, REALM_PLATE_DIG_LAYERS, REALM_PLATE_ENABLED, REALM_PLATE_MAX, REALM_PLATE_START, REALM_TAVERN_PLOT } from '../config/realm.ts';
import { REALM_GEN } from '../config/realm.ts';
import { chunkKey, chunkOf, chunksOf, decodeRealm, encodeChunk, startSizeOf } from './codec.ts';
import { basePaletteOf, breakable, footprintOf, getCell, kindOf, R_AIR, R_BEDROCK, REALM_BASE_PALETTE, setCell, topSolid } from './grid.ts';
import { placeRealmBlock, realmPlaceProblem } from './place.ts';
import { PLATE_TOP_Y, plateCell, platePlots, realmBuildTop } from './plate.ts';
import { inPlot, protectedPlot, tavernPlot } from './plots.ts';
import { pondOf, pondWaterCells } from './pond.ts';
import { hitRealmBlock } from './punch.ts';
import { newRealm } from './state.ts';
import { baseCell, findSpawn, groundAt, makeBaseChunk } from './terrain.ts';
import { always, realmKit } from './testKit.ts';

/** FNV-1a over every base cell of the plate footprint (all heights). */
function plateHash(seed: number): string {
  let h = 0x811c9dc5;
  for (let y = 0; y < REALM_H; y++)
    for (let z = 0; z < REALM_PLATE_MAX; z++)
      for (let x = 0; x < REALM_PLATE_MAX; x++) {
        h ^= baseCell(REALM_GEN_PLATE, seed, x, y, z);
        h = Math.imul(h, 0x01000193) >>> 0;
      }
  return h.toString(16).padStart(8, '0');
}

describe('realm gen 3: the plate (LAND PLATE S1)', () => {
  it('stays behind its flag: new games keep REALM_GEN', () => {
    expect(REALM_PLATE_ENABLED).toBe(false);
    expect(REALM_GEN).not.toBe(REALM_GEN_PLATE);
    expect(REALM_GEN_PLATE).toBe(3);
  });

  it('GOLDEN HASH: the plate generator never changes (a change needs a new generator number)', () => {
    expect(REALM_PLATE_DIG_LAYERS).toBe(0); // the hash below is the no-digging plate (owner Q3)
    expect(plateHash(12345)).toBe('f8f6edc5');
  });

  it('is the same for every seed (property): only the save diff makes a plate yours', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 2 ** 31 }), fc.integer({ min: 0, max: 3 }), fc.integer({ min: 0, max: 3 }), (seed, cx, cz) => {
        expect(makeBaseChunk(REALM_GEN_PLATE, seed, cx, cz)).toEqual(makeBaseChunk(REALM_GEN_PLATE, 1, cx, cz));
      }),
      { numRuns: 40 },
    );
  });

  it('y 0 is the plate, everything above is air, nothing outside the footprint; makeBaseChunk = baseCell', () => {
    for (const [x, z] of [[0, 0], [31, 17], [REALM_PLATE_MAX - 1, REALM_PLATE_MAX - 1]] as const) {
      expect(plateCell(x, 0, z)).toBe(R_BEDROCK);
      for (let y = 1; y < REALM_H; y++) expect(plateCell(x, y, z)).toBe(R_AIR);
      expect(groundAt(REALM_GEN_PLATE, 9, x, z)).toBe(PLATE_TOP_Y);
    }
    expect(plateCell(-1, 0, 5)).toBe(R_AIR);
    expect(plateCell(5, 0, REALM_PLATE_MAX)).toBe(R_AIR);
    expect(plateCell(5, -1, 5)).toBe(R_BEDROCK);
    const C = REALM_CHUNK;
    const chunk = makeBaseChunk(REALM_GEN_PLATE, 4, 2, 3);
    for (let y = 0; y < 3; y++) for (let lz = 0; lz < C; lz += 5) for (let lx = 0; lx < C; lx += 3) expect(chunk[(y * C + lz) * C + lx]).toBe(baseCell(REALM_GEN_PLATE, 4, 2 * C + lx, y, 3 * C + lz));
  });

  it('a new plate: the gen 1 base palette, a 24 window centred in the 64 footprint, flat at y 0, nothing in its diff', () => {
    expect(footprintOf(REALM_GEN_PLATE)).toEqual({ w: REALM_PLATE_MAX, d: REALM_PLATE_MAX });
    expect(basePaletteOf(REALM_GEN_PLATE)).toEqual(REALM_BASE_PALETTE);
    expect(startSizeOf(REALM_GEN_PLATE)).toBe(REALM_PLATE_START);
    expect(chunksOf(REALM_GEN_PLATE)).toEqual({ nx: 4, nz: 4 });
    const r = newRealm(77, undefined, REALM_GEN_PLATE);
    expect(r.gen).toBe(3);
    expect(r.size).toBe(REALM_PLATE_START);
    expect(r.chunks).toEqual({});
    const g = decodeRealm(r);
    expect(g.x0).toBe((REALM_PLATE_MAX - REALM_PLATE_START) / 2);
    for (let z = g.z0; z < g.z0 + g.size; z++) for (let x = g.x0; x < g.x0 + g.size; x++) expect(topSolid(g, x, z)).toBe(0);
    // Outside the window: air (the plate beyond is only the look's rim).
    expect(topSolid(g, g.x0 - 1, g.z0)).toBe(-1);
    for (let cz = 0; cz < 4; cz++) for (let cx = 0; cx < 4; cx++) expect(encodeChunk(g, cx, cz)).toBeNull();
  });

  it('the tavern stands on the north edge of the START window, the doorstep south of it is the spawn; a grown plate keeps it', () => {
    const p = platePlots();
    const g = decodeRealm(newRealm(5, undefined, REALM_GEN_PLATE));
    expect(p.tavern.z0).toBe(g.z0);
    expect(p.tavern.w).toBe(REALM_TAVERN_PLOT.w);
    expect(p.tavern.d).toBe(REALM_TAVERN_PLOT.d);
    expect(p.tavern.x0 + Math.floor(p.tavern.w / 2)).toBe(p.door.x);
    expect(p.door.z).toBe(p.tavern.z0 + p.tavern.d);
    expect(findSpawn(g)).toEqual({ x: p.door.x, y: 1, z: p.door.z });
    expect(tavernPlot({ gen: 3, seed: 5, size: REALM_PLATE_START })).toEqual(p);
    expect(tavernPlot({ gen: 3, seed: 99, size: REALM_PLATE_START + 16 })).toEqual(p);
    expect(protectedPlot(g, p.tavern.x0, p.tavern.z0)).toBe('tavern');
    expect(protectedPlot(g, p.door.x, p.door.z)).toBeNull();
    expect(inPlot(p.shaft, p.door.x, p.door.z)).toBe(false);
  });

  it('no seeded pond: the pond plot is empty with a finite level and no water anywhere', () => {
    const g = decodeRealm(newRealm(8, undefined, REALM_GEN_PLATE));
    const pond = pondOf(g);
    expect(pond.w * pond.d).toBe(0);
    expect(Number.isFinite(pond.level)).toBe(true);
    expect(pondWaterCells(g)).toEqual([]);
    for (let z = g.z0; z < g.z0 + g.size; z++) for (let x = g.x0; x < g.x0 + g.size; x++) expect(kindOf(g, x, 1, z)).toBe('air');
  });

  it('places a bag block on the plate (ledger, diff, decodes back) and never breaks the plate', () => {
    const { s, g, sp, body } = realmKit({ dirt: 5 }, REALM_GEN_PLATE);
    expect(sp.y).toBe(1);
    const ground = { x: sp.x + 1, y: 0, z: sp.z };
    expect(breakable(g, ground.x, 0, ground.z)).toBe(false);
    const hit = hitRealmBlock(s, g, ground, 100, 0, always(0.5), body);
    expect(hit.ok).toBe(false);
    const r = placeRealmBlock(s, g, { ...ground, n: [0, 1, 0] }, 'dirt', 100, body);
    if (!r.ok) throw new Error(r.problem);
    expect(r.cell).toEqual({ x: ground.x, y: 1, z: ground.z });
    expect(r.state.player.materials.dirt).toBe(4);
    const { cx, cz } = chunkOf(ground.x, ground.z);
    expect(Object.keys(r.state.realm.chunks)).toEqual([chunkKey(cx, cz)]);
    expect(kindOf(decodeRealm(r.state.realm), ground.x, 1, ground.z)).toBe('dirt');
    expect(getCell(decodeRealm(r.state.realm), ground.x, 0, ground.z)).toBe(R_BEDROCK);
  });

  it('builds up to y REALM_PLATE_BUILD_TOP and no higher (other generators keep REALM_H - 1)', () => {
    expect(realmBuildTop(REALM_GEN_PLATE)).toBe(REALM_PLATE_BUILD_TOP);
    expect(realmBuildTop(2)).toBe(REALM_H - 1);
    const g = decodeRealm(newRealm(3, undefined, REALM_GEN_PLATE));
    const x = g.x0 + 2;
    const z = g.z0 + g.size - 2;
    for (let y = 1; y < REALM_PLATE_BUILD_TOP; y++) setCell(g, x, y, z, 3);
    expect(realmPlaceProblem({ plants: {} }, g, { x, y: REALM_PLATE_BUILD_TOP, z }, null)).toBeNull();
    setCell(g, x, REALM_PLATE_BUILD_TOP, z, 3);
    expect(realmPlaceProblem({ plants: {} }, g, { x, y: REALM_PLATE_BUILD_TOP + 1, z }, null)).toBe('too_high');
  });
});
