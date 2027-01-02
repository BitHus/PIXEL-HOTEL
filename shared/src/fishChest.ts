// SURPRISE LADDER V5: THE CHEST ON THE LINE (vault 03 Ontwerp/Verrassingsladder.md 'Vissen, de kist aan de lijn'). About one cast in 30
// (surprises.json 'fish_chest') brings up a ladder chest INSTEAD of the catch: the session carries its tier from the cast on (the
// player sees it before it opens: a square shadow, the chest under the bobber, its tier on the bar), it is hooked and reeled like a
// catch with a heavier box and a HEAVY pull (FISH_CHEST), and landing it puts it closed in the bag (closedFinds.ts; items only through
// the ledger, never gems). A chest that got away is not lost: the water remembers it for the next FISH_CHEST.memoryCasts casts. The very
// first fishing chest is Bronze with fixed contents. Gems never buy it; nothing here is saved (the memory lives with the session, like
// the catch streak). Pure: rng and time come in. The kill switch off = the same session and no random draw.

import { FISH_CHEST, type SurpriseTier } from './config/surprise.ts';
import type { FishSession } from './fishing.ts';
import type { GameState } from './gameState.ts';
import { fishChest, surpriseOn } from './surprise.ts';
import { bagFind } from './closedFinds.ts';
import { firstSurprisePending } from './surpriseGrant.ts';
import type { ClosedFind, Player, Rng } from './types.ts';

/** A chest that got away, waiting in its water (not saved). */
export interface FishChestMemo {
  tier: SurpriseTier;
  /** Casts it still waits for. */
  left: number;
  /** The water it lies in (the park lake, or the land's water). */
  place: string;
  first?: true;
}

/** The session with a chest of `tier` on the line instead of its catch. */
export function withFishChest(s: FishSession, tier: SurpriseTier, first = false): FishSession {
  const { chestFirst: _old, ...rest } = s;
  return { ...rest, chest: tier, ...(first ? { chestFirst: true as const } : {}), rank: FISH_CHEST.reelRank[tier], cm: null, fishPower: 1, gravityScale: s.gravityScale * FISH_CHEST.gravity };
}

/**
 * At the cast: a remembered chest of this water comes back (no random draw), else the source's chance per cast rolls one (its tier by
 * the odds; the player's first ever is Bronze). No chest = the session as it was.
 */
export function castFishChest(s: FishSession, memo: FishChestMemo | null, place: string, player: Pick<Player, 'seen' | 'closedFinds'>, rng: Rng, master?: boolean): FishSession {
  if (!surpriseOn('fish_chest', master)) return s;
  if (memo && memo.left > 0 && memo.place === place) return withFishChest(s, memo.tier, memo.first === true);
  const c = fishChest(rng, master);
  if (!c) return s;
  const first = firstSurprisePending(player, 'fish');
  return withFishChest(s, first ? 'bronze' : c.tier, first);
}

/**
 * The memory after a line ended. Landed = gone. Missed or escaped = it waits for the next casts (a fresh chest FISH_CHEST.memoryCasts
 * times, a remembered one one time fewer). Pulled up early or taken in = it never bit: nothing is used up. A line without a chest
 * changes nothing.
 */
export function fishChestAfter(s: Pick<FishSession, 'chest' | 'chestFirst' | 'outcome'>, memo: FishChestMemo | null, place: string): FishChestMemo | null {
  if (!s.chest) return memo;
  if (s.outcome === 'caught') return memo && memo.place !== place ? memo : null;
  const mine = memo && memo.place === place && memo.tier === s.chest ? memo : null;
  const fresh: FishChestMemo = { tier: s.chest, left: FISH_CHEST.memoryCasts, place, ...(s.chestFirst ? { first: true as const } : {}) };
  if (s.outcome !== 'missed' && s.outcome !== 'escaped') return mine ?? fresh;
  if (!mine) return fresh;
  return mine.left > 1 ? { ...mine, left: mine.left - 1 } : null;
}

/** A landed chest goes closed into the bag (ledger 'pickup'). Null unless the line ended with a chest landed. */
export function landFishChest(state: GameState, s: Pick<FishSession, 'chest' | 'chestFirst' | 'outcome'>, rng: Rng, at: number): { state: GameState; find: ClosedFind } | null {
  if (s.outcome !== 'caught' || !s.chest) return null;
  return bagFind(state, { source: 'fish_chest', tier: s.chest, ...(s.chestFirst ? { first: true } : {}) }, rng, at);
}
