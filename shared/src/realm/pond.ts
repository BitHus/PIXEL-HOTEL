// W6 POND BY THE TAVERN (docs/PLAN-WORLD-BLEND.md W6): a small pond on the pond plot (plots.ts tavernPlot(land).pond). It is COMPUTED,
// never stored and never made by the terrain generator (gen 1 and its golden hash stay): pondBaseChunk = the generator's chunk with the
// pond laid in, and the codec diffs against THAT base, so a saved realm never names the water and an untouched pond decodes as water.
// The water is the realm-only kind R_WATER (grid.ts: a fixed index outside every palette, not solid, never stood in, never filled):
// one cell deep at `level` (the lowest grass top of the plot); every cell above it in the plot is air. The ring of REALM_POND_RIM
// columns round the plot is the RIM: protected like the plot (plots.ts protectedPlot), and its stand cells next to the water are the
// CAST CELLS (pondCastSpots): the avatar always stands on the bank, never in the water (the lakeLayout castSpots rule).
import { REALM_CHUNK, REALM_H, REALM_POND_CAST_REACH } from '../config/realm.ts';
import { getCell, R_AIR, R_WATER, type RealmCell, type RealmGrid, topSolid } from './grid.ts';
import { type RealmPlot, tavernPlot } from './plots.ts';
import { baseCell, groundAt, makeBaseChunk } from './terrain.ts';
import { standable } from './walk.ts';

/** The pond: its plot and the water cell's y (the surface is REALM_POND_WATER_TOP above it). */
export interface RealmPond extends RealmPlot {
  level: number;
}

/** What the pond rule reads (a saved realm, a decoded grid). */
export interface PondLand {
  gen: number;
  seed: number;
  size: number;
}

/** How far up or down from the water's bank a cast cell may stand (a bank on a low hill still fishes). */
const BANK_UP = 2;
const EDGE = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/** The pond of a land: pure, the same for the same seed, size and generator. */
export function pondOf(land: PondLand): RealmPond {
  const p = tavernPlot(land).pond;
  let level = Number.POSITIVE_INFINITY;
  for (let z = p.z0; z < p.z0 + p.d; z++) for (let x = p.x0; x < p.x0 + p.w; x++) level = Math.min(level, groundAt(land.gen, land.seed, x, z));
  // GEN 3: an empty pond plot (the plate has no seeded pond): its level is the ground at its corner, so nothing reads an endless level.
  if (!Number.isFinite(level)) level = groundAt(land.gen, land.seed, p.x0, p.z0);
  return { ...p, level };
}

/** The codec's base chunk: the generator's chunk (makeBaseChunk) with the pond laid in (water at `level`, air above it). */
export function pondBaseChunk(gen: number, seed: number, size: number, cx: number, cz: number): Uint8Array {
  const out = makeBaseChunk(gen, seed, cx, cz);
  const p = pondOf({ gen, seed, size });
  const C = REALM_CHUNK;
  const x0 = Math.max(p.x0, cx * C);
  const x1 = Math.min(p.x0 + p.w, (cx + 1) * C);
  const z0 = Math.max(p.z0, cz * C);
  const z1 = Math.min(p.z0 + p.d, (cz + 1) * C);
  for (let z = z0; z < z1; z++)
    for (let x = x0; x < x1; x++)
      for (let y = Math.max(1, p.level); y < REALM_H; y++) out[(y * C + (z - cz * C)) * C + (x - cx * C)] = y === p.level ? R_WATER : R_AIR;
  return out;
}

/** ONE cell of the codec's base (pondBaseChunk's rule for a single cell): the generator's cell with the pond laid in. A seeded thing
 * that stands in the pond (gen 2 reeds) compares against THIS, not terrain.ts baseCell (which knows no pond: LW1 FINDING 4 DEC). */
export function pondBaseCell(gen: number, seed: number, size: number, x: number, y: number, z: number, pond: RealmPond = pondOf({ gen, seed, size })): number {
  if (y >= Math.max(1, pond.level) && y < REALM_H && x >= pond.x0 && x < pond.x0 + pond.w && z >= pond.z0 && z < pond.z0 + pond.d) return y === pond.level ? R_WATER : R_AIR;
  return baseCell(gen, seed, x, y, z);
}

/** The pond's water columns now (a cell a trial player changed before W1 stays what it is, so it is no water). */
export function pondWaterCells(g: RealmGrid, pond: RealmPond = pondOf(g)): { x: number; z: number }[] {
  const out: { x: number; z: number }[] = [];
  for (let z = pond.z0; z < pond.z0 + pond.d; z++) for (let x = pond.x0; x < pond.x0 + pond.w; x++) if (getCell(g, x, pond.level, z) === R_WATER) out.push({ x, z });
  return out;
}

/** The CAST CELLS: free stand cells on the bank, edge-next to a water column, never in the water (the lakeLayout castSpots rule). */
export function pondCastSpots(g: RealmGrid, pond: RealmPond = pondOf(g)): RealmCell[] {
  const out: RealmCell[] = [];
  const seen = new Set<string>();
  for (const w of pondWaterCells(g, pond))
    for (const [dx, dz] of EDGE) {
      const x = w.x + dx;
      const z = w.z + dz;
      const k = `${x},${z}`;
      if (seen.has(k) || getCell(g, x, pond.level, z) === R_WATER) continue;
      seen.add(k);
      const y = topSolid(g, x, z) + 1;
      if (y >= 1 && y - (pond.level + 1) <= BANK_UP && y >= pond.level && standable(g, x, y, z)) out.push({ x, y, z });
    }
  return out;
}

/** The cast cell for a tap on water column `water`: the bank cell closest to it (ties: closest to `from`), or null when there is none. */
export function nearestPondCast(g: RealmGrid, from: RealmCell | null, water: { x: number; z: number }): RealmCell | null {
  let best: RealmCell | null = null;
  let bestD = Number.POSITIVE_INFINITY;
  for (const s of pondCastSpots(g)) {
    const d = Math.hypot(s.x - water.x, s.z - water.z) + (from ? Math.hypot(s.x - from.x, s.z - from.z) * 0.01 : 0);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

/** The water column a cast from `spot` toward `aim` lands on: `aim` when it is water, else the water column nearest the spot. */
export function pondBobberCell(g: RealmGrid, spot: RealmCell, aim: { x: number; z: number } | null): { x: number; z: number } | null {
  const pond = pondOf(g);
  const cells = pondWaterCells(g, pond);
  if (aim && cells.some((c) => c.x === aim.x && c.z === aim.z)) return aim;
  let best: { x: number; z: number } | null = null;
  let bestD = Number.POSITIVE_INFINITY;
  for (const c of cells) {
    const d = Math.hypot(c.x - spot.x, c.z - spot.z);
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return best;
}

/** The API's check before a pond cast: the body stands on the bank (feet level), within REALM_POND_CAST_REACH of a water column. */
export function pondCastOk(g: RealmGrid, body: { x: number; y: number; z: number }): boolean {
  const pond = pondOf(g);
  if (body.y < pond.level || body.y - (pond.level + 1) > BANK_UP) return false;
  if (getCell(g, Math.floor(body.x), body.y, Math.floor(body.z)) !== R_AIR) return false;
  for (const c of pondWaterCells(g, pond)) {
    const dx = Math.max(c.x - body.x, 0, body.x - (c.x + 1));
    const dz = Math.max(c.z - body.z, 0, body.z - (c.z + 1));
    if (Math.hypot(dx, dz) <= REALM_POND_CAST_REACH) return true;
  }
  return false;
}
