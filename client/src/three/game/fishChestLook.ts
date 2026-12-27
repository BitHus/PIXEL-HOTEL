// SURPRISE LADDER V5 THE CHEST ON THE LINE: the words and small look numbers of a chest cast (rules: shared/src/fishChest.ts). The tier is
// readable BEFORE it opens: a square shadow comes for the bait, the chest rides under the bobber in the reel and the bar names it. Pure.
import { PALETTE, RANK_COLORS, SURPRISE_TIER_RANK, type Rank, type SurpriseTier } from '@pixel-hotel/shared';
import { TIER_WORD } from '../../ui/surpriseCardText.ts';

/** The side of the square shadow (world units): a little bigger per tier, like the chest itself. */
export const CHEST_SHADOW: Record<SurpriseTier, number> = { bronze: 0.55, silver: 0.62, gold: 0.7, diamond: 0.78 };
/** How much deeper than a fish the bobber goes under at a chest's bite (world units). */
export const CHEST_DIP = 0.1;
/** The chest rides this far behind the bobber (out from the angler) and this deep in the water (world units, of its own height). */
export const CHEST_BEHIND = 0.3;
export const CHEST_SUNK = 0.16;

/** The rank whose colour the bar's frame and the rings take (the ladder's one rank set; Bronze = neutral). */
export const chestRank = (tier: SurpriseTier): Rank => SURPRISE_TIER_RANK[tier];

/** The tier colour, or null for Bronze (no ring, a plain shadow). */
export function chestColor(tier: SurpriseTier): string | null {
  const rank = chestRank(tier);
  return rank === 'common' ? null : (PALETTE[RANK_COLORS[rank]] ?? null);
}

/** Under the wait text while the square shadow closes in. */
export const CHEST_WAIT_NOTE = 'A square shadow... that is no fish.';
/** The bar's reel line and the note under it. */
export const chestReelText = (tier: SurpriseTier): string => `${TIER_WORD[tier]} chest! Keep the box on it.`;
export const CHEST_REEL_NOTE = 'Heavy: it drags. Let go on a red line.';

/** The toast when a chest got away: nothing is lost, and how long it still waits (`left` casts; 0 = gone); `kept` = the bait came back. */
export function chestLostText(tier: SurpriseTier, how: 'missed' | 'escaped' | 'snapped', left: number, kept = false): string {
  const what = `${TIER_WORD[tier]} chest`;
  const lead = how === 'missed' ? `Too slow: the ${what} sank back.` : how === 'snapped' ? `The line snapped: the ${what} sank back.` : `The ${what} slipped off the hook.`;
  const wait = left <= 0 ? 'It is out of reach now.' : `It waits here for ${left} more cast${left === 1 ? '' : 's'}.`;
  return `${lead} ${wait}${kept ? ' Your bait stayed on the hook.' : ''}`;
}
