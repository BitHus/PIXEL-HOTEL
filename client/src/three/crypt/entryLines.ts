// The words of the crypt door card (dailyCryptCard.ts) and which run it starts on. Words only; the rules live in shared/.
import { DUNGEON_KEY_COST, cryptTierCleared, cryptTierOpen, getCryptTier, tierPrizeText, type CryptTier, type DailyCryptView, type SeenMap } from '@pixel-hotel/shared';
import { moneyWords } from '../../ui/moneyWord.ts';

export type RunKind = 'random' | 'daily' | 'tier';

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

/** What clearing the tier gives, or that it is done, or what must come first. */
export function tierPrizeLine(t: CryptTier, seen: SeenMap): string {
  if (cryptTierCleared(seen, t.n)) return 'Cleared, prize earned';
  if (!cryptTierOpen(seen, t.n)) return `First clear tier ${getCryptTier(t.n - 1)?.mark ?? ''}`;
  return `Win ${tierPrizeText(t)}`;
}
