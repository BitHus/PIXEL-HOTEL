// LW10 FISH JUMPS, the PURE part (docs/PLAN-LIVELY-WORLDS-4DEC.md LW10, look only): now and then a small fish arcs out of open realm water
// near the avatar with a ring ripple where it leaves and where it lands. Only by day and dusk (never at night), never under reduced
// motion. Read the pond's catch table without touching the player's fishing RNG.
import { BASE_CATCH_TYPES, factsOf, frontOf, getCell, R_AIR, R_WATER, REALM_POND_WATER_TOP, rollWaterCatch,
  stockedIn, waterBodyAt, waterTierOf, type RealmGrid, type RealmState } from '@pixel-hotel/shared';
import { BOX_TRIS, type BoxPart } from './boxBatch.ts';
import { critterHash } from './critterPlan.ts';

/** Jumps happen in open water within this many columns of the avatar, and not nearer than JUMP_MIN_R. */
export const JUMP_NEAR_R = 12;
export const JUMP_MIN_R = 3;
/** The lattice step of the water scan. */
export const JUMP_SCAN_STEP = 2;
/** The wait between two jumps (ms): JUMP_GAP_MIN + hash * (JUMP_GAP_MAX - JUMP_GAP_MIN). */
export const JUMP_GAP_MIN = 6000;
export const JUMP_GAP_MAX = 14000;
/** The fish's arc (ms), how far it travels and how high (blocks). */
export const JUMP_MS = 700;
export const JUMP_DIST = 0.9;
export const JUMP_HEIGHT = 0.6;
/** A ring ripple grows for RING_MS to RING_R; RING_SEGS flat boxes make the ring. */
export const RING_MS = 1000;
export const RING_R = 0.7;
export const RING_SEGS = 8;
/** One jump = the fish (FISH_PARTS) + two rings. */
export const FISH_PARTS: readonly BoxPart[] = [
  { x: 0, y: 0, z: 0, sx: 0.08, sy: 0.1, sz: 0.26, pal: 'silver' },
  { x: 0, y: 0.04, z: 0.02, sx: 0.085, sy: 0.03, sz: 0.16, pal: 'steel' },
  { x: 0, y: 0, z: -0.16, sx: 0.02, sy: 0.12, sz: 0.07, pal: 'steel' },
];
export const JUMP_PARTS_MAX = FISH_PARTS.length + 2 * RING_SEGS;
/** LW10's budget: +1 draw call, its triangles. */
export const JUMP_BUDGET = { calls: 1, tris: JUMP_PARTS_MAX * BOX_TRIS } as const;

/** An open water spot: the column, its surface height (world y). */
export interface WaterSpot {
  x: number;
  z: number;
  y: number;
}

// Only species that bite regardless of weather or hour. No junk or yellow accents.
const jumpPool = BASE_CATCH_TYPES.filter(c => c.kind === 'fish' && !c.icon.colors.some(p => p === 'butter' || p === 'gold'));

export function jumpParts(g: RealmGrid, realm: Pick<RealmState, 'water' | 'pondStock'>, at: WaterSpot, n: number): BoxPart[] | null {
  const body = waterBodyAt(realm, g, { ...at, y: Math.floor(at.y) });
  if (!body) return null;
  const tier = waterTierOf(factsOf(body));
  if (!tier) return null;
  const front = frontOf(body.region, stockedIn(realm, body));
  let salt = 0x6d;
  const { type } = rollWaterCatch(() => critterHash(g.seed, n, salt++), tier, front, {}, jumpPool);
  return FISH_PARTS.map((part, i) => ({ ...part, pal: type.icon.colors[i === 0 ? 0 : 1] ?? type.icon.colors[0]! }));
}

/** The top non-air cell of a column (-1 = none). */
function topY(g: RealmGrid, x: number, z: number): number {
  for (let y = g.h - 1; y >= 0; y--) if (getCell(g, x, y, z) !== R_AIR) return y;
  return -1;
}

/**
 * Open water near (cx, cz): columns whose top is water with water on all four sides at the same height (never the well's one cell, a
 * puddle or a bucket pour), on a JUMP_SCAN_STEP lattice between JUMP_MIN_R and JUMP_NEAR_R. Pure on the grid.
 */
export function openWater(g: RealmGrid, cx: number, cz: number): WaterSpot[] {
  const out: WaterSpot[] = [];
  const S = JUMP_SCAN_STEP;
  const R = JUMP_NEAR_R;
  for (let z = Math.floor((cz - R) / S) * S; z <= cz + R; z += S)
    for (let x = Math.floor((cx - R) / S) * S; x <= cx + R; x += S) {
      const d = (x + 0.5 - cx) ** 2 + (z + 0.5 - cz) ** 2;
      if (d > R * R || d < JUMP_MIN_R * JUMP_MIN_R) continue;
      const y = topY(g, x, z);
      if (y < 0 || getCell(g, x, y, z) !== R_WATER) continue;
      let open = true;
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const)
        if (topY(g, x + dx, z + dz) !== y || getCell(g, x + dx, y, z + dz) !== R_WATER) open = false;
      if (open) out.push({ x, z, y: y + REALM_POND_WATER_TOP });
    }
  return out;
}

/** The n-th jump of a land: when it waits (ms after the last one), which spot, which way the fish goes. Same seed + n = same jump. */
export function jumpPick(seed: number, n: number, spots: number): { gap: number; spot: number; dir: number } {
  const a = critterHash(seed, n, 0x6a);
  return {
    gap: JUMP_GAP_MIN + a * (JUMP_GAP_MAX - JUMP_GAP_MIN),
    spot: spots > 0 ? Math.floor(critterHash(n, seed, 0x6b) * spots) % spots : -1,
    dir: critterHash(seed ^ 0x55, n, 0x6c) * Math.PI * 2,
  };
}

/** True when fish may jump now: day or dusk (not night), motion allowed, not Low quality, the feature on. */
export function jumpsAllowed(on: boolean, night: boolean, still: boolean, low: boolean): boolean {
  return on && !night && !still && !low;
}

/** A ring ripple at `ms` after it started: its radius and how thick / high its segments are (0 = gone). */
export function ringPose(ms: number): { r: number; k: number } | null {
  if (ms < 0 || ms >= RING_MS) return null;
  const p = ms / RING_MS;
  return { r: 0.12 + (RING_R - 0.12) * Math.sqrt(p), k: 1 - p };
}

/**
 * The look of a jump `ms` after it started from (x, y, z) heading `dir`: the fish (null = under water: before the leap or after it) and
 * the two rings (where it left, from 0 ms; where it lands, from JUMP_MS). Done = nothing left to draw.
 */
export function jumpPose(
  ms: number,
  at: WaterSpot,
  dir: number,
): { fish: { x: number; y: number; z: number; yaw: number; pitch: number } | null; rings: { x: number; y: number; z: number; r: number; k: number }[]; done: boolean } {
  const dx = Math.sin(dir);
  const dz = Math.cos(dir);
  const sx = at.x + 0.5 - dx * JUMP_DIST * 0.5;
  const sz = at.z + 0.5 - dz * JUMP_DIST * 0.5;
  const rings: { x: number; y: number; z: number; r: number; k: number }[] = [];
  const r0 = ringPose(ms);
  if (r0) rings.push({ x: sx, y: at.y, z: sz, ...r0 });
  const r1 = ringPose(ms - JUMP_MS);
  if (r1) rings.push({ x: sx + dx * JUMP_DIST, y: at.y, z: sz + dz * JUMP_DIST, ...r1 });
  let fish = null;
  if (ms >= 0 && ms < JUMP_MS) {
    const p = ms / JUMP_MS;
    fish = { x: sx + dx * JUMP_DIST * p, y: at.y - 0.05 + 4 * JUMP_HEIGHT * p * (1 - p), z: sz + dz * JUMP_DIST * p, yaw: dir, pitch: (p - 0.5) * 2.2 };
  }
  return { fish, rings, done: ms >= JUMP_MS + RING_MS };
}
