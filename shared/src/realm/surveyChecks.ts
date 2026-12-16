// DC2 SURVEYOR'S TASKS: the six pure CHECKERS. Each reads the decoded realm grid (and the plants) and answers "does this stand on the
// player's own land now?" with a small progress number for the card. Rules every checker keeps:
// - Only PLACED blocks count (kinds.ts: a placed block is "<id>" / "<id>@<facing>"; the seeded terrain is "t:..." / "grass"), so natural
//   terrain alone never satisfies a job. A plant is always the player's (a new realm has none).
// - Only the playable window counts, excluding any protected plots on older lands.
// - Anywhere on that land, at any height, in any direction along x or z.
// No rng, no time: only the grid and the plants go in.
import { getBlockType } from '../blockTypes.ts';
import { SURVEY_BRIDGE_LEN, SURVEY_FLOOR_SIDE, SURVEY_HEADROOM, SURVEY_PLANT_ROW, SURVEY_STAIR_STEPS, SURVEY_WALL_HIGH, SURVEY_WALL_LEN } from '../config/surveyor.ts';
import { getCell, KIND_SOLID, kindOf, R_AIR, type RealmCell, type RealmGrid } from './grid.ts';
import { isRoofKind, isStairKind, isTerrainKind, realmBlockId } from './kinds.ts';
import { protectedPlot } from './plots.ts';
import { parseRealmKey, type RealmState } from './state.ts';

export const SURVEY_TASK_IDS = ['floor', 'wall', 'stair', 'plants', 'bridge', 'lantern'] as const;
export type SurveyTaskId = (typeof SURVEY_TASK_IDS)[number];

export interface SurveyCheck {
  done: boolean;
  /** How far the best try is (0..target), for the card's "2 / 3". Never equals target unless done. */
  progress: number;
  target: number;
}

/** What one pass over the own land found: the placed blocks, and fast reads for the checkers. */
export interface SurveyScan {
  g: RealmGrid;
  /** Every placed block on the own land, as [x, y, z] triples in scan order (y, z, x). */
  placed: number[];
  /** Placed FULL block (no stair) at this cell on the own land. */
  full(x: number, y: number, z: number): boolean;
  /** Placed block of any shape at this cell on the own land. */
  any(x: number, y: number, z: number): boolean;
  /** A lantern block (blocks.json use 'lantern') placed at this cell on the own land. */
  lantern(x: number, y: number, z: number): boolean;
  /** True when the column is the player's to build on. */
  own(x: number, z: number): boolean;
}

const F_PLACED = 1;
const F_NONFLAT = 2;
const F_LANTERN = 4;

/** Per palette index: placed / stair / lantern flags (terrain, air, bedrock, lava and unknown kinds = 0). */
function paletteFlags(g: RealmGrid): Uint8Array {
  const out = new Uint8Array(256);
  g.palette.forEach((kind, i) => {
    if ((g.flags[i]! & KIND_SOLID) === 0 || isTerrainKind(kind)) return;
    const id = realmBlockId(kind);
    if (!id) return;
    out[i] = F_PLACED | (isStairKind(kind) || isRoofKind(kind) ? F_NONFLAT : 0) | (getBlockType(id).use === 'lantern' ? F_LANTERN : 0);
  });
  return out;
}

/** One pass over the playable land. Pure; the grid is only read. */
export function surveyScan(g: RealmGrid): SurveyScan {
  const flags = paletteFlags(g);
  const r = { x0: g.x0, z0: g.z0, x1: g.x0 + g.size, z1: g.z0 + g.size };
  const w = Math.max(0, r.x1 - r.x0);
  const d = Math.max(0, r.z1 - r.z0);
  const mask = new Uint8Array(w * d);
  for (let z = r.z0; z < r.z1; z++) for (let x = r.x0; x < r.x1; x++) mask[(z - r.z0) * w + (x - r.x0)] = protectedPlot(g, x, z) === null ? 1 : 0;
  const own = (x: number, z: number): boolean => x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1 && mask[(z - r.z0) * w + (x - r.x0)] === 1;
  const flagAt = (x: number, y: number, z: number): number => (y >= 1 && y < g.h && own(x, z) ? flags[g.cells[(y * g.d + z) * g.w + x]!]! : 0);
  const placed: number[] = [];
  // Only palette entries past the terrain can be placed kinds: a land nobody built on is skipped at once.
  if (flags.some((f) => f !== 0))
    for (let y = 1; y < g.h; y++)
      for (let z = r.z0; z < r.z1; z++) {
        const row = (y * g.d + z) * g.w;
        for (let x = r.x0; x < r.x1; x++) if (flags[g.cells[row + x]!]! !== 0 && mask[(z - r.z0) * w + (x - r.x0)] === 1) placed.push(x, y, z);
      }
  return {
    g,
    placed,
    own,
    any: (x, y, z) => (flagAt(x, y, z) & F_PLACED) !== 0,
    full: (x, y, z) => {
      const f = flagAt(x, y, z);
      return (f & F_PLACED) !== 0 && (f & F_NONFLAT) === 0;
    },
    lantern: (x, y, z) => (flagAt(x, y, z) & F_LANTERN) !== 0,
  };
}

const air = (g: RealmGrid, x: number, y: number, z: number): boolean => y < g.h && getCell(g, x, y, z) === R_AIR;
const solid = (g: RealmGrid, x: number, y: number, z: number): boolean => (g.flags[getCell(g, x, y, z)]! & KIND_SOLID) !== 0;
/** A TILE: a placed full block with open air on top (something to stand on). */
const tile = (s: Pick<SurveyScan, 'g' | 'full'>, x: number, y: number, z: number): boolean => s.full(x, y, z) && air(s.g, x, y + 1, z);
const result = (best: number, target: number, done: boolean): SurveyCheck => ({ done, progress: done ? target : Math.min(best, target - 1), target });

/** The two line directions on the ground. */
const LINES = [
  [1, 0],
  [0, 1],
] as const;
/** The four ways a stair can rise. */
const RISES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/** JOB 1: a level square of SURVEY_FLOOR_SIDE x SURVEY_FLOOR_SIDE placed full blocks, each with open air on top. */
export function checkFloor(s: SurveyScan): SurveyCheck {
  const N = SURVEY_FLOOR_SIDE;
  let best = 0;
  for (let i = 0; i < s.placed.length; i += 3) {
    const x = s.placed[i]!;
    const y = s.placed[i + 1]!;
    const z = s.placed[i + 2]!;
    if (!tile(s, x, y, z)) continue;
    // Every square that holds this tile (its low corner is up to N - 1 columns back).
    for (let oz = 0; oz < N; oz++)
      for (let ox = 0; ox < N; ox++) {
        let n = 0;
        for (let dz = 0; dz < N; dz++) for (let dx = 0; dx < N; dx++) if (tile(s, x - ox + dx, y, z - oz + dz)) n++;
        if (n > best) best = n;
        if (best === N * N) return result(best, N * N, true);
      }
  }
  return result(best, N * N, false);
}

/** JOB 2: SURVEY_WALL_LEN columns in a line, each SURVEY_WALL_HIGH placed full blocks high, with ONE face wholly in the open air. */
export function checkWall(s: SurveyScan): SurveyCheck {
  const L = SURVEY_WALL_LEN;
  const H = SURVEY_WALL_HIGH;
  let best = 0;
  for (let i = 0; i < s.placed.length; i += 3) {
    const px = s.placed[i]!;
    const py = s.placed[i + 1]!;
    const pz = s.placed[i + 2]!;
    for (const [dx, dz] of LINES)
      for (let k0 = 0; k0 < L; k0++)
        for (let h0 = 0; h0 < H; h0++) {
          // The wall whose block (k0, h0) is this one: low end at (x, y, z).
          const x = px - dx * k0;
          const y = py - h0;
          const z = pz - dz * k0;
          let n = 0;
          for (let k = 0; k < L; k++) for (let h = 0; h < H; h++) if (s.full(x + dx * k, y + h, z + dz * k)) n++;
          if (n < L * H) {
            if (n > best) best = n;
            continue;
          }
          // The face: every cell beside the wall on one side is air (the side is across the line: (dz, dx)).
          const open = (side: number): boolean => {
            for (let k = 0; k < L; k++) for (let h = 0; h < H; h++) if (!air(s.g, x + dx * k + dz * side, y + h, z + dz * k + dx * side)) return false;
            return true;
          };
          if (open(1) || open(-1)) return result(n, L * H, true);
          best = Math.max(best, L * H - 1); // all six stand but no face is open: one short
        }
  }
  return result(best, L * H, false);
}

/** JOB 3: SURVEY_STAIR_STEPS placed blocks (full or stairs) in a line, each ONE block higher than the one before, with head room over each. */
export function checkStair(s: SurveyScan): SurveyCheck {
  const N = SURVEY_STAIR_STEPS;
  const step = (x: number, y: number, z: number): boolean => {
    if (!s.any(x, y, z) || isRoofKind(kindOf(s.g, x, y, z))) return false;
    for (let h = 1; h <= SURVEY_HEADROOM; h++) if (!air(s.g, x, y + h, z)) return false;
    return true;
  };
  let best = 0;
  for (let i = 0; i < s.placed.length; i += 3) {
    const x = s.placed[i]!;
    const y = s.placed[i + 1]!;
    const z = s.placed[i + 2]!;
    if (!step(x, y, z)) continue;
    for (const [dx, dz] of RISES) {
      let n = 1;
      while (n < N && step(x + dx * n, y + n, z + dz * n)) n++;
      if (n > best) best = n;
      if (best >= N) return result(N, N, true);
    }
  }
  return result(best, N, false);
}

/** JOB 4: SURVEY_PLANT_ROW plants side by side in a straight line on one level, on the own land. */
export function checkPlants(s: SurveyScan, plants: RealmState['plants']): SurveyCheck {
  const N = SURVEY_PLANT_ROW;
  const has = (x: number, y: number, z: number): boolean => s.own(x, z) && plants[`${x},${y},${z}`] !== undefined;
  let best = 0;
  for (const key of Object.keys(plants)) {
    const c = parseRealmKey(key);
    if (!c || !s.own(c.x, c.z)) continue;
    for (const [dx, dz] of LINES) {
      let n = 1;
      while (n < N && has(c.x + dx * n, c.y, c.z + dz * n)) n++;
      if (n > best) best = n;
      if (best >= N) return result(N, N, true);
    }
  }
  return result(best, N, false);
}

function bridgeSpan(s: Pick<SurveyScan, 'g' | 'full'>, x: number, y: number, z: number): boolean {
  return tile(s, x, y, z) && !solid(s.g, x, y - 1, z);
}

function anchored(g: RealmGrid, x: number, y: number, z: number, dx: number, dz: number, n: number): boolean {
  const bank = (bx: number, bz: number): boolean => solid(g, bx, y, bz) || solid(g, bx, y - 1, bz);
  return n >= SURVEY_BRIDGE_LEN && bank(x - dx, z - dz) && bank(x + dx * n, z + dz * n);
}

/** Optional island challenge. Inspect only the two deck lines through the new block, using the current runoff. */
export function streamBridgeAt(g: RealmGrid, { x, y, z }: RealmCell, flows: (x: number, y: number, z: number) => boolean): boolean {
  if (g.gen !== 2 || solid(g, x, y - 1, z) || !air(g, x, y + 1, z)) return false;
  const flags = paletteFlags(g);
  const full = (a: number, b: number, c: number) => (flags[getCell(g, a, b, c)]! & (F_PLACED | F_NONFLAT)) === F_PLACED;
  if (!full(x, y, z)) return false;
  const scan = { g, full };
  for (const [dx, dz] of LINES) {
    let start = 0;
    let end = 1;
    while (bridgeSpan(scan, x + (start - 1) * dx, y, z + (start - 1) * dz)) start--;
    while (bridgeSpan(scan, x + end * dx, y, z + end * dz)) end++;
    if (!anchored(g, x + start * dx, y, z + start * dz, dx, dz, end - start)) continue;
    for (let i = start; i < end; i++) if (flows(x + i * dx, y - 1, z + i * dz)) return true;
  }
  return false;
}

/**
 * JOB 5: a BRIDGE = a straight run of at least SURVEY_BRIDGE_LEN placed full blocks on one level with open air on top and NOTHING solid
 * under them (air, water, lava), whose both ends meet a BANK: something solid beside the end on the bridge's own level, or one level
 * lower (a bridge laid one step above the banks).
 */
export function checkBridge(s: SurveyScan): SurveyCheck {
  const N = SURVEY_BRIDGE_LEN;
  const span = (x: number, y: number, z: number): boolean => bridgeSpan(s, x, y, z);
  let best = 0;
  for (let i = 0; i < s.placed.length; i += 3) {
    const x = s.placed[i]!;
    const y = s.placed[i + 1]!;
    const z = s.placed[i + 2]!;
    if (!span(x, y, z)) continue;
    for (const [dx, dz] of LINES) {
      if (span(x - dx, y, z - dz)) continue; // not the low end of its run
      let n = 1;
      while (span(x + dx * n, y, z + dz * n)) n++;
      if (anchored(s.g, x, y, z, dx, dz, n)) return result(N, N, true);
      if (n > best) best = n;
    }
  }
  return result(best, N, false);
}

/** JOB 6: a lantern block set on top of a placed block (a post), with open air above it. */
export function checkLantern(s: SurveyScan): SurveyCheck {
  for (let i = 0; i < s.placed.length; i += 3) {
    const x = s.placed[i]!;
    const y = s.placed[i + 1]!;
    const z = s.placed[i + 2]!;
    if (s.lantern(x, y, z) && s.full(x, y - 1, z) && !s.lantern(x, y - 1, z) && air(s.g, x, y + 1, z)) return result(1, 1, true);
  }
  return result(0, 1, false);
}

/** One job's check (the scan is made when none is given: pass one to check several jobs on the same grid). */
export function surveyCheck(id: SurveyTaskId, realm: Pick<RealmState, 'plants'>, g: RealmGrid, scan: SurveyScan = surveyScan(g)): SurveyCheck {
  switch (id) {
    case 'floor':
      return checkFloor(scan);
    case 'wall':
      return checkWall(scan);
    case 'stair':
      return checkStair(scan);
    case 'plants':
      return checkPlants(scan, realm.plants);
    case 'bridge':
      return checkBridge(scan);
    case 'lantern':
      return checkLantern(scan);
  }
}
