// The words of the crypt door card (dailyCryptCard.ts) and which run it starts on. Words only; the rules live in shared/.
import { DUNGEON_KEY_COST, ELDER_XP_MULT, type DailyCryptView, type SeenMap } from '@pixel-hotel/shared';
import { moneyWords } from '../../ui/moneyWord.ts';

export type RunKind = 'random' | 'daily' | 'elders';

/** What a run button says about the key. */
export function keyPrice(free: boolean): string {
  return free ? 'Free' : `${DUNGEON_KEY_COST} ${moneyWords()}`;
}

/** Today's crypt in one short line: the twist and the prize. */
export function dailyRowLine(v: Pick<DailyCryptView, 'claimed' | 'reward' | 'twist'>): string {
  return `${v.twist.name} · ${v.claimed ? 'shard earned' : `win ${v.reward} shard${v.reward === 1 ? '' : 's'}`}`;
}

/** The run the keyboard starts on: the plain crypt, or today's crypt for a player who fought there before, while its shard is
 *  still to earn. A dim day is never picked for you. */
export function defaultRun(v: Pick<DailyCryptView, 'enabled' | 'claimed' | 'twist'>, seen: SeenMap): RunKind {
  const fought = Object.keys(seen).some((k) => k.startsWith('enemy:'));
  return v.enabled && !v.claimed && !v.twist.dark && fought ? 'daily' : 'random';
}

/** THE ELDER CRYPT row on the crypt door question (shown only once the tier is open: shared elders.ts elderTierOpen). */
export const ELDER_TIER_TITLE = 'The Elder crypt';
/** Its one short line on the card. */
export function elderTierShort(): string {
  return `Tougher · ${ELDER_XP_MULT} times the xp`;
}
