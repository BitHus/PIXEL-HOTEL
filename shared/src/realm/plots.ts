// REALM PLOTS (W1, docs/PLAN-WORLD-BLEND.md 4): the tavern's land is not for the pickaxe. tavernPlot(land) is PURE and COMPUTED from the
// land's seed and size (nothing stored, no SAVE bump): the tavern footprint just north of the window centre (the doorstep is the centre cell, the
// spawn), the shaft plot to the south-east and the pond plot to the west. Every plot keeps clear of the surface lava pool and of the others.
// A plot protects its whole column (any y): realmPlaceProblem and hitRealmBlock answer 'protected'. Blocks a trial player already put inside a
// footprint stay until P (then they go to the bag). Sizes: config/realm.ts REALM_TAVERN_PLOT / REALM_SHAFT_PLOT / REALM_POND_PLOT (PROPOSAL).
import { REALM_PLOT_POOL_GAP, REALM_POND_PLOT, REALM_POND_RIM, REALM_SHAFT_PLOT, REALM_TAVERN_PLOT } from '../config/realm.ts';
import { world2 } from './gen2/world.ts';
import { worldOf } from './gen4/world.ts';
import { islandGen, realmWindow } from './grid.ts';
import { platePlots } from './plate.ts';
import { surfacePoolOf } from './terrain.ts';

/** A rectangle of columns: x0, z0 inclusive, w across (x), d deep (z). */
export interface RealmPlot {
  x0: number;
  z0: number;
  w: number;
  d: number;
}

export interface TavernPlots {
  /** The tavern footprint (north of the doorstep; south of it when the lava pool would touch the north side). */
  tavern: RealmPlot;
  /** The doorstep column = the window's centre cell = where a new realm spawns. */
  door: { x: number; z: number };
  shaft: RealmPlot;
  pond: RealmPlot;
}

/** The land as the plot rule reads it (a saved realm, a decoded grid or a terrain: all have these). */
export interface PlotLand {
  seed: number;
  size: number;
  /** The generator (absent = gen 1). Gen 2 takes its plots from the island's homestead stamp (gen2/world.ts). */
  gen?: number;
}

/** True when the column (x, z) lies inside the plot. */
export const inPlot = (p: RealmPlot, x: number, z: number): boolean => x >= p.x0 && x < p.x0 + p.w && z >= p.z0 && z < p.z0 + p.d;

const overlaps = (a: RealmPlot, b: RealmPlot): boolean => a.x0 < b.x0 + b.w && b.x0 < a.x0 + a.w && a.z0 < b.z0 + b.d && b.z0 < a.z0 + a.d;

const clearOfPool = (p: RealmPlot, pool: { x: number; z: number; r: number }): boolean => {
  for (let z = p.z0; z < p.z0 + p.d; z++)
    for (let x = p.x0; x < p.x0 + p.w; x++) if (Math.hypot(x + 0.5 - pool.x, z + 0.5 - pool.z) < pool.r + REALM_PLOT_POOL_GAP) return false;
  return true;
};

/** The plots of a land: pure, the same for the same seed and size. */
export function tavernPlot(land: PlotLand): TavernPlots {
  // GEN 4 (a wild world): the door is the arrival cell and every plot is empty.
  if (land.gen !== undefined && islandGen(land.gen)) {
    const w = worldOf(land.gen, land.seed);
    return { tavern: { ...w.tavern }, door: { ...w.door }, shaft: { ...w.shaft }, pond: { ...w.pond } };
  }
  // GEN 3 (plate.ts): the tavern on the north edge of the start window; no way down, no seeded pond (empty plots at the doorstep).
  if (land.gen === 3) return platePlots();
  const win = realmWindow(land.size);
  const cx = win.x0 + Math.floor(land.size / 2);
  const cz = win.z0 + Math.floor(land.size / 2);
  const pool = surfacePoolOf(land.seed);
  const T = REALM_TAVERN_PLOT;
  const at = (x0: number, z0: number, w: number, d: number): RealmPlot => ({ x0: cx + x0, z0: cz + z0, w, d });
  const inWin = (p: RealmPlot): boolean => p.x0 >= win.x0 && p.z0 >= win.z0 && p.x0 + p.w <= win.x1 && p.z0 + p.d <= win.z1;
  // The first candidate inside the window, clear of the pool and of the plots already taken; else the first that is at least inside and free.
  const pick = (cands: RealmPlot[], taken: RealmPlot[]): RealmPlot =>
    cands.find((p) => inWin(p) && clearOfPool(p, pool) && !taken.some((t) => overlaps(p, t))) ?? cands.find((p) => inWin(p) && !taken.some((t) => overlaps(p, t))) ?? cands[0]!;
  const halfW = Math.floor(T.w / 2);
  // North of the doorstep first (z grows south); when the pool would touch it the footprint slides sideways (max 3 columns, the doorstep stays under it), and only then to the south side.
  const shifts = [0, 1, -1, 2, -2, 3, -3];
  const tavern = pick([...shifts.map((k) => at(-halfW + k, -T.d, T.w, T.d)), ...shifts.map((k) => at(-halfW + k, 1, T.w, T.d))], []);
  const S = REALM_SHAFT_PLOT;
  const shaft = pick([at(4, 4, S, S), at(6, 2, S, S), at(2, 6, S, S), at(7, 6, S, S), at(-6, 5, S, S), at(7, -2, S, S)], [tavern]);
  const P = REALM_POND_PLOT;
  const pond = pick([at(-10, -2, P, P), at(-10, 4, P, P), at(-10, -7, P, P), at(-8, 7, P, P), at(-10, 8, P, P)], [tavern, shaft]);
  return { tavern, door: { x: cx, z: cz }, shaft, pond };
}

/** What a protected column belongs to (the 'protected' toast picks its words by it). */
export type ProtectedPlotName = 'tavern' | 'pond' | 'wilds';

/** The outer region of the gen 2 island. Ownership now extends through the wilds. */
export function inWilds(land: PlotLand, x: number, z: number): boolean {
  return land.gen === 2 && !inPlot(world2(land.seed).claim, x, z);
}

/** How far the garden gate's low fence reaches to each side of the gate (landEntrance.ts gardenFence): these columns keep the way home. */
export const GATE_REACH = 2;

/**
 * The mine and the crypt left the land (owner 30 Dec): the old shaft plot is the player's to build on.
 * The protected plot holding the column (x, z), or null: its name is for the 'protected' toast. Of the old tavern plot on a gen 1 land only
 * the gate and its fence are left (owner 23 Dec: no house stands there any more, so the ground behind the gate is the player's to build on).
 */
export function protectedPlot(land: PlotLand, x: number, z: number): ProtectedPlotName | null {
  const name = seededPlot(land, x, z);
  const p = tavernPlot(land);
  if (name === 'shaft') return inPondRim(p, x, z) ? 'pond' : null;
  if (name !== 'tavern' || land.gen === 3) return name;
  const row = p.tavern.z0 >= p.door.z ? p.tavern.z0 : p.tavern.z0 + p.tavern.d - 1;
  if (z === row && Math.abs(x - p.door.x) <= GATE_REACH) return 'tavern';
  return inPondRim(p, x, z) ? 'pond' : null; // the pond's rim may lie under the tavern plot
}

const inPondRim = (p: TavernPlots, x: number, z: number): boolean => {
  const R = REALM_POND_RIM;
  // GEN 3: an empty pond plot (no seeded pond) has no rim.
  return p.pond.w > 0 && inPlot({ x0: p.pond.x0 - R, z0: p.pond.z0 - R, w: p.pond.w + 2 * R, d: p.pond.d + 2 * R }, x, z);
};

/** The whole plots as the land was seeded: the wild trees (trees.ts) keep clear of them for ever, so no tree of an older save ever moves. */
export function seededPlot(land: PlotLand, x: number, z: number): ProtectedPlotName | 'shaft' | null {
  // Gen 4 has no plots. Gen 2 keeps its original plot coordinates for seeded terrain and existing saves.
  if (islandGen(land.gen)) return null;
  const p = tavernPlot(land);
  if (inPlot(p.tavern, x, z)) return 'tavern';
  if (inPlot(p.shaft, x, z)) return 'shaft';
  // W6: the pond's RIM (REALM_POND_RIM columns round it) is protected too, so its cast cells stay put.
  return inPondRim(p, x, z) ? 'pond' : null;
}
