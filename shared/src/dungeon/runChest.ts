// SURPRISE LADDER V4: THE RUN CHEST (vault 03 Ontwerp/Verrassingsladder.md 'Crypt, de tochtkist'). A crypt run ends with one chest,
// never empty: its tier is rolled from how the run ended (surprises.json 'run_chest' outcomes: left after floor 1 / 2, the Bone King
// beaten, fell on floor 1; a fall deeper = the table of the last cleared floor, one tier lower). Every cache of every floor visited open =
// one extra floor roll, never a higher tier. The player's first one is always bronze with fixed contents. The stairs card shows the odds
// beforehand (runChestLine). Only an Abandon on floor 1 gives none (whatever happened there), or the door would be a chest machine.
// It goes closed into the bag at home (closedFinds.ts, ledger 'pickup'), after the run itself is banked. Pure.

import type { SurpriseTier } from '../config/surprise.ts';
import type { GameState } from '../gameState.ts';
import { runChest, runChestOdds, SURPRISE_TIERS, surpriseOn, type RunEnd, type TierOdds } from '../surprise.ts';
import { bagFind, type RunFind } from '../closedFinds.ts';
import { firstSurprisePending } from '../surpriseGrant.ts';
import type { Rng } from '../types.ts';
import { allCachesOpen } from './caches.ts';
import type { DungeonRun } from './run.ts';

/** How a finished crypt run ended for its chest; null = still going, a mine visit, or given up (Abandon) on floor 1, whatever happened there. */
export function runEndOf(r: Pick<DungeonRun, 'place' | 'status' | 'floor' | 'bossDefeated' | 'abandoned'>): RunEnd | null {
  if (r.place !== 'crypt' || (r.status !== 'left' && r.status !== 'dead')) return null;
  if (r.abandoned && r.floor <= 1) return null;
  if (r.bossDefeated) return { how: 'boss', floor: r.floor };
  return { how: r.status === 'left' ? 'left' : 'fell', floor: r.floor };
}

/** Rolls the chest of a finished run (call once, after finishRun) and bags it. None = the same state and no rng drawn. */
export function bagRunChest(state: GameState, run: DungeonRun, rng: Rng, at: number): { state: GameState; find: RunFind | null } {
  const end = runEndOf(run);
  if (!end || !surpriseOn('run_chest')) return { state, find: null };
  const first = firstSurprisePending(state.player, 'crypt');
  const tier: SurpriseTier = first ? 'bronze' : runChest(end, rng)!.tier;
  const extra = !first && allCachesOpen(run.caches);
  const g = bagFind(state, { source: 'run_chest', tier, first, extra }, rng, at);
  return { state: g.state, find: { ...g.find, depth: run.floor, x: run.player.x, y: run.player.y, left: true, end } };
}

const oddsText = (odds: TierOdds): string =>
  SURPRISE_TIERS.map((t, i) => (odds[i]! > 0 ? `${t.charAt(0).toUpperCase()}${t.slice(1)} ${odds[i]}%` : ''))
    .filter(Boolean)
    .join(', ');

/**
 * The stairs card's line about the run chest, beside the fall preview (at most two lines on a phone): the odds when leaving now and, where
 * a deeper floor is on offer, what a fall there does (that table, one tier lower: runChestOdds). `first` = the player never had a run chest. Null while the source is off.
 */
export function runChestLine(r: Pick<DungeonRun, 'floor' | 'maxFloors' | 'bossDefeated'>, first: boolean, deeper = r.floor < r.maxFloors): string | null {
  if (!surpriseOn('run_chest')) return null;
  if (first) return 'Run chest: your first is always Bronze, also after a fall.';
  const now = oddsText(runChestOdds({ how: r.bossDefeated ? 'boss' : 'left', floor: r.floor }));
  return `Run chest: ${now}.${deeper ? ' A fall: one tier lower.' : ''}`;
}
