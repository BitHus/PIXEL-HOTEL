// GP3-5 TOOL SWEEPS in the REALM: one swing = hitRealmBlock on the hit cell (cooldown, reach, protected plots as always), then ONE hit on
// each block of the sweep line behind it (sweep.ts sweepLine3: same height, away from the feet; none when digging in the feet column).
// Each is a normal hit: its own crack, its own drops and 'block_break' entry (no multiplier). The line stops at the first cell that is not
// a plain breakable block in reach: air, bedrock, lava, a protected plot, a plant's host (plants are never swept), a tree, water held in.
// realmSweepPreview gives the same cells for the ghost outline (no state change). Pure.
import type { GameState } from '../gameState.ts';
import type { SweepTier } from '../config/sweep.ts';
import { sweepLength, sweepLine3 } from '../sweep.ts';
import { lineTierOf } from '../toolClass.ts';
import type { Rng } from '../types.ts';
import { breakable, type RealmCell, type RealmGrid } from './grid.ts';
import { protectedPlot } from './plots.ts';
import { hitRealmBlock, type RealmHitOpts, type RealmHitResult } from './punch.ts';
import { inRealmReach } from './reach.ts';
import { realmKey, type RealmState } from './state.ts';
import { feetCell } from './target.ts';
import { realmTreeAt } from './trees.ts';
import { holdsWater } from './water.ts';
import type { RealmBody } from './walk.ts';

export interface RealmSweepOpts extends RealmHitOpts {
  /** The Sweep setting (off = the hit cell only; the tier still sets the hits). */
  sweep?: boolean;
}

export type RealmSweepResult = RealmHitResult & { swept?: RealmCell[] };

/** Would a sweep hit this cell (a plain breakable block in reach, nothing on or in it)? */
function sweepable(realm: RealmState, g: RealmGrid, cell: RealmCell, feet: RealmCell, bonus: number, at: number): boolean {
  if (!breakable(g, cell.x, cell.y, cell.z) || protectedPlot(g, cell.x, cell.z)) return false;
  if (realm.plants[realmKey(cell)] || realmTreeAt(realm, g, cell, at) || holdsWater(g, cell)) return false;
  return inRealmReach(feet, cell, bonus);
}

/** The cells BEHIND `hit` a swing would also hit now (the ghost), nearest first; stops at the first cell that is not sweepable. None when `hit` holds a plant or a tree. */
export function realmSweepPreview(realm: RealmState, g: RealmGrid, hit: RealmCell, body: RealmBody, tier: SweepTier, on: boolean, bonus = 0, at = 0): RealmCell[] {
  const feet = feetCell(body);
  const out: RealmCell[] = [];
  if (realm.plants[realmKey(hit)] || realmTreeAt(realm, g, hit, at)) return out; // a punch there harvests or chops: no sweep
  for (const c of sweepLine3(feet, hit, sweepLength(tier, on))) {
    if (!sweepable(realm, g, c, feet, bonus, at)) break;
    out.push(c);
  }
  return out;
}

/** One swing at `cell` with the tool's sweep. `body` null = no reach check and no line. `swept` = the extra cells that took a hit. */
export function sweepHitRealm(state: GameState, g: RealmGrid, cell: RealmCell, at: number, lastHitAt: number, rng: Rng, body: RealmBody | null, opts: RealmSweepOpts = {}): RealmSweepResult {
  const first = hitRealmBlock(state, g, cell, at, lastHitAt, rng, body, opts);
  if (!first.ok || !body) return first;
  const line = sweepLine3(feetCell(body), cell, sweepLength(lineTierOf(opts.tier), opts.sweep !== false));
  let st = first.state;
  const swept: RealmCell[] = [];
  for (const c of line) {
    const res = hitRealmBlock(st, g, c, at, -Infinity, rng, body, opts);
    if (!res.ok) break;
    st = res.state;
    swept.push(c);
  }
  return swept.length > 0 ? { ...first, state: st, swept } : first;
}
