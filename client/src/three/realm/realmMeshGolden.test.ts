// OW1 GOLDEN: the worker mesher makes the SAME land as the old main-thread mesher.
// 1. realmMeshCore (via meshChunk) = the frozen old mesher (realmMeshLegacy.testref.ts): every position, normal, colour, uv and index equal.
// 2. The packed vertices decode back to the old floats (positions exact, colours within one Uint16 step) = the same look on screen.
// 3. The worker protocol (handleMeshMessage, what realmMeshWorker.ts runs) gives byte-identical buffers to the main-thread fallback.
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  KIND_SOLID,
  kindIndex,
  newGrid,
  newRealmTerrain,
  decodeRealm,
  R_AIR,
  R_BEDROCK,
  R_GRASS,
  R_LAVA,
  R_STONE,
  R_WATER,
  REALM_CHUNK,
  REALM_MAX,
  REALM_POND_WATER_TOP,
  type RealmGrid,
  setCell,
} from '@pixel-hotel/shared';
import { AIR, BEDROCK, buildPacked, CHUNK_W, COL_MAX, GRASS, handleMeshMessage, LAVA, meshWorkerState, POS_Q, type PackedMesh, WATER, WATER_TOP } from './realmMeshCore.ts';
import { chunkSlab, lookTable, meshChunk, type MeshArrays, type MeshLook } from './realmMesher.ts';
import { meshLookOf } from './realmLooks.ts';
import { legacyMeshChunk } from './realmMeshLegacy.testref.ts';

/** A busy hand-built land (no terrain generator: another worker owns it): hills, stairs of all facings, lava, water, placed kinds. */
function busyGrid(seed: number): RealmGrid {
  const g = newGrid(1, seed, REALM_MAX);
  const brick = kindIndex(g, 'brick');
  const plank = kindIndex(g, 'plank');
  const stairs = [0, 1, 2, 3].map((f) => kindIndex(g, `plank_stairs@${f}`));
  let s = seed >>> 0 || 1;
  const rnd = (n: number): number => {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    return (s >>> 8) % n;
  };
  for (let z = 8; z < 40; z++)
    for (let x = 8; x < 40; x++) {
      const top = 3 + rnd(4);
      for (let y = 0; y <= top; y++) setCell(g, x, y, z, y === 0 ? R_BEDROCK : y === top ? R_GRASS : R_STONE);
      const r = rnd(20);
      if (r === 0) setCell(g, x, top, z, R_LAVA);
      else if (r === 1) setCell(g, x, top, z, R_WATER);
      else if (r === 2) setCell(g, x, top + 1, z, stairs[rnd(4)]!);
      else if (r === 3) for (let y = top + 1; y < top + 4; y++) setCell(g, x, y, z, rnd(2) ? brick : plank);
    }
  return g;
}

const lookOf = (g: RealmGrid): MeshLook => meshLookOf(() => g.palette);

function expectSame(a: MeshArrays, b: MeshArrays): void {
  expect(a.idx).toEqual(b.idx);
  expect(a.pos).toEqual(b.pos);
  expect(a.nrm).toEqual(b.nrm);
  expect(a.uv).toEqual(b.uv);
  expect(a.col).toEqual(b.col);
}

/** The packed mesh decoded as the GPU reads it (positions / POS_Q + chunk origin, normalized ints). */
function decode(p: PackedMesh, ox: number, oz: number) {
  return {
    pos: Array.from(p.pos, (v, i) => v / POS_Q + (i % 3 === 0 ? ox : i % 3 === 2 ? oz : 0)),
    nrm: Array.from(p.nrm, (v) => Math.max(v / 127, -1)),
    col: p.col ? Array.from(p.col, (v) => (v / 65535) * COL_MAX) : [],
    uv: Array.from(p.uv, (v) => v / 65535),
    idx: Array.from(p.idx),
  };
}

describe('OW1 realm mesh core = the old mesher', () => {
  it('uses the shared grid indices', () => {
    expect([AIR, BEDROCK, GRASS, LAVA, WATER, CHUNK_W, WATER_TOP]).toEqual([R_AIR, R_BEDROCK, R_GRASS, R_LAVA, R_WATER, REALM_CHUNK, REALM_POND_WATER_TOP]);
  });

  it('every chunk of a busy land: identical vertex data (order, positions, normals, uvs, colours)', () => {
    const g = busyGrid(7);
    const look = lookOf(g);
    let faces = 0;
    for (let cz = 0; cz < REALM_MAX / CHUNK_W; cz++)
      for (let cx = 0; cx < REALM_MAX / CHUNK_W; cx++) {
        const now = meshChunk(g, cx, cz, look);
        const old = legacyMeshChunk(g, cx, cz, look);
        expectSame(now.solid, old.solid);
        expectSame(now.lava, old.lava);
        faces += now.solid.idx.length / 6;
      }
    expect(faces).toBeGreaterThan(2000);
  });

  it('a generated terrain realm (window edges, lava pockets, the pond): identical', () => {
    const g = decodeRealm(newRealmTerrain(11));
    const look = lookOf(g);
    for (let cz = 0; cz < REALM_MAX / CHUNK_W; cz++)
      for (let cx = 0; cx < REALM_MAX / CHUNK_W; cx++) {
        const now = meshChunk(g, cx, cz, look);
        const old = legacyMeshChunk(g, cx, cz, look);
        expectSame(now.solid, old.solid);
        expectSame(now.lava, old.lava);
      }
  });

  it('a gen 2 island (its own footprint, terrain kinds, the whole claim): identical, chunk by chunk', () => {
    const g = decodeRealm(newRealmTerrain(5, 96, 2));
    expect(g.gen).toBe(2);
    const look = lookOf(g);
    let faces = 0;
    for (let cz = 0; cz < Math.ceil(g.d / CHUNK_W); cz++)
      for (let cx = 0; cx < Math.ceil(g.w / CHUNK_W); cx++) {
        const now = meshChunk(g, cx, cz, look);
        const old = legacyMeshChunk(g, cx, cz, look);
        expectSame(now.solid, old.solid);
        expectSame(now.lava, old.lava);
        faces += now.solid.idx.length / 6;
      }
    expect(faces).toBeGreaterThan(5000);
  });

  it('property: random small lands (any kinds, stairs flagged by hand) mesh identically', () => {
    const STAIR = 9;
    fc.assert(
      fc.property(fc.array(fc.tuple(fc.integer({ min: 14, max: 34 }), fc.integer({ min: 0, max: 6 }), fc.integer({ min: 14, max: 34 }), fc.constantFrom(R_STONE, R_GRASS, R_LAVA, R_WATER, STAIR)), { maxLength: 160 }), fc.integer({ min: 0, max: 3 }), (cells, facing) => {
        const g = newGrid(1, 1, REALM_MAX);
        g.flags[STAIR] = KIND_SOLID;
        for (const [x, y, z, k] of cells) setCell(g, x, y, z, k);
        const look: MeshLook = { color: (i) => ({ top: [0.3 + i * 0.01, 0.5, 0.7], side: [0.9, 0.2 + i * 0.02, 0.4], sideTile: i === R_GRASS }), stair: (i) => (i === STAIR ? facing : null) };
        for (const [cx, cz] of [[0, 0], [1, 1], [2, 1], [1, 2], [2, 2]] as const) {
          const now = meshChunk(g, cx, cz, look);
          const old = legacyMeshChunk(g, cx, cz, look);
          expectSame(now.solid, old.solid);
          expectSame(now.lava, old.lava);
        }
      }),
      { numRuns: 60 },
    );
  });
});

describe('OW1 packed vertices', () => {
  it('decode to the old floats: positions and normals exact, colours and uvs within one 16-bit step; about 19 bytes a vertex', () => {
    const g = busyGrid(3);
    const look = lookOf(g);
    const t = lookTable(g, look);
    let verts = 0;
    let bytes = 0;
    for (const [cx, cz] of [[0, 0], [1, 1], [2, 1], [1, 2]] as const) {
      const old = legacyMeshChunk(g, cx, cz, look);
      const p = buildPacked(chunkSlab(g, cx, cz), t);
      for (const [m, o, isLava] of [[p.solid, old.solid, false], [p.lava, old.lava, true]] as const) {
        if (!m) {
          expect(o.idx.length).toBe(0);
          continue;
        }
        const d = decode(m, cx * CHUNK_W, cz * CHUNK_W);
        expect(d.idx).toEqual(o.idx);
        d.pos.forEach((v, i) => expect(Math.abs(v - o.pos[i]!)).toBeLessThan(1e-9));
        d.nrm.forEach((v, i) => expect(v).toBe(o.nrm[i]! + 0));
        if (!isLava) d.col.forEach((v, i) => expect(Math.abs(v - o.col[i]!)).toBeLessThanOrEqual(COL_MAX / 65535));
        d.uv.forEach((v, i) => expect(Math.abs(v - o.uv[i]! * (isLava ? 0.5 : 1))).toBeLessThanOrEqual(1 / 65535));
        const n = m.pos.length / 3;
        verts += n;
        bytes += m.pos.byteLength + m.nrm.byteLength + (m.col?.byteLength ?? 0) + m.uv.byteLength;
      }
      // No colour clipped: the old colours stay under COL_MAX.
      expect(Math.max(...old.solid.col)).toBeLessThan(COL_MAX);
    }
    expect(bytes / verts).toBeLessThanOrEqual(19);
  });

  it('the worker protocol gives byte-identical buffers to the main-thread fallback; jobs before a look are ignored; drop forgets the view', () => {
    const g = busyGrid(5);
    const t = lookTable(g, lookOf(g));
    const tables = meshWorkerState();
    const clock = (): number => 0;
    expect(handleMeshMessage(tables, { t: 'mesh', view: 1, k: 5, seq: 1, slab: chunkSlab(g, 1, 1) }, clock)).toBeNull();
    // Structured clone, as postMessage does.
    handleMeshMessage(tables, structuredClone({ t: 'look', view: 1, table: t }), clock);
    for (const [cx, cz] of [[0, 0], [1, 1], [2, 2], [1, 2]] as const) {
      const out = handleMeshMessage(tables, structuredClone({ t: 'mesh' as const, view: 1, k: cz * 4 + cx, seq: 9, slab: chunkSlab(g, cx, cz) }), clock)!;
      expect(out.reply).toMatchObject({ t: 'done', view: 1, k: cz * 4 + cx, seq: 9 });
      const here = buildPacked(chunkSlab(g, cx, cz), t);
      expect(out.reply.chunk).toEqual(here);
      expect(out.transfer.length).toBe((here.solid ? 5 : 0) + (here.lava ? 4 : 0) + (here.water ? 5 : 0));
    }
    handleMeshMessage(tables, { t: 'drop', view: 1 }, clock);
    expect(tables.size).toBe(0);
  });

  it('the slab reads the window rules: outside the window air, the border holds the neighbours', () => {
    const g = newGrid(1, 1, 24);
    setCell(g, g.x0, 2, g.z0, R_STONE);
    const s = chunkSlab(g, Math.floor(g.x0 / CHUNK_W), Math.floor(g.z0 / CHUNK_W));
    expect(s.cells.some((v) => v === R_STONE)).toBe(true);
    // Outside the window nothing but air.
    const out = chunkSlab(g, 0, 0);
    expect(out.cells.every((v) => v === R_AIR)).toBe(true);
  });
});
