// VOXEL PROTOTYPE (separate page voxel.html, no save, no GameAPI): the block realm as plain data, made from a seed (pure, no three.js).
// Blocks: grass (dirt with a grass top), dirt, stone, lava (a glowing liquid: not solid, never punched). Layer y = 0 is unbreakable.

export const REALM_W = 48;
export const REALM_D = 48;
export const REALM_H = 24;

export const AIR = 0;
export const GRASS = 1;
export const DIRT = 2;
export const STONE = 3;
export const LAVA = 4;
export type BlockId = typeof AIR | typeof GRASS | typeof DIRT | typeof STONE | typeof LAVA;

/** Hits to break a block (grass and dirt 2, stone 3). */
export const HITS: Readonly<Record<BlockId, number>> = { [AIR]: 0, [GRASS]: 2, [DIRT]: 2, [STONE]: 3, [LAVA]: 0 };
/** What a broken block drops into the bag (grass gives dirt). */
export const DROPS: Readonly<Record<BlockId, BlockId | null>> = { [AIR]: null, [GRASS]: DIRT, [DIRT]: DIRT, [STONE]: STONE, [LAVA]: null };

export function solid(id: number): boolean {
  return id === GRASS || id === DIRT || id === STONE;
}

export class Realm {
  readonly data: Uint8Array;
  constructor(
    readonly w = REALM_W,
    readonly h = REALM_H,
    readonly d = REALM_D,
  ) {
    this.data = new Uint8Array(w * h * d);
  }
  inside(x: number, y: number, z: number): boolean {
    return x >= 0 && z >= 0 && y >= 0 && x < this.w && z < this.d && y < this.h;
  }
  /** Outside the realm: air at the sides and above, stone below (no bottom faces are drawn). */
  get(x: number, y: number, z: number): number {
    if (y < 0) return STONE;
    if (!this.inside(x, y, z)) return AIR;
    return this.data[(y * this.d + z) * this.w + x]!;
  }
  set(x: number, y: number, z: number, id: BlockId): void {
    if (this.inside(x, y, z)) this.data[(y * this.d + z) * this.w + x] = id;
  }
  /** The highest solid block in a column (-1 = none). */
  top(x: number, z: number): number {
    for (let y = this.h - 1; y >= 0; y--) if (solid(this.get(x, y, z))) return y;
    return -1;
  }
}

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

function hash2(x: number, z: number, seed: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(seed, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth value noise in 0..1. */
function noise(x: number, z: number, seed: number): number {
  const x0 = Math.floor(x);
  const z0 = Math.floor(z);
  const fx = x - x0;
  const fz = z - z0;
  const s = (t: number): number => t * t * (3 - 2 * t);
  const a = hash2(x0, z0, seed);
  const b = hash2(x0 + 1, z0, seed);
  const c = hash2(x0, z0 + 1, seed);
  const d = hash2(x0 + 1, z0 + 1, seed);
  const u = s(fx);
  const v = s(fz);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Ground height (the standing level: the grass block sits at height - 1) of every column. */
export function heightMap(w: number, d: number, seed: number): Int32Array {
  const rnd = rngOf(seed ^ 0x51ed);
  const hills = Array.from({ length: 3 }, () => ({ x: 6 + rnd() * (w - 12), z: 6 + rnd() * (d - 12), r: 4 + rnd() * 4, h: 3 + rnd() * 3 }));
  const out = new Int32Array(w * d);
  for (let z = 0; z < d; z++)
    for (let x = 0; x < w; x++) {
      let n = noise(x / 11, z / 11, seed) * 3 + noise(x / 5, z / 5, seed + 7) * 1.2;
      for (const hl of hills) n += hl.h * Math.exp(-((x - hl.x) ** 2 + (z - hl.z) ** 2) / (2 * hl.r * hl.r));
      out[z * w + x] = Math.max(5, Math.min(REALM_H - 6, Math.round(8 + n)));
    }
  return out;
}

export interface MadeRealm {
  realm: Realm;
  /** Where the avatar appears: a column (x, z) and the standing level y. */
  spawn: { x: number; y: number; z: number };
}

/** The whole realm from a seed: grass over 3 dirt over stone, a few hills, underground lava pockets and 2 lava pools on the surface. */
export function makeRealm(seed: number, w = REALM_W, h = REALM_H, d = REALM_D): MadeRealm {
  const realm = new Realm(w, h, d);
  const hm = heightMap(w, d, seed);
  const rnd = rngOf(seed);
  for (let z = 0; z < d; z++)
    for (let x = 0; x < w; x++) {
      const top = hm[z * w + x]!;
      for (let y = 0; y < top; y++) realm.set(x, y, z, y === top - 1 ? GRASS : y >= top - 4 ? DIRT : STONE);
    }
  // Underground lava pockets (in the stone).
  for (let i = 0; i < 5; i++) {
    const cx = 4 + rnd() * (w - 8);
    const cz = 4 + rnd() * (d - 8);
    const cy = 1.5 + rnd() * 2.5;
    const r = 1.4 + rnd() * 1.2;
    for (let y = 1; y < h; y++)
      for (let z = Math.floor(cz - r); z <= cz + r; z++)
        for (let x = Math.floor(cx - r); x <= cx + r; x++)
          if ((x - cx) ** 2 + ((y - cy) * 1.4) ** 2 + (z - cz) ** 2 <= r * r && realm.get(x, y, z) === STONE) realm.set(x, y, z, LAVA);
  }
  // Surface pools: flat spots away from the middle (the spawn), the lava sits one below the lowest grass around it.
  let pools = 0;
  for (let tries = 0; tries < 200 && pools < 2; tries++) {
    const cx = 5 + Math.floor(rnd() * (w - 10));
    const cz = 5 + Math.floor(rnd() * (d - 10));
    if (Math.hypot(cx - w / 2, cz - d / 2) < 9) continue;
    let lo = Infinity;
    let hi = -Infinity;
    for (let z = cz - 3; z <= cz + 3; z++)
      for (let x = cx - 3; x <= cx + 3; x++) {
        lo = Math.min(lo, hm[z * w + x]!);
        hi = Math.max(hi, hm[z * w + x]!);
      }
    if (hi - lo > 1) continue;
    const level = lo - 2;
    const r = 2 + rnd() * 0.8;
    for (let z = cz - 3; z <= cz + 3; z++)
      for (let x = cx - 3; x <= cx + 3; x++) {
        if ((x - cx) ** 2 + (z - cz) ** 2 > r * r) continue;
        for (let y = level + 1; y < h; y++) realm.set(x, y, z, AIR);
        realm.set(x, level, z, LAVA);
      }
    pools++;
  }
  return { realm, spawn: findSpawn(realm) };
}

/** True when a lava block touches this cell (same level or the block under it), so standing there is hot. */
export function nearLava(realm: Realm, x: number, y: number, z: number): boolean {
  for (const [dx, dy, dz] of [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 0, 1],
    [0, 0, -1],
    [0, -1, 0],
  ] as const)
    if (realm.get(x + dx, y + dy, z + dz) === LAVA) return true;
  return false;
}

/** The free column nearest the middle that is not hot. */
export function findSpawn(realm: Realm): { x: number; y: number; z: number } {
  const cx = Math.floor(realm.w / 2);
  const cz = Math.floor(realm.d / 2);
  for (let r = 0; r < Math.max(realm.w, realm.d); r++)
    for (let z = cz - r; z <= cz + r; z++)
      for (let x = cx - r; x <= cx + r; x++) {
        if (Math.max(Math.abs(x - cx), Math.abs(z - cz)) !== r) continue;
        const t = realm.top(x, z);
        if (t >= 0 && realm.get(x, t + 1, z) === AIR && !nearLava(realm, x, t + 1, z)) return { x, y: t + 1, z };
      }
  return { x: cx, y: realm.h - 1, z: cz };
}
