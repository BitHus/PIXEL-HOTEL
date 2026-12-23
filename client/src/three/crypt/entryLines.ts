// The words of the crypt door card (dailyCryptCard.ts) and which run it starts on. Words only; the rules live in shared/.
import { DUNGEON_KEY_COST, DUNGEON_ROUND, DUNGEON_ROUNDS, ELDER_ENABLED, ELDERS_PER_FLOOR, ELDER_XP_MULT, type DailyCryptView, type SeenMap } from '@pixel-hotel/shared';
import { moneyWords } from '../../ui/moneyWord.ts';

export type RunKind = 'random' | 'daily' | 'elders';

/** The card in one glance: how deep, what you can win, what a fall costs. One picture and one short line each. */
export const CRYPT_ENTRY_LINES: readonly { icon: 'down' | 'win' | 'fall'; text: string }[] = [
  { icon: 'down', text: `${DUNGEON_ROUNDS[DUNGEON_ROUND].maxFloors} floors, a boss at the end.` },
  { icon: 'win', text: `Win ${moneyWords()} and loot from chests.` },
  { icon: 'fall', text: `Fall: lose the bag and half its ${moneyWords()}.` },
];

/** The Enter button carries the price. */
export function enterLabel(free: boolean): string {
  return free ? 'Enter free' : `Enter for ${DUNGEON_KEY_COST} ${moneyWords()}`;
}

/** Today's crypt in one short line: the twist and the prize. */
export function dailyRowLine(v: Pick<DailyCryptView, 'claimed' | 'reward' | 'twist'>): string {
  return `${v.twist.name} · ${v.claimed ? 'shard earned' : `win ${v.reward} shard${v.reward === 1 ? '' : 's'}`}`;
}

/** The run that is picked when the card opens: the plain crypt, or today's crypt for a player who fought there before, while its shard is
 *  still to earn. A dim day is never picked for you. */
export function defaultRun(v: Pick<DailyCryptView, 'enabled' | 'claimed' | 'twist'>, seen: SeenMap): RunKind {
  const fought = Object.keys(seen).some((k) => k.startsWith('enemy:'));
  return v.enabled && !v.claimed && !v.twist.dark && fought ? 'daily' : 'random';
}

/** The crypt entry's elder sentence (null = elders are off). The first floor with an elder, and what it pays. */
export function elderEntryLine(): string | null {
  if (!ELDER_ENABLED) return null;
  const floor = ELDERS_PER_FLOOR.findIndex((n) => n > 0) + 1;
  if (floor <= 0) return null;
  return `Floor ${floor} holds an old Elder with a gold glow: tougher, but worth ${ELDER_XP_MULT} times the xp.`;
}

/** THE ELDER CRYPT row on the crypt door question (shown only once the tier is open: shared elders.ts elderTierOpen). */
export const ELDER_TIER_TITLE = 'The Elder crypt';
export function elderTierLine(): string {
  return `Every old one is an Elder: tougher, each worth ${ELDER_XP_MULT} times the xp and a sure find. For those who felled the Bone King.`;
}
/** Its one short line on the card. */
export function elderTierShort(): string {
  return `Tougher · ${ELDER_XP_MULT} times the xp`;
}
