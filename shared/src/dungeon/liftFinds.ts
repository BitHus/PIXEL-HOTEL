// R21-TR-7 THE MINE LIFT LIST SHOWS WHERE A FIND WAITS. Pure and read only: no SAVE field, no rng, no clock.
// Mine floors are made anew on every visit (the seed is drawn at the door), so nothing lies on a floor between visits and the rules
// cannot know "the chest of depth 5 is still shut". What they DO know, from Player.seen alone (written by surpriseGrant.ts):
//   - whether the player's FIRST mine pouch is still to come (it is sure, within `firstWithinOre` ore rocks, wherever the visit starts);
//   - which tiers of the mine pouch and of the mine chest the player never opened ('surprise:<source>:<tier>', the Book's Finds page),
//     and at which depths the roll can give them (the same bands as the roll: surprises.json, bandOdds).
// So a lift stop carries a sign when its stretch of depths can give a pouch or chest tier the player has not opened yet.
// A sign is a promise of a chance, never of a sure find, except the first pouch.

import { MINE_CAVES_ENABLED } from '../config.ts';
import { DIG_DEPTH_MAX, MINE_LIFT_DEPTHS, VAULT_FROM_DEPTH } from '../config/mine.ts';
import { SURPRISE_TIERS, type SurpriseTier } from '../config/surprise.ts';
import { seenCount } from '../seen.ts';
import { bandOdds, firstSurprise, getSurpriseSource, surpriseOn } from '../surprise.ts';
import { firstSurprisePending, surpriseTierSeenKey } from '../surpriseGrant.ts';
import type { ClosedFind, SeenMap } from '../types.ts';
import { liftDepths } from './bank.ts';

export type LiftFindSource = 'mine_pouch' | 'mine_chest';

export interface LiftSign {
  source: LiftFindSource;
  carrier: 'pouch' | 'chest';
  /** The tier the sign shows: the first pouch's own tier, else the lowest tier never opened that this stretch can give. */
  tier: SurpriseTier;
  /** Every tier never opened that this stretch can give (lowest first). */
  tiers: SurpriseTier[];
  /** True = the player's first mine pouch: a sure find. */
  first: boolean;
}

export interface LiftStop {
  /** The depth the lift starts at. */
  depth: number;
  /** The last depth of its stretch (the depth before the next stop, or the deepest floor). */
  to: number;
  /** False = not reached on foot yet (shown as the one locked row). */
  open: boolean;
  signs: LiftSign[];
}

const FROM: Record<LiftFindSource, number> = { mine_pouch: 1, mine_chest: VAULT_FROM_DEPTH };

/** The tiers of a source this stretch of depths can give that were never found (lowest first; a closed one in the bag counts as found). */
function waiting(seen: SeenMap, closed: readonly ClosedFind[], source: LiftFindSource, from: number, to: number): SurpriseTier[] {
  const src = getSurpriseSource(source);
  const can = new Set<SurpriseTier>();
  for (let d = Math.max(from, FROM[source]); d <= to; d++) bandOdds(src, d).forEach((o, i) => o > 0 && can.add(SURPRISE_TIERS[i]!));
  return SURPRISE_TIERS.filter((t) => can.has(t) && seenCount(seen, surpriseTierSeenKey(source, t)) === 0 && !closed.some((f) => f.source === source && f.tier === t));
}

/** The lift's stops in order: every open one with its signs, then at most ONE locked stop (the next one down, no signs). */
export function liftStops(p: { mineDeepest?: number; seen: SeenMap; closedFinds?: readonly ClosedFind[] }, master?: boolean): LiftStop[] {
  const open = liftDepths(p);
  const first = surpriseOn('mine_pouch', master) && firstSurprisePending(p, 'mine');
  const out: LiftStop[] = [];
  MINE_LIFT_DEPTHS.forEach((depth, i) => {
    const to = (MINE_LIFT_DEPTHS[i + 1] ?? DIG_DEPTH_MAX + 1) - 1;
    if (!open.includes(depth)) {
      if (MINE_CAVES_ENABLED && out.length > 0 && out[out.length - 1]!.open) out.push({ depth, to, open: false, signs: [] });
      return;
    }
    const signs: LiftSign[] = [];
    for (const source of ['mine_pouch', 'mine_chest'] as const) {
      if (!MINE_CAVES_ENABLED || !surpriseOn(source, master)) continue;
      const tiers = waiting(p.seen, p.closedFinds ?? [], source, depth, to);
      if (tiers.length === 0) continue;
      const isFirst = source === 'mine_pouch' && first;
      signs.push({ source, carrier: getSurpriseSource(source).carrier as 'pouch' | 'chest', tier: isFirst ? firstSurprise('mine').tier : tiers[0]!, tiers, first: isFirst });
    }
    out.push({ depth, to, open: true, signs });
  });
  return out;
}

const word = (t: SurpriseTier): string => t.charAt(0).toUpperCase() + t.slice(1);

/** 'a Silver pouch or better' / 'a Diamond chest'. */
function signWords(s: LiftSign): string {
  return `a ${word(s.tier)} ${s.carrier}${s.tiers.length > 1 ? ' or better' : ''}`;
}

/** The one line under the list for a stop (null = it has no sign): what waits there, in plain words. */
export function liftStopLine(stop: LiftStop): string | null {
  if (!stop.open || stop.signs.length === 0) return null;
  const where = stop.to > stop.depth ? `Depth ${stop.depth} to ${stop.to}` : `Depth ${stop.depth}`;
  const first = stop.signs.find((s) => s.first);
  const rest = stop.signs.filter((s) => !s.first);
  const parts: string[] = [];
  if (first) {
    const n = getSurpriseSource('mine_pouch').trigger.firstWithinOre;
    parts.push(`your first pouch waits${typeof n === 'number' ? `, within ${n} ore rocks` : ''}`);
  }
  if (rest.length > 0) parts.push(`not opened yet: ${rest.map(signWords).join(' and ')}`);
  return `${where}: ${parts.join('; ')}.`;
}

/** The locked row's words: 'Depth 4: walk down to it once'. */
export const liftLockedLine = (stop: LiftStop): string => `Depth ${stop.depth}: walk down to it once`;
