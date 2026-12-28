// WG4 WATER (docs/PLAN-WORLD-GAMEPLAY.md 3.2): natural water (the W6 pond, gen 2 lake, river,
// sea) is part of the seeded base and never saved; PLACED water is the realm-only kind R_WATER in the grid, saved as keys in
// RealmState.water (codec.ts stores air there and lays the keys back on decode). Gen 2 runoff is derived from these sources (waterFlow.ts, BIG-LAND-1b).
//
// THE BASIN RULE: a cell may receive a bucket only when its BASIN is closed: the flood of non-solid cells (air or water)
// at its level, side to side, stays inside the land, never touches lava, holds at most REALM_WATER_FLOOD_CAP cells, and every cell of it
// has a solid or water cell under it. (The plan's "four sides solid or water" generalised: a 2-cell hole is a closed basin of 2, so it can
// be filled one bucket at a time.)
//   - pour: only into a closed basin ('leaks'), at most REALM_WATER_DEPTH_MAX deep ('too_deep'), under the land's cap ('water_cap').
//   - punch: gen 2 permits a breached bank. Elsewhere the player must scoop the water first.
//   - scoop (bucket fill from placed water): the top cell of a column only, and never one that a higher water level leans on ('scoop_top').
//   - a block never goes into water (target.ts openCellProblem: taken).
// The BUCKET is forged (forge.json 'bucket', gear slot 'bucket'); it carries REALM_BUCKET_CAP water (RealmState.bucket). Natural water never
// runs out (a fill there changes nothing) EXCEPT a natural PUDDLE (BUCKET 18 DEC, scoopTakes: REALM_PUDDLE_MAX columns, written as air in
// the chunk diff); a placed cell is removed. Runoff is never scooped by itself ('running_water'): its source is, and the stream goes. Water is never bought, never sold, pays nothing (REALM_WATER_GEMS 0).
import { REALM_START_SIZE } from '../config/realm.ts';
import {
  REALM_BUCKET_CAP,
  REALM_FISH_MIN_SURFACE,
  REALM_PUDDLE_MAX,
  REALM_WATER_BANK_UP,
  REALM_WATER_BODY_MAX,
  REALM_WATER_CAP_BASE,
  REALM_WATER_CAP_MAX,
  REALM_WATER_CAP_PER_STRIP,
  REALM_WATER_CAST_FAR,
  REALM_WATER_CAST_REACH,
  REALM_WATER_DEPTH_MAX,
  REALM_WATER_FLOOD_CAP,
  REALM_WATER_STRIP,
} from '../config/realmWater.ts';
import type { GameState } from '../gameState.ts';
import { ownedPiece } from '../gear.ts';
import { worldOf } from './gen4/world.ts';
import { getCell, inside, islandGen, isSolid, R_AIR, R_LAVA, R_WATER, setCell, type RealmCell, type RealmGrid } from './grid.ts';
import { realmReachBonus, writeRealmCell, type RealmProblem } from './place.ts';
import { protectedPlot, tavernPlot } from './plots.ts';
import { inRealmReach } from './reach.ts';
import { realmKey, type RealmState } from './state.ts';
import { feetCell, openCellProblem } from './target.ts';
import { realmRegrowMs, realmTreeTrunkAt } from './trees.ts';
import { bodyCells, standable, type RealmBody } from './walk.ts';
import { realmWaterFlow } from './waterFlow.ts';

const SIDES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

const isWaterIdx = (idx: number): boolean => idx === R_WATER;
const colKey = (x: number, z: number): string => `${x},${z}`;

/** The placed water keys of a realm as a set. */
export function placedWater(realm: Pick<RealmState, 'water'>): Set<string> {
  return new Set(realm.water ?? []);
}

/** True when the cell holds PLACED water (saved), false for natural water and everything else. */
export function isPlacedWater(realm: Pick<RealmState, 'water'>, c: RealmCell): boolean {
  return (realm.water ?? []).includes(realmKey(c));
}

/** Placed water SURFACE columns allowed on a land of `size` columns: base + per strip, at most the max. */
export function realmWaterCap(size: number): number {
  const strips = Math.max(0, Math.floor((size - REALM_START_SIZE) / REALM_WATER_STRIP));
  return Math.min(REALM_WATER_CAP_MAX, REALM_WATER_CAP_BASE + REALM_WATER_CAP_PER_STRIP * strips);
}

/** The columns ("x,z") holding placed water. */
export function placedWaterColumns(realm: Pick<RealmState, 'water'>): Set<string> {
  const out = new Set<string>();
  for (const k of realm.water ?? []) {
    const p = k.split(',');
    out.add(`${p[0]},${p[2]}`);
  }
  return out;
}

/** A basin: the non-solid cells at one level reached side to side from a start; `ok` = closed (see the header). */
export interface Basin {
  ok: boolean;
  /** Keys "x,y,z" of the cells visited (all of them when ok; when open, those seen before it stopped). */
  cells: Set<string>;
  /** True when a visited cell is water. */
  water: boolean;
}

/** The basin of a non-solid cell (a solid start: an empty, closed basin). */
export function basinOf(g: RealmGrid, start: RealmCell): Basin {
  const cells = new Set<string>();
  if (isSolid(g, start.x, start.y, start.z)) return { ok: true, cells, water: false };
  const y = start.y;
  const queue: [number, number][] = [[start.x, start.z]];
  cells.add(realmKey(start));
  let ok = true;
  let water = false;
  for (let i = 0; i < queue.length; i++) {
    const [x, z] = queue[i]!;
    const idx = getCell(g, x, y, z);
    if (!inside(g, x, y, z) || idx === R_LAVA || y <= 0) {
      ok = false;
      break;
    }
    if (isWaterIdx(idx)) water = true;
    const below = getCell(g, x, y - 1, z);
    if (!isSolid(g, x, y - 1, z) && !isWaterIdx(below)) {
      ok = false;
      break;
    }
    for (const [dx, dz] of SIDES) {
      const nx = x + dx;
      const nz = z + dz;
      if (isSolid(g, nx, y, nz)) continue;
      const k = `${nx},${y},${nz}`;
      if (cells.has(k)) continue;
      if (cells.size >= REALM_WATER_FLOOD_CAP) {
        ok = false;
        break;
      }
      cells.add(k);
      queue.push([nx, nz]);
    }
    if (!ok) break;
  }
  return { ok, cells, water };
}

/** The basins a change at `c` can touch: its level (the cell and its four sides) and the level above (the cell over it). */
function touchedBasins(g: RealmGrid, c: RealmCell): Basin[] {
  const starts: RealmCell[] = [c, ...SIDES.map(([dx, dz]) => ({ x: c.x + dx, y: c.y, z: c.z + dz })), { x: c.x, y: c.y + 1, z: c.z }];
  const out: Basin[] = [];
  const seen = new Set<string>();
  for (const s of starts) {
    const k = realmKey(s);
    if (seen.has(k) || isSolid(g, s.x, s.y, s.z) || !inside(g, s.x, s.y, s.z)) continue;
    const b = basinOf(g, s);
    for (const x of b.cells) seen.add(x);
    out.push(b);
  }
  return out;
}

/** One water cell of every CLOSED basin that holds water (its representative). */
function heldWater(g: RealmGrid, basins: readonly Basin[]): RealmCell[] {
  const out: RealmCell[] = [];
  for (const b of basins) {
    if (!b.ok || !b.water) continue;
    for (const k of b.cells) {
      const [x, y, z] = k.split(',').map(Number) as [number, number, number];
      if (isWaterIdx(getCell(g, x, y, z))) {
        out.push({ x, y, z });
        break;
      }
    }
  }
  return out;
}

/**
 * Would setting cell `c` to palette index `idx` let water out? True when a basin that held water CLOSED before is OPEN after (water that
 * was already open, like a river running off the land, does not count). The grid is put back as it was.
 */
export function changeLeaks(g: RealmGrid, c: RealmCell, idx: number): boolean {
  const old = getCell(g, c.x, c.y, c.z);
  if (old === idx) return false;
  const reps = heldWater(g, touchedBasins(g, c));
  if (reps.length === 0) return false;
  setCell(g, c.x, c.y, c.z, idx);
  try {
    return reps.some((r) => !basinOf(g, r).ok);
  } finally {
    setCell(g, c.x, c.y, c.z, old);
  }
}

/** The PUNCH guard: true when breaking the block at `c` would let water out ("Scoop the water first"). */
export function holdsWater(g: RealmGrid, c: RealmCell): boolean {
  if (islandGen(g.gen) || !isSolid(g, c.x, c.y, c.z)) return false;
  return changeLeaks(g, c, R_AIR);
}

/** The top water cell of the column at `c`: from a water cell up; from a block or air, the water right above it. Null when none. */
export function waterTopAt(g: RealmGrid, c: RealmCell): RealmCell | null {
  let y = c.y;
  if (!isWaterIdx(getCell(g, c.x, y, c.z))) {
    if (!isWaterIdx(getCell(g, c.x, y + 1, c.z))) return null;
    y += 1;
  }
  while (y + 1 < g.h && isWaterIdx(getCell(g, c.x, y + 1, c.z))) y++;
  return { x: c.x, y, z: c.z };
}

/** The water cells right under `c` in its column (0 = none). */
function waterBelow(g: RealmGrid, c: RealmCell): number {
  let n = 0;
  for (let y = c.y - 1; y >= 0 && isWaterIdx(getCell(g, c.x, y, c.z)); y--) n++;
  return n;
}

export type RegionName = 'meadow' | 'birchwood' | 'pine' | 'marsh' | 'heath' | 'orchard';

/** The region of a column (gen 2: the world's region map; gen 1: the meadow). */
export function regionAt(g: Pick<RealmGrid, 'gen' | 'seed'>, x: number, z: number): RegionName {
  if (!islandGen(g.gen)) return 'meadow';
  const w = worldOf(g.gen, g.seed);
  if (x < 0 || z < 0 || x >= w.w || z >= w.d) return 'meadow';
  return w.regions[w.region[z * w.w + x]!]?.theme ?? 'meadow';
}

/** A WATER BODY: water cells joined side to side and up-down (flood capped at REALM_WATER_FLOOD_CAP). */
export interface WaterBody {
  /** The top water cell of every column (the surface: one per column). */
  surface: RealmCell[];
  /** All its cells (keys "x,y,z"). */
  cells: Set<string>;
  /** The deepest column (water cells in it). */
  depth: number;
  /** True when any of it is natural (seeded) water. */
  natural: boolean;
  region: RegionName;
  /** True when the flood stopped at the cap (a big natural lake or the sea). */
  capped: boolean;
}

/** The body the water cell `c` belongs to (null when `c` is no water). */
export function waterBodyAt(realm: Pick<RealmState, 'water'>, g: RealmGrid, c: RealmCell): WaterBody | null {
  if (!isWaterIdx(getCell(g, c.x, c.y, c.z))) return null;
  const placed = placedWater(realm);
  const cells = new Set<string>([realmKey(c)]);
  const queue: RealmCell[] = [c];
  let natural = false;
  let capped = false;
  const tops = new Map<string, RealmCell>();
  const counts = new Map<string, number>();
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i]!;
    if (!placed.has(realmKey(p))) natural = true;
    const ck = colKey(p.x, p.z);
    counts.set(ck, (counts.get(ck) ?? 0) + 1);
    const t = tops.get(ck);
    if (!t || p.y > t.y) tops.set(ck, p);
    for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]] as const) {
      const n = { x: p.x + dx, y: p.y + dy, z: p.z + dz };
      const k = realmKey(n);
      if (cells.has(k) || !isWaterIdx(getCell(g, n.x, n.y, n.z))) continue;
      if (cells.size >= REALM_WATER_FLOOD_CAP) {
        capped = true;
        continue;
      }
      cells.add(k);
      queue.push(n);
    }
  }
  return { surface: [...tops.values()], cells, depth: Math.max(...counts.values()), natural, region: regionAt(g, c.x, c.z), capped };
}

/** The bucket: owned (forged), and the water in it now. */
export function bucketOf(state: Pick<GameState, 'player' | 'realm'>): { owned: boolean; water: number } {
  return { owned: ownedPiece(state.player.gear, 'bucket') !== null, water: Math.max(0, Math.min(REALM_BUCKET_CAP, state.realm.bucket ?? 0)) };
}

/**
 * Why the bucket cannot be poured into `cell` now (null = it can): the bucket (no_bucket, bucket_empty), the cell (too_high, protected,
 * outside, taken (a block, lava, water: pour on top of water instead), avatar, tree), the basin (leaks), depth (too_deep), the caps
 * (water_cap, body_cap) and reach. `body` null = no reach and no body check.
 */
export function pourProblem(state: Pick<GameState, 'player' | 'realm'>, g: RealmGrid, at0: RealmCell, body: RealmBody | null, at: number): RealmProblem | null {
  const cell = pourLanding(g, at0);
  const bucket = bucketOf(state);
  if (!bucket.owned) return 'no_bucket';
  if (bucket.water < 1) return 'bucket_empty';
  if (cell.y >= g.h) return 'too_high';
  if (cell.y <= 0) return 'outside';
  if (protectedPlot(g, cell.x, cell.z)) return 'protected';
  const open = openCellProblem(g, cell, body ? bodyCells(body) : []);
  if (open) return open;
  if (getCell(g, cell.x, cell.y, cell.z) !== R_AIR) return 'taken';
  if (state.realm.plants[realmKey({ x: cell.x, y: cell.y - 1, z: cell.z })]) return 'taken';
  if (realmTreeTrunkAt(state.realm, g, cell, at, realmRegrowMs(state))) return 'tree';
  // BIG-LAND-1b: on gen 2 a pour on open ground is a finite spring (waterFlow.ts); gen 1 keeps the basin rule.
  if (!islandGen(g.gen) && !basinOf(g, cell).ok) return 'leaks';
  if (getCell(g, cell.x, cell.y - 1, cell.z) === R_LAVA) return 'leaks';
  if (waterBelow(g, cell) + 1 > REALM_WATER_DEPTH_MAX) return 'too_deep';
  const cols = placedWaterColumns(state.realm);
  if (!cols.has(colKey(cell.x, cell.z)) && cols.size >= realmWaterCap(g.size)) return 'water_cap';
  setCell(g, cell.x, cell.y, cell.z, R_WATER);
  const after = waterBodyAt({ water: [...(state.realm.water ?? []), realmKey(cell)] }, g, cell);
  setCell(g, cell.x, cell.y, cell.z, R_AIR);
  if (after && !after.natural && after.surface.length > REALM_WATER_BODY_MAX) return 'body_cap';
  if (body && !inRealmReach(feetCell(body), cell, realmReachBonus(state.player))) return 'reach';
  return null;
}

export type WaterResult = { ok: true; state: GameState; cell: RealmCell; natural: boolean } | { ok: false; problem: RealmProblem };

/**
 * BIG-LAND-1b: where a pour at `cell` comes to rest: on gen 2 water poured over open air falls down the column to the first floor (a
 * block, water or lava under it); gen 1 keeps the cell.
 */
export function pourLanding(g: RealmGrid, cell: RealmCell): RealmCell {
  if (!islandGen(g.gen) || getCell(g, cell.x, cell.y, cell.z) !== R_AIR) return cell;
  let y = cell.y;
  while (y > 1 && getCell(g, cell.x, y - 1, cell.z) === R_AIR) y--;
  return { x: cell.x, y, z: cell.z };
}

/** Pours the bucket into `cell` (the grid is the API's cache: the cell turns to water in it); `at` is kept (pouredAt: the stream dries). */
export function pourBucket(state: GameState, g: RealmGrid, at0: RealmCell, body: RealmBody | null, at: number): WaterResult {
  const problem = pourProblem(state, g, at0, body, at);
  if (problem) return { ok: false, problem };
  const cell = pourLanding(g, at0);
  setCell(g, cell.x, cell.y, cell.z, R_WATER);
  const key = realmKey(cell);
  const water = [...(state.realm.water ?? []), key];
  const realm: RealmState = {
    ...state.realm,
    water,
    bucket: bucketOf(state).water - 1,
    ...(islandGen(g.gen) ? { pouredAt: { ...pruneTimes({ water, pouredAt: state.realm.pouredAt }), [key]: at } } : {}),
  };
  return { ok: true, state: { ...state, realm }, cell, natural: false };
}

/**
 * BUCKET 18 DEC: true when `c` is RUNOFF (gen 2 realmWaterFlow: mesh only, never a grid cell), at `c` or right above it (a tap on the
 * stream's bed). Runoff is never scooped by itself: scoop its source and the stream drains with it.
 */
export function runoffAt(g: RealmGrid, realm: Pick<RealmState, 'water' | 'plants' | 'pouredAt'>, c: RealmCell, now?: number): boolean {
  if (!islandGen(g.gen)) return false;
  return realmWaterFlow(g, realm, now).some((f) => f.x === c.x && f.z === c.z && (f.y === c.y || f.y === c.y + 1));
}

/** The pour times of cells that are still placed water (a scooped key drops out, so the map never grows). */
function pruneTimes(realm: Pick<RealmState, 'water' | 'pouredAt'>): Record<string, number> {
  const placed = new Set(realm.water ?? []);
  const out: Record<string, number> = {};
  for (const [k, t] of Object.entries(realm.pouredAt ?? {})) if (placed.has(k)) out[k] = t;
  return out;
}

/** True when column (x, z) is natural water that must never run out: the W6 pond plot, a protected plot, the gen 2 homestead well. */
function lastingSpot(g: RealmGrid, x: number, z: number): boolean {
  if (protectedPlot(g, x, z)) return true;
  const p = tavernPlot(g).pond;
  if (p.w > 0 && x >= p.x0 && x < p.x0 + p.w && z >= p.z0 && z < p.z0 + p.d) return true;
  if (!islandGen(g.gen)) return false;
  return worldOf(g.gen, g.seed).sites.some((s) => s.kind === 'well' && x >= s.plot.x0 && x < s.plot.x0 + s.plot.w && z >= s.plot.z0 && z < s.plot.z0 + s.plot.d);
}

/**
 * What a scoop at the water cell `top` takes (BUCKET 18 DEC): 'placed' = a poured cell (saved key), 'puddle' = natural water of a small
 * body (REALM_PUDDLE_MAX surface columns or fewer, not capped, no lasting spot): the cell really goes; null = natural water that
 * never runs out (the bucket fills, the water stays).
 */
export function scoopTakes(realm: Pick<RealmState, 'water'>, g: RealmGrid, top: RealmCell): 'placed' | 'puddle' | null {
  if (isPlacedWater(realm, top)) return 'placed';
  const body = waterBodyAt(realm, g, top);
  if (!body || body.capped || body.surface.length > REALM_PUDDLE_MAX) return null;
  for (const k of body.cells) {
    const [x, , z] = k.split(',').map(Number) as [number, number, number];
    if (lastingSpot(g, x, z)) return null;
  }
  return 'puddle';
}

/** Why the bucket cannot be filled at `cell` now (null = it can); the cell it fills from is waterTopAt(g, cell). */
export function fillProblem(state: Pick<GameState, 'player' | 'realm'>, g: RealmGrid, cell: RealmCell, body: RealmBody | null, at?: number): RealmProblem | null {
  const bucket = bucketOf(state);
  if (!bucket.owned) return 'no_bucket';
  if (bucket.water >= REALM_BUCKET_CAP) return 'bucket_full';
  const top = waterTopAt(g, cell);
  if (!top) return runoffAt(g, state.realm, cell, at) ? 'running_water' : 'no_water';
  if (scoopTakes(state.realm, g, top) && changeLeaks(g, top, R_AIR)) return 'scoop_top';
  if (body && !inRealmReach(feetCell(body), top, realmReachBonus(state.player))) return 'reach';
  return null;
}

/**
 * Fills the bucket from the water at `cell`. A placed cell is scooped out (air, its key leaves RealmState.water); a natural PUDDLE cell
 * goes too (air written into the chunk diff, BUCKET 18 DEC); other natural water stays (it never runs out). `natural` = the water stayed.
 * Gen 2 runoff is derived from the grid's water, so a scooped source takes its whole stream with it.
 */
export function fillBucket(state: GameState, g: RealmGrid, cell: RealmCell, body: RealmBody | null, at?: number): WaterResult & { puddle?: true } {
  const problem = fillProblem(state, g, cell, body, at);
  if (problem) return { ok: false, problem };
  const top = waterTopAt(g, cell)!;
  const key = realmKey(top);
  const takes = scoopTakes(state.realm, g, top);
  let realm: RealmState = { ...state.realm, bucket: bucketOf(state).water + 1 };
  if (takes === 'placed') {
    setCell(g, top.x, top.y, top.z, R_AIR);
    realm.water = (state.realm.water ?? []).filter((k) => k !== key);
    if (realm.pouredAt) realm.pouredAt = pruneTimes(realm);
  } else if (takes === 'puddle') {
    realm = writeRealmCell(realm, g, top, 'air'); // a puddle is under REALM_FISH_MIN_SURFACE: never stocked, nothing else to clear
  }
  return { ok: true, state: { ...state, realm }, cell: top, natural: takes === null, ...(takes === 'puddle' ? { puddle: true as const } : {}) };
}

/** Are all placed sources still enclosed? An open source is valid on gen 2 after digging. */
export function waterLeakFree(realm: Pick<RealmState, 'water'>, g: RealmGrid): boolean {
  for (const k of realm.water ?? []) {
    const [x, y, z] = k.split(',').map(Number) as [number, number, number];
    if (!isWaterIdx(getCell(g, x, y, z))) continue;
    if (!basinOf(g, { x, y, z }).ok) return false;
  }
  return true;
}

// ---------- WG5: where a cast stands (the W6 pondCastSpots rule, for any water body) ----------

/** True when a body counts as fishable water (REALM_FISH_MIN_SURFACE surface columns or more). */
export const fishable = (b: Pick<WaterBody, 'surface'>): boolean => b.surface.length >= REALM_FISH_MIN_SURFACE;

/** The CAST CELLS of a body: free stand cells edge-next to a surface column, never in the water, at most REALM_WATER_BANK_UP above it. */
export function waterCastSpots(g: RealmGrid, body: Pick<WaterBody, 'surface'>): RealmCell[] {
  const out: RealmCell[] = [];
  const seen = new Set<string>();
  const cols = new Set(body.surface.map((s) => colKey(s.x, s.z)));
  for (const w of body.surface)
    for (const [dx, dz] of SIDES) {
      const x = w.x + dx;
      const z = w.z + dz;
      if (cols.has(colKey(x, z))) continue;
      for (let y = w.y; y <= w.y + 1 + REALM_WATER_BANK_UP; y++) {
        const k = `${x},${y},${z}`;
        if (seen.has(k)) continue;
        if (standable(g, x, y, z)) {
          seen.add(k);
          out.push({ x, y, z });
        }
      }
    }
  return out;
}

/** The API's check before a cast: the feet are on a bank of `body` (level), within REALM_WATER_CAST_REACH of a surface column. */
export function waterCastOk(g: RealmGrid, body: Pick<WaterBody, 'surface'>, b: RealmBody): boolean {
  if (getCell(g, Math.floor(b.x), b.y, Math.floor(b.z)) !== R_AIR) return false;
  for (const c of body.surface) {
    if (b.y < c.y || b.y - (c.y + 1) > REALM_WATER_BANK_UP) continue;
    const dx = Math.max(c.x - b.x, 0, b.x - (c.x + 1));
    const dz = Math.max(c.z - b.z, 0, b.z - (c.z + 1));
    if (Math.hypot(dx, dz) <= REALM_WATER_CAST_REACH) return true;
  }
  return false;
}

/** The top water of a column a line can reach from feet at height `y`: on the level of the feet down to REALM_WATER_BANK_UP under the bank,
 *  with nothing solid over it. Null = none. */
export function bankWaterY(g: RealmGrid, x: number, z: number, y: number): number | null {
  for (let wy = y; wy >= Math.max(1, y - 1 - REALM_WATER_BANK_UP); wy--) {
    if (isWaterIdx(getCell(g, x, wy, z))) return wy;
    if (isSolid(g, x, wy, z)) return null;
  }
  return null;
}

/** Blocks between two columns (how far a line flies). */
export const castBlocks = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z);

/** 25 Dec WHERE YOU TAP: where a line from the stand cell `from` lands for a tap on `tap`: on it, or out of reach the surface column of the same
 *  water within REALM_WATER_CAST_FAR that lies nearest to it. */
export function castLanding(body: Pick<WaterBody, 'surface'>, from: { x: number; z: number }, tap: RealmCell): RealmCell {
  if (castBlocks(from, tap) <= REALM_WATER_CAST_FAR) return tap;
  let best = tap;
  let bestD = Number.POSITIVE_INFINITY;
  for (const c of body.surface) {
    const d = castBlocks(c, tap);
    if (d < bestD && castBlocks(from, c) <= REALM_WATER_CAST_FAR) {
      bestD = d;
      best = c;
    }
  }
  return { x: best.x, y: best.y, z: best.z };
}

/** The water body the avatar can cast into from where it stands (the nearest surface column in cast reach), or null. */
export function castBodyNear(realm: Pick<RealmState, 'water'>, g: RealmGrid, b: RealmBody): WaterBody | null {
  const fx = Math.floor(b.x);
  const fz = Math.floor(b.z);
  let best: RealmCell | null = null;
  let bestD = Number.POSITIVE_INFINITY;
  const r = Math.ceil(REALM_WATER_CAST_REACH) + 1;
  for (let dz = -r; dz <= r; dz++)
    for (let dx = -r; dx <= r; dx++)
      for (let y = b.y; y >= b.y - 1 - REALM_WATER_BANK_UP && y >= 1; y--) {
        const x = fx + dx;
        const z = fz + dz;
        if (!isWaterIdx(getCell(g, x, y, z)) || isWaterIdx(getCell(g, x, y + 1, z))) continue;
        const d = Math.hypot(Math.max(x - b.x, 0, b.x - (x + 1)), Math.max(z - b.z, 0, b.z - (z + 1)));
        if (d <= REALM_WATER_CAST_REACH && d < bestD) {
          bestD = d;
          best = { x, y, z };
        }
      }
  if (!best) return null;
  const body = waterBodyAt(realm, g, best);
  return body && waterCastOk(g, body, b) ? body : null;
}
