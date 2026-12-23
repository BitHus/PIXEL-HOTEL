// REALM TERRAIN (B1 S1, docs/PLAN-REALM-B1.md 1): the seeded base land, PURE PER CELL (baseCell), defined over the whole REALM_MAX x
// REALM_MAX footprint in absolute coordinates, so growing the window never changes terrain already seen. Nothing of it is stored: a
// saved realm keeps only its diff against this (codec.ts). Gen 1 (frozen, pinned by a golden-hash test): y 0 bedrock, stone up to
// y 5, REALM_DIRT_LAYERS dirt, a grass top at REALM_GROUND_Y; low hills (at most +REALM_HILL_MAX) away from the flat middle; a few
// deep lava pockets in the stone and ONE small surface lava pool near (not at) the middle. GEN 2 (the designed island, 2 Dec) lives in
// gen2/world.ts: these functions only dispatch to it; the gen 1 code is never changed.
import {
  REALM_CHUNK,
  REALM_DIRT_LAYERS,
  REALM_FLAT_RADIUS,
  REALM_GROUND_Y,
  REALM_H,
  REALM_HILL_MAX,
  REALM_LAVA_FREE_RADIUS,
  REALM_LAVA_POCKETS,
  REALM_MAX,
  REALM_POOL_DIST,
  REALM_POOL_R,
} from '../config/realm.ts';
import { cell2, ground2 } from './gen2/world.ts';
import { worldOf } from './gen4/world.ts';
import { plateCell, plateChunk, plateGround, platePlots } from './plate.ts';
import { getCell, islandGen, isSolid, R_AIR, R_BEDROCK, R_DIRT, R_GRASS, R_LAVA, R_STONE, type RealmCell, type RealmGrid, topSolid } from './grid.ts';

// GEN 4, the wild worlds: exported here so the rules and the client reach them through the realm index.
export { type World4, world4, type WorldFind, worldFindOf, worldKindOf, worldOf } from './gen4/world.ts';
export { WORLD_KINDS, type WorldKind } from './gen4/config.ts';

/** A small seeded rng (mulberry32). */
export function rngOf(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A hash of a column and a seed in 0..1. */
export function hash2(x: number, z: number, seed: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(seed, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth value noise in 0..1. */
export function noise(x: number, z: number, seed: number): number {
  const x0 = Math.floor(x);
  const z0 = Math.floor(z);
  const s = (t: number): number => t * t * (3 - 2 * t);
  const a = hash2(x0, z0, seed);
  const b = hash2(x0 + 1, z0, seed);
  const c = hash2(x0, z0 + 1, seed);
  const d = hash2(x0 + 1, z0 + 1, seed);
  const u = s(x - x0);
  const v = s(z - z0);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

interface Features {
  pockets: { x: number; y: number; z: number; r: number }[];
  pool: { x: number; z: number; r: number };
}

const MID = REALM_MAX / 2;
const featureCache = new Map<number, Features>();

/** The seeded features of gen 1 (pure: the cache only saves work). */
function featuresOf(seed: number): Features {
  const hit = featureCache.get(seed);
  if (hit) return hit;
  const rnd = rngOf(seed ^ 0x1a7a);
  // L6: a pocket whose edge would come within REALM_LAVA_FREE_RADIUS of the middle is drawn again (pure: the same rnd stream).
  const pockets = Array.from({ length: REALM_LAVA_POCKETS }, () => {
    for (;;) {
      const p = { x: 3 + rnd() * (REALM_MAX - 6), z: 3 + rnd() * (REALM_MAX - 6), y: 1.5 + rnd() * 2, r: 1.2 + rnd() * 0.8 };
      if (Math.hypot(p.x - MID, p.z - MID) - p.r >= REALM_LAVA_FREE_RADIUS + 0.5) return p;
    }
  });
  const a = rnd() * Math.PI * 2;
  const dist = REALM_POOL_DIST.min + rnd() * (REALM_POOL_DIST.max - REALM_POOL_DIST.min);
  const pool = { x: MID + Math.cos(a) * dist, z: MID + Math.sin(a) * dist, r: REALM_POOL_R };
  const f = { pockets, pool };
  if (featureCache.size > 64) featureCache.clear();
  featureCache.set(seed, f);
  return f;
}

function checkGen(gen: number): void {
  if (gen !== 1 && gen !== 3 && !islandGen(gen)) throw new Error(`unknown realm generator ${gen}`);
}

function inPool(f: Features, x: number, z: number): boolean {
  return Math.hypot(x + 0.5 - f.pool.x, z + 0.5 - f.pool.z) <= f.pool.r;
}

/** The grass top y of a column (the base stand level is one above). Pool columns report their lava level. */
export function groundAt(gen: number, seed: number, x: number, z: number): number {
  checkGen(gen);
  if (islandGen(gen)) return ground2(worldOf(gen, seed), x, z);
  if (gen === 3) return plateGround(); // GEN 3: the plate (plate.ts)
  const f = featuresOf(seed);
  if (inPool(f, x, z)) return REALM_GROUND_Y - 1;
  const dMid = Math.hypot(x + 0.5 - MID, z + 0.5 - MID);
  const dPool = Math.hypot(x + 0.5 - f.pool.x, z + 0.5 - f.pool.z);
  if (dMid < REALM_FLAT_RADIUS || dPool < f.pool.r + 2) return REALM_GROUND_Y;
  const n = noise(x / 9, z / 9, seed + 11) * 0.75 + noise(x / 4, z / 4, seed + 23) * 0.25;
  const hill = Math.max(0, Math.min(REALM_HILL_MAX, Math.floor((n - 0.56) * 7)));
  return REALM_GROUND_Y + hill;
}

/** Ground (grass top) heights of a w x d area from (x0, z0), row by row. */
export function heightMap(gen: number, seed: number, x0: number, z0: number, w: number, d: number): Int32Array {
  const out = new Int32Array(w * d);
  for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) out[z * w + x] = groundAt(gen, seed, x0 + x, z0 + z);
  return out;
}

/** The base kind of one cell given its column's ground (the shared body of baseCell and makeBaseChunk). */
function cellIn(f: Features, top: number, pool: boolean, x: number, y: number, z: number): number {
  if (y < 0 || y === 0) return R_BEDROCK;
  if (y >= REALM_H) return R_AIR;
  if (pool) {
    if (y === top) return R_LAVA;
    if (y > top) return R_AIR;
  } else {
    if (y > top) return R_AIR;
    if (y === top) return R_GRASS;
  }
  if (y > REALM_GROUND_Y - REALM_DIRT_LAYERS - 1) return R_DIRT;
  for (const p of f.pockets) if ((x + 0.5 - p.x) ** 2 + ((y + 0.5 - p.y) * 1.4) ** 2 + (z + 0.5 - p.z) ** 2 <= p.r * p.r) return R_LAVA;
  return R_STONE;
}

/** The base (untouched) kind of a cell as an index into REALM_BASE_PALETTE. Outside the footprint: air (below y 0 bedrock). */
export function baseCell(gen: number, seed: number, x: number, y: number, z: number): number {
  checkGen(gen);
  if (islandGen(gen)) return cell2(worldOf(gen, seed), x, y, z);
  if (gen === 3) return plateCell(x, y, z);
  if (y < 0) return R_BEDROCK;
  if (x < 0 || z < 0 || x >= REALM_MAX || z >= REALM_MAX || y >= REALM_H) return R_AIR;
  const f = featuresOf(seed);
  return cellIn(f, groundAt(gen, seed, x, z), inPool(f, x, z), x, y, z);
}

/** The base cells of chunk (cx, cz): REALM_CHUNK x REALM_H x REALM_CHUNK at (y * CHUNK + lz) * CHUNK + lx (the codec's order). */
export function makeBaseChunk(gen: number, seed: number, cx: number, cz: number): Uint8Array {
  checkGen(gen);
  const C = REALM_CHUNK;
  if (gen === 3) return plateChunk(cx, cz);
  const out = new Uint8Array(C * REALM_H * C);
  if (islandGen(gen)) {
    const w = worldOf(gen, seed);
    for (let y = 0; y < REALM_H; y++) for (let lz = 0; lz < C; lz++) for (let lx = 0; lx < C; lx++) out[(y * C + lz) * C + lx] = cell2(w, cx * C + lx, y, cz * C + lz);
    return out;
  }
  const f = featuresOf(seed);
  for (let lz = 0; lz < C; lz++)
    for (let lx = 0; lx < C; lx++) {
      const x = cx * C + lx;
      const z = cz * C + lz;
      const top = groundAt(gen, seed, x, z);
      const pool = inPool(f, x, z);
      for (let y = 0; y < REALM_H; y++) out[(y * C + lz) * C + lx] = cellIn(f, top, pool, x, y, z);
    }
  return out;
}

/** The seeded surface lava pool (centre in blocks, radius) of a seed: the W1 plot rule keeps its plots away from it. */
export function surfacePoolOf(seed: number): { x: number; z: number; r: number } {
  return { ...featuresOf(seed).pool };
}

/** True when lava touches this cell (same level or the block under it), so standing there is hot. */
export function nearLava(g: RealmGrid, x: number, y: number, z: number): boolean {
  for (const [dx, dy, dz] of [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 0, 1],
    [0, 0, -1],
    [0, -1, 0],
  ] as const)
    if (getCell(g, x + dx, y + dy, z + dz) === R_LAVA) return true;
  return false;
}

/** The free stand spot nearest the window's middle that is not hot (the realm's first spawn). */
export function findSpawn(g: RealmGrid): RealmCell {
  // GEN 3: the search starts at the plate's doorstep (the tavern front is on the north edge, not round the middle).
  // GEN 4: at the world's own arrival cell (not the middle).
  const door = g.gen === 3 ? platePlots().door : g.gen === 4 ? worldOf(4, g.seed).door : null;
  const cx = door ? door.x : g.x0 + Math.floor(g.size / 2);
  const cz = door ? door.z : g.z0 + Math.floor(g.size / 2);
  for (let r = 0; r < g.size; r++)
    for (let z = cz - r; z <= cz + r; z++)
      for (let x = cx - r; x <= cx + r; x++) {
        if (Math.max(Math.abs(x - cx), Math.abs(z - cz)) !== r) continue;
        const t = topSolid(g, x, z);
        if (t >= 0 && t + 2 < g.h && !isSolid(g, x, t + 1, z) && !isSolid(g, x, t + 2, z) && getCell(g, x, t + 1, z) === R_AIR && !nearLava(g, x, t + 1, z))
          return { x, y: t + 1, z };
      }
  return { x: cx, y: g.h - 1, z: cz };
}
