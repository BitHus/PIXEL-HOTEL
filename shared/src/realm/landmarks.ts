// WG12 FIRST LANDMARKS (docs/PLAN-WORLD-GAMEPLAY.md WG-I2 old well, WG-I5 path pride, WG-I3 mill / standing stones / hollow oak): a FIXED
// list (shared/data/landmarks.json), each FOUND ONCE per realm. Only the gen 2 island has them; where each one stands comes from the seed
// (world2 sites, the first giant oak tree spot), so nothing about the place is saved: only RealmState.landmarks (id -> time found, optional,
// no SAVE bump). A landmark the seed did not place (the mill needs the orchard region, the stones birchwood or heath) is simply not in this
// world. Found = the avatar stands within findRadius columns of its spot; PATH PRIDE = standing by the gate while the road from the porch to
// the gate is paved without a gap (pathPrideIntact). Reward: xp (xp.json landmark) + at most one EXISTING decor piece (ledger 'renown',
// note landmark). Never gems or gold (balanceRealm.test.ts). LW8: the watch ruin (pine region) and the marsh cairn are on the list too, as
// xp-false rows: found and marked, no reward yet (owner open). Pure.
import data from '../../data/landmarks.json';
import type { GameState } from '../gameState.ts';
import { applyChange } from '../ledger.ts';
import { grantXp } from '../xp.ts';
import { world2 } from './gen2/world.ts';
import { kindOf, type RealmGrid, topSolid } from './grid.ts';
import type { RealmPlot } from './plots.ts';

export type LandmarkSpotKind = 'well' | 'path' | 'ruined_mill' | 'standing_stones' | 'hollow_oak' | 'watch_ruin' | 'cairn';

export interface LandmarkDef {
  id: string;
  name: string;
  spot: LandmarkSpotKind;
  /** An existing furniture id given once, or null (xp only). */
  gift: string | null;
  /** False = finding it gives no xp (LW8: the watch ruin and the cairn, until the owner sets their reward). Missing = xp. */
  xp?: boolean;
  line: string;
}

/** A landmark as this world placed it: the columns it covers (a find counts within findRadius of them). */
export interface LandmarkSpot {
  def: LandmarkDef;
  plot: RealmPlot;
}

const D = data as unknown as { findRadius: number; paving: string[]; landmarks: LandmarkDef[] };
export const LANDMARKS: readonly LandmarkDef[] = D.landmarks;
export const LANDMARK_FIND_RADIUS = D.findRadius;
const PAVING: ReadonlySet<string> = new Set(D.paving);

const cache = new Map<number, LandmarkSpot[]>();

/** The landmarks of a realm (seed + generator), in list order; gen 1 lands have none. */
export function realmLandmarks(gen: number, seed: number): LandmarkSpot[] {
  if (gen !== 2) return [];
  const s = seed >>> 0;
  const hit = cache.get(s);
  if (hit) return hit;
  const w = world2(s);
  const out: LandmarkSpot[] = [];
  for (const def of LANDMARKS) {
    let plot: RealmPlot | null = null;
    if (def.spot === 'path') plot = w.sites.find((x) => x.kind === 'gate')?.plot ?? null;
    else if (def.spot === 'hollow_oak') {
      const t = w.trees.find((x) => x.giant && x.kind === 'oak') ?? w.trees.find((x) => x.grove >= 0 && x.kind === 'oak');
      plot = t ? { x0: t.x, z0: t.z, w: 1, d: 1 } : null;
    } else plot = w.sites.find((x) => x.kind === def.spot)?.plot ?? null;
    if (plot) out.push({ def, plot });
  }
  if (cache.size > 8) cache.clear();
  cache.set(s, out);
  return out;
}

/** Chebyshev distance from a column to a plot (0 inside). */
const plotDist = (r: RealmPlot, x: number, z: number): number => Math.max(r.x0 - x, x - (r.x0 + r.w - 1), r.z0 - z, z - (r.z0 + r.d - 1), 0);

/** True when the column's top solid block counts as road (landmarks.json paving). */
export function pavedColumn(g: RealmGrid, x: number, z: number): boolean {
  const y = topSolid(g, x, z);
  return y > 0 && PAVING.has(kindOf(g, x, y, z));
}

/** PATH PRIDE: a 4-neighbour run of paved columns joins the porch (the door's column and its row of cobble) to the gate. False without a gate. */
export function pathPrideIntact(g: RealmGrid): boolean {
  if (g.gen !== 2) return false;
  const w = world2(g.seed);
  const gate = w.sites.find((s) => s.kind === 'gate');
  if (!gate) return false;
  const W = w.w;
  const seen = new Uint8Array(W * w.d);
  const q: number[] = [];
  for (let z = w.door.z; z <= w.door.z + 1; z++)
    for (let x = w.door.x - 1; x <= w.door.x + 1; x++)
      if (pavedColumn(g, x, z)) {
        seen[z * W + x] = 1;
        q.push(z * W + x);
      }
  for (let h = 0; h < q.length; h++) {
    const i = q[h]!;
    const x = i % W;
    const z = (i - x) / W;
    if (plotDist(gate.plot, x, z) === 0) return true;
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const nx = x + dx;
      const nz = z + dz;
      if (nx < 0 || nz < 0 || nx >= W || nz >= w.d || seen[nz * W + nx]) continue;
      seen[nz * W + nx] = 1;
      if (pavedColumn(g, nx, nz)) q.push(nz * W + nx);
    }
  }
  return false;
}

/** The landmarks found so far (in list order). */
export function foundLandmarks(realm: GameState['realm']): LandmarkDef[] {
  const f = realm.landmarks ?? {};
  return LANDMARKS.filter((d) => f[d.id] !== undefined);
}

/** The not yet found landmarks a stand column is at (path pride also needs the paved road). */
export function landmarksAt(g: RealmGrid, found: Readonly<Record<string, number>> | undefined, x: number, z: number): LandmarkDef[] {
  const out: LandmarkDef[] = [];
  let road: boolean | null = null;
  for (const s of realmLandmarks(g.gen, g.seed)) {
    if (found?.[s.def.id] !== undefined || plotDist(s.plot, x, z) > LANDMARK_FIND_RADIUS) continue;
    if (s.def.spot === 'path' && !(road ??= pathPrideIntact(g))) continue;
    out.push(s.def);
  }
  return out;
}

/**
 * Marks every landmark the avatar stands at as found (once each) and gives its reward: xp + the gift piece (ledger 'renown'). Returns the
 * state unchanged and an empty list when nothing new is here. `stand` = the avatar's column (floor of its body x, z).
 */
export function discoverLandmarks(state: GameState, g: RealmGrid, stand: { x: number; z: number }, at: number): { state: GameState; found: LandmarkDef[] } {
  const found = landmarksAt(g, state.realm.landmarks, Math.floor(stand.x), Math.floor(stand.z));
  if (found.length === 0) return { state, found };
  let s: GameState = state;
  const marks = { ...(state.realm.landmarks ?? {}) };
  for (const d of found) {
    marks[d.id] = at;
    if (d.xp !== false) s = grantXp(s, { t: 'landmark' }, at);
    if (d.gift) s = applyChange(s, { reason: 'renown', addFurniture: [d.gift], note: `landmark: ${d.name}` }, at) ?? s;
  }
  return { state: { ...s, realm: { ...s.realm, landmarks: marks } }, found };
}
