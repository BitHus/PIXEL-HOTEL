// D24 PLAYER TITLES (19 Dec): a title under your name on the player card. DERIVED, read only: every title in shared/data/titles.json
// is earned from what the save already keeps (Player.seen counts such as 'served:<item>', 'elder:<kind>', 'enemy:bone_king',
// 'felled:tree', 'weighin:<week>', fish catches; the Book percent, mine depth, tavern renown rank). No save field, no choice, no
// reward: the card shows the BEST earned title (highest rank, then the first in the data). Names and thresholds: PROPOSAL, OWNER OPEN. Pure.

import titlesData from '../data/titles.json';
import { bookTotal } from './book.ts';
import { FISH_TYPES } from './fish.ts';
import type { GameState } from './gameState.ts';
import { RANKS } from './ranks.ts';
import { renownRankOf } from './renown.ts';
import type { Rank, SeenMap } from './types.ts';

export type TitleRule =
  /** Sum of the seen counts of `keys`, or of every key starting with `prefix`. */
  | { kind: 'seen'; keys?: string[]; prefix?: string; min: number }
  /** Number of seen keys starting with `prefix` whose count is at least 1 (e.g. weigh-in weeks with a mark paid). */
  | { kind: 'weeks'; prefix: string; min: number }
  /** Lake fish caught in total (seen[<fish id>].count). */
  | { kind: 'fish'; min: number }
  /** The Book's total percent. */
  | { kind: 'book'; min: number }
  /** Player.mineDeepest. */
  | { kind: 'mine'; min: number }
  /** Tavern renown rank (renownRankOf). */
  | { kind: 'renown'; min: number }
  /** Player level (LEVEL GIFTS: the four milestone titles 25 / 50 / 75 / 100). */
  | { kind: 'level'; min: number };

export interface PlayerTitle {
  id: string;
  name: string;
  rank: Rank;
  rule: TitleRule;
}

export const TITLES: readonly PlayerTitle[] = (titlesData as { titles: PlayerTitle[] }).titles;
const BY_ID: ReadonlyMap<string, PlayerTitle> = new Map(TITLES.map((t) => [t.id, t]));
const FISH_IDS: readonly string[] = FISH_TYPES.map((f) => f.id);

export const titleById = (id: string): PlayerTitle | undefined => BY_ID.get(id);

const countOf = (seen: SeenMap, key: string): number => {
  const n = seen[key]?.count;
  return typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : 0;
};

/** What the save shows for one rule, as a number to compare with rule.min. */
export function titleProgress(state: GameState, rule: TitleRule): number {
  const p = state.player;
  const seen = p.seen ?? {};
  switch (rule.kind) {
    case 'seen': {
      let n = 0;
      for (const k of rule.keys ?? []) n += countOf(seen, k);
      if (rule.prefix) for (const k of Object.keys(seen)) if (k.startsWith(rule.prefix)) n += countOf(seen, k);
      return n;
    }
    case 'weeks': {
      let n = 0;
      for (const k of Object.keys(seen)) if (k.startsWith(rule.prefix) && countOf(seen, k) >= 1) n += 1;
      return n;
    }
    case 'fish':
      return FISH_IDS.reduce((a, id) => a + countOf(seen, id), 0);
    case 'book':
      return bookTotal(seen, p.splicesFound ?? []).percent;
    case 'level':
      return Number.isFinite(p.level) ? p.level : 0;
    case 'mine':
      return Number.isFinite(p.mineDeepest) ? p.mineDeepest : 0;
    case 'renown': {
      const r = state.tavern?.renown;
      return typeof r === 'number' && Number.isFinite(r) ? renownRankOf(r) : 0;
    }
  }
}

/** Every title the save has earned, in the data's order. */
export function earnedTitles(state: GameState): PlayerTitle[] {
  // The Book total is the only costly rule: worked out once.
  let book: number | null = null;
  return TITLES.filter((t) => {
    if (t.rule.kind === 'book') {
      book ??= titleProgress(state, t.rule);
      return book >= t.rule.min;
    }
    return titleProgress(state, t.rule) >= t.rule.min;
  });
}

/** The title the card shows: highest rank, then the first in the data; null = none earned yet. */
export function bestTitle(state: GameState): PlayerTitle | null {
  let best: PlayerTitle | null = null;
  for (const t of earnedTitles(state)) if (!best || RANKS.indexOf(t.rank) > RANKS.indexOf(best.rank)) best = t;
  return best;
}
