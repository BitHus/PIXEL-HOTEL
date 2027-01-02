// LW1 MEADOW LIFE (docs/PLAN-LIVELY-WORLDS-4DEC.md): WHERE the realm's little flyers live and WHICH of them are out now. Pure (no three.js,
// no clock): homes come from the island's own pieces (shared gen2 realmPiecesStanding: flower patches, reeds in the pond) and the water
// columns near the avatar; the plan picks only homes near the avatar, so the life layer stays inside its budget (LIFE_BUDGET) whatever
// the island holds. By day: butterflies at flower patches, dragonflies over reeds and water. By night: fireflies over reeds and banks.
// Draw only, never a rule. The 3D side is realmLife3d.ts.
import { getCell, R_AIR, R_WATER, REALM_POND_WATER_TOP, type RealmGrid } from '@pixel-hotel/shared';

/** A home a flyer circles: a world point (cell corner coords + 0.5 already applied) and a stable 0..1 hash (phase, colour). */
export interface LifeHome {
  x: number;
  y: number;
  z: number;
  k: number;
}

/** A standing island piece (the fields realmPiecesStanding gives). */
export interface LifePiece {
  kind: string;
  x: number;
  y: number;
  z: number;
}

/** Only homes within this many columns of the avatar spawn anything (near-player spawn). */
export const LIFE_NEAR_R = 14;
/** The avatar must move this many columns before the homes are picked again. */
export const LIFE_REPICK_STEP = 3;
/** At most this many of each kind at once. */
export const LIFE_MAX = { butterflies: 8, dragonflies: 4, fireflies: 16 } as const;
/** Butterflies per flower patch, fireflies per reed / bank home. */
export const LIFE_PER_PATCH = 2;
export const LIFE_FIREFLIES_PER_HOME = 3;
/** Flower cells within this many columns (each axis) of a patch's first cell belong to that patch (a gen 2 patch has radius 2). */
export const LIFE_PATCH_JOIN = 4;
/** The lattice step of the water scan (every Nth column: dragonfly / bank homes are thinned). */
export const LIFE_SCAN_STEP = 2;

/** Triangles of one instance (realmLife3d.ts builds exactly these; its test checks the geometries). */
export const LIFE_TRIS = { wing: 2, body: 12, firefly: 20 } as const;
/** LW1's share of the life layer budget (plan: perf3d at most +2 calls, +400 tris; the whole layer +6 / +2,500). */
export const LIFE_BUDGET = { calls: 2, tris: 400 } as const;

export interface LifeHomes {
  /** One home per flower patch (its centre). */
  patches: LifeHome[];
  /** One home per reed piece. */
  reeds: LifeHome[];
}

/** Stable 0..1 hash of two integers. */
export function lifeHash(a: number, b: number, salt = 0): number {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(salt + 7, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

const isFlower = (kind: string): boolean => kind.startsWith('flowers_');

/** The homes of an island from its standing pieces: flower cells joined into patches, every reed piece. Same pieces = same homes. */
export function lifeHomes(pieces: readonly LifePiece[]): LifeHomes {
  const groups: { x0: number; z0: number; sx: number; sz: number; y: number; n: number }[] = [];
  for (const p of pieces) {
    if (!isFlower(p.kind)) continue;
    const g = groups.find((q) => Math.abs(q.x0 - p.x) <= LIFE_PATCH_JOIN && Math.abs(q.z0 - p.z) <= LIFE_PATCH_JOIN);
    if (g) {
      g.sx += p.x;
      g.sz += p.z;
      g.y = Math.max(g.y, p.y);
      g.n++;
    } else groups.push({ x0: p.x, z0: p.z, sx: p.x, sz: p.z, y: p.y, n: 1 });
  }
  const patches = groups.map((g) => ({ x: g.sx / g.n + 0.5, y: g.y, z: g.sz / g.n + 0.5, k: lifeHash(g.x0, g.z0, 1) }));
  // Reeds stand in the pond: their home is at the water surface of their cell.
  const reeds = pieces.filter((p) => p.kind === 'reeds').map((p) => ({ x: p.x + 0.5, y: p.y + REALM_POND_WATER_TOP, z: p.z + 0.5, k: lifeHash(p.x, p.z, 2) }));
  return { patches, reeds };
}

/** The top non-air cell's y of a column (-1 = none). */
function topY(g: RealmGrid, x: number, z: number): number {
  for (let y = g.h - 1; y >= 0; y--) if (getCell(g, x, y, z) !== R_AIR) return y;
  return -1;
}

/**
 * Water homes near (cx, cz) within r columns, on a LIFE_SCAN_STEP lattice: `water` = an open water surface (y = the surface; the flyer
 * adds its height), `banks` = a dry column with water beside it (y = its stand cell, on the edge toward the water). Pure on the grid.
 */
export function waterHomes(g: RealmGrid, cx: number, cz: number, r = LIFE_NEAR_R, step = LIFE_SCAN_STEP): { water: LifeHome[]; banks: LifeHome[] } {
  const water: LifeHome[] = [];
  const banks: LifeHome[] = [];
  const x0 = Math.floor(cx / step) * step - Math.ceil(r / step) * step;
  const z0 = Math.floor(cz / step) * step - Math.ceil(r / step) * step;
  for (let z = z0; z <= cz + r; z += step)
    for (let x = x0; x <= cx + r; x += step) {
      if ((x - cx) * (x - cx) + (z - cz) * (z - cz) > r * r) continue;
      const y = topY(g, x, z);
      if (y < 0) continue;
      if (getCell(g, x, y, z) === R_WATER) {
        water.push({ x: x + 0.5, y: y + REALM_POND_WATER_TOP, z: z + 0.5, k: lifeHash(x, z, 3) });
        continue;
      }
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const ny = topY(g, x + dx, z + dz);
        if (ny >= 0 && ny <= y && getCell(g, x + dx, ny, z + dz) === R_WATER) {
          banks.push({ x: x + 0.5 + dx * 0.5, y: y + 1, z: z + 0.5 + dz * 0.5, k: lifeHash(x, z, 4) });
          break;
        }
      }
    }
  return { water, banks };
}

/** The homes within r of (px, pz), nearest first (ties by x then z: stable), at most n. */
export function pickNear(homes: readonly LifeHome[], px: number, pz: number, n: number, r = LIFE_NEAR_R): LifeHome[] {
  return homes
    .map((h) => ({ h, d: (h.x - px) ** 2 + (h.z - pz) ** 2 }))
    .filter((e) => e.d <= r * r)
    .sort((a, b) => a.d - b.d || a.h.x - b.h.x || a.h.z - b.h.z)
    .slice(0, n)
    .map((e) => e.h);
}

/** Copies of each home (each with its own hash) until `max`, nearest home first. */
function fill(homes: readonly LifeHome[], per: number, max: number): LifeHome[] {
  const out: LifeHome[] = [];
  for (const h of homes)
    for (let i = 0; i < per && out.length < max; i++) out.push(i === 0 ? h : { ...h, k: (h.k + i * 0.618) % 1 });
  return out;
}

export interface LifePlan {
  butterflies: LifeHome[];
  dragonflies: LifeHome[];
  fireflies: LifeHome[];
}

/** Which flyers are out around the avatar at (px, pz): by day butterflies + dragonflies, by night fireflies. Never over LIFE_MAX. */
export function lifePlan(homes: LifeHomes, wet: { water: readonly LifeHome[]; banks: readonly LifeHome[] }, px: number, pz: number, night: boolean): LifePlan {
  if (night) {
    const near = pickNear([...homes.reeds, ...wet.banks], px, pz, Math.ceil(LIFE_MAX.fireflies / LIFE_FIREFLIES_PER_HOME));
    return { butterflies: [], dragonflies: [], fireflies: fill(near, LIFE_FIREFLIES_PER_HOME, LIFE_MAX.fireflies) };
  }
  const flowers = pickNear(homes.patches, px, pz, Math.ceil(LIFE_MAX.butterflies / LIFE_PER_PATCH));
  // Reeds first (the pond by the door), then open water.
  const reeds = pickNear(homes.reeds, px, pz, LIFE_MAX.dragonflies);
  const water = pickNear(wet.water, px, pz, LIFE_MAX.dragonflies - reeds.length);
  return { butterflies: fill(flowers, LIFE_PER_PATCH, LIFE_MAX.butterflies), dragonflies: [...reeds, ...water], fireflies: [] };
}

/**
 * Draw calls and triangles a plan costs: wings (2 per butterfly, 4 per dragonfly) and bodies share one instanced mesh each for butterflies AND dragonflies,
 * fireflies one more. Kinds of the other time of day are hidden (no call).
 */
export function lifeCost(p: LifePlan): { calls: number; tris: number } {
  const flyers = p.butterflies.length + p.dragonflies.length;
  const calls = (flyers > 0 ? 2 : 0) + (p.fireflies.length > 0 ? 1 : 0);
  return { calls, tris: (p.butterflies.length * 2 + p.dragonflies.length * 4) * LIFE_TRIS.wing + flyers * LIFE_TRIS.body + p.fireflies.length * LIFE_TRIS.firefly };
}
