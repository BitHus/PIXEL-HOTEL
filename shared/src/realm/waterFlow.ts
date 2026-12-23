// BIG-LAND-1b WATER FLOWS LIKE A SPRING (owner 18 Dec; ROADMAP BIG-LAND-1b, NOTES WATER FLOW 18 DEC). Gen 2 RUNOFF, derived from the
// grid's water cells every time (never saved, never a grid cell: the mesh draws it, building sees it through the client's flowsAt):
// - a flowing cell with open air under it FALLS first (a column), and only a cell on a floor (block or water) spreads sideways;
// - sideways the LEVEL drops one per block (a source gives its sides `reach`, the edge is level 1: the thinnest film, it spreads no more);
// - the SLOPE FIND: a cell looks REALM_FLOW_SLOPE_FIND blocks ahead for the nearest drop-off and runs only toward the nearest one(s), so a
//   stream runs SLANT down a hill instead of a plus; with no drop-off in sight it spreads to every open side (a round patch on flat ground);
// - blocks, lava (it stops there) and planted cells stop it; a hole is filled by a fall that spreads again at its bottom.
// TWO KINDS OF SOURCE:
// - NATURAL water (the seeded lake, river, sea, pond, a puddle) never runs out: one group, reach REALM_FLOW_REACH, a fall costs a level
//   (the old rule, so a cliff never carries it far);
// - a PLACED (poured) cell is a FINITE bucket: its own group with reach REALM_POUR_REACH, a fall STARTS AGAIN at the full reach below, and
//   at most REALM_POUR_CELL_CAP wet cells per bucket; the reach dries one step per REALM_POUR_DRY_MS after RealmState.pouredAt down to
//   REALM_POUR_SETTLED_REACH (a small patch that stays). Several buckets add up (each stays bounded); a cell takes the highest level.
// Pure: no clock of its own (`now` is passed in; without it every pour is fresh), no randomness, the same grid gives the same stream.
import {
  REALM_FLOW_SLOPE_FIND,
  REALM_POUR_CELL_CAP,
  REALM_POUR_DRY_MS,
  REALM_POUR_REACH,
  REALM_POUR_SETTLED_REACH,
} from '../config/realmWater.ts';
import { getCell, inside, islandGen, R_AIR, R_LAVA, R_WATER, type RealmCell, type RealmGrid } from './grid.ts';
import type { RealmState } from './state.ts';

/** Natural water's stream: this many blocks sideways (and a fall spends the same budget). */
export const REALM_FLOW_REACH = 5;

/** One running cell: `step` = moves from its source (the front's timing), `level` 1 (thin edge) .. reach + 1 (as full as a source),
 *  `falling` = water comes down into it from above (a column cell: drawn full height). */
export type RealmFlowCell = RealmCell & { step: number; level: number; falling?: true };

type FlowRealm = Pick<RealmState, 'water' | 'plants'> & { pouredAt?: Record<string, number> };

const SIDES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/** How far a poured cell's stream reaches at `now` (fresh = REALM_POUR_REACH; without a pour time = settled; no `now` = fresh). */
export function pourReach(realm: Pick<FlowRealm, 'pouredAt'>, key: string, now?: number): number {
  if (now === undefined) return REALM_POUR_REACH;
  const t = realm.pouredAt?.[key];
  if (t === undefined) return REALM_POUR_SETTLED_REACH;
  const dried = Math.floor(Math.max(0, now - t) / REALM_POUR_DRY_MS);
  return Math.max(REALM_POUR_SETTLED_REACH, REALM_POUR_REACH - dried);
}

/** When the next poured stream dries one step (the client re-reads the flow then), or null when every pour is settled. */
export function realmFlowNextChange(realm: FlowRealm, now: number): number | null {
  let next: number | null = null;
  const placed = new Set(realm.water ?? []);
  for (const [k, t] of Object.entries(realm.pouredAt ?? {})) {
    if (!placed.has(k) || pourReach(realm, k, now) <= REALM_POUR_SETTLED_REACH) continue;
    const at = t + (Math.floor(Math.max(0, now - t) / REALM_POUR_DRY_MS) + 1) * REALM_POUR_DRY_MS;
    if (next === null || at < next) next = at;
  }
  return next;
}

/**
 * The gen 2 runoff of every source (see the file head), sorted by step then grid index. `now` dries the poured streams (pouredAt).
 * Gen 1 has none.
 */
export function realmWaterFlow(g: RealmGrid, realm: FlowRealm, now?: number): RealmFlowCell[] {
  if (!islandGen(g.gen)) return [];
  const plants = realm.plants;
  const idxOf = (x: number, y: number, z: number): number => (y * g.d + z) * g.w + x;
  /** Running water may enter (x, y, z): open air in the land, above the floor, no plant growing in it. */
  const open = (x: number, y: number, z: number): boolean =>
    y > 0 && inside(g, x, y, z) && g.cells[idxOf(x, y, z)] === R_AIR && !plants[`${x},${y - 1},${z}`];
  /** A drop-off: an open cell whose floor is open air too. */
  const dropAt = (x: number, y: number, z: number): boolean => open(x, y - 1, z);
  /** Blocks (moves) from open side cell (x, y, z) to the nearest drop-off along open cells at level y; Infinity past the look-ahead. */
  const slopeDistance = (x: number, y: number, z: number, fromX: number, fromZ: number): number => {
    if (dropAt(x, y, z)) return 0;
    const seen = new Set<number>([idxOf(fromX, y, fromZ), idxOf(x, y, z)]);
    let ring: [number, number][] = [[x, z]];
    for (let d = 1; d <= REALM_FLOW_SLOPE_FIND && ring.length > 0; d++) {
      const next: [number, number][] = [];
      for (const [cx, cz] of ring)
        for (const [dx, dz] of SIDES) {
          const nx = cx + dx;
          const nz = cz + dz;
          const k = idxOf(nx, y, nz);
          if (seen.has(k) || !open(nx, y, nz)) continue;
          seen.add(k);
          if (dropAt(nx, y, nz)) return d;
          next.push([nx, nz]);
        }
      ring = next;
    }
    return Number.POSITIVE_INFINITY;
  };

  const all = new Map<number, RealmFlowCell>();
  /** One group of sources sharing a reach, a cell cap and the fall rule; merged into `all` (the higher level wins). */
  const runGroup = (sources: readonly RealmCell[], reach: number, cap: number, resetOnFall: boolean): void => {
    const local = new Map<number, RealmFlowCell>();
    const buckets: RealmFlowCell[][] = [];
    const push = (x: number, y: number, z: number, level: number, step: number, falling: boolean): void => {
      if (level <= 0 || !open(x, y, z)) return;
      const k = idxOf(x, y, z);
      const cur = local.get(k);
      if (cur && cur.level >= level) return;
      if (!cur && local.size >= cap) return;
      const c: RealmFlowCell = { x, y, z, step: cur ? Math.min(cur.step, step) : step, level, ...(falling || cur?.falling ? { falling: true as const } : {}) };
      local.set(k, c);
      (buckets[level] ??= []).push(c);
    };
    const expand = (x: number, y: number, z: number, level: number, step: number): void => {
      const below = getCell(g, x, y - 1, z);
      if (below === R_AIR) {
        push(x, y - 1, z, resetOnFall ? reach + 1 : level - 1, step + 1, true);
        return;
      }
      if (below === R_LAVA || level <= 1) return;
      let best = Number.POSITIVE_INFINITY;
      const dist: number[] = [];
      for (const [dx, dz] of SIDES) {
        const nx = x + dx;
        const nz = z + dz;
        const d = open(nx, y, nz) ? slopeDistance(nx, y, nz, x, z) : Number.NaN;
        dist.push(d);
        if (d < best) best = d;
      }
      SIDES.forEach(([dx, dz], i) => {
        const d = dist[i]!;
        if (Number.isNaN(d) || d !== best) return; // Infinity === Infinity: no drop-off anywhere = every open side
        push(x + dx, y, z + dz, level - 1, step + 1, false);
      });
    };
    for (const s of sources) expand(s.x, s.y, s.z, reach + 1, 0);
    for (;;) {
      let lv = buckets.length - 1;
      while (lv > 0 && !buckets[lv]?.length) lv--;
      if (lv <= 0) break;
      const c = buckets[lv]!.shift()!;
      if (local.get(idxOf(c.x, c.y, c.z)) !== c) continue; // a higher level came later
      expand(c.x, c.y, c.z, c.level, c.step);
    }
    for (const [k, c] of local) {
      const cur = all.get(k);
      if (!cur || c.level > cur.level) all.set(k, cur ? { ...c, step: Math.min(c.step, cur.step) } : c);
      else if (c.step < cur.step) all.set(k, { ...cur, step: c.step });
    }
  };

  const placed = new Set(realm.water ?? []);
  const natural: RealmCell[] = [];
  const pours: { c: RealmCell; reach: number }[] = [];
  for (let i = g.cells.indexOf(R_WATER); i >= 0; i = g.cells.indexOf(R_WATER, i + 1)) {
    const x = i % g.w;
    const z = Math.floor(i / g.w) % g.d;
    const y = Math.floor(i / (g.w * g.d));
    if (!inside(g, x, y, z)) continue;
    // Only a cell that can run somewhere starts a stream (open below, or a floor and an open side).
    const below = getCell(g, x, y - 1, z);
    if (!open(x, y - 1, z) && !SIDES.some(([dx, dz]) => open(x + dx, y, z + dz))) continue;
    if (below === R_LAVA) continue;
    const key = `${x},${y},${z}`;
    if (placed.has(key)) pours.push({ c: { x, y, z }, reach: pourReach(realm, key, now) });
    else natural.push({ x, y, z });
  }
  if (natural.length > 0) runGroup(natural, REALM_FLOW_REACH, Number.POSITIVE_INFINITY, false);
  for (const p of pours) runGroup([p.c], p.reach, REALM_POUR_CELL_CAP, true);
  return [...all.entries()].sort((a, b) => a[1].step - b[1].step || a[0] - b[0]).map(([, c]) => c);
}
