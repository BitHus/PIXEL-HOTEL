// BIG-TAV-2 SHOW ME (coder 20 Dec; docs/RESEARCH-COLLECT-20DEC.md 5, ROADMAP BIG-TAV-2). A place regular who knows you (Brannoc of the
// mine, Nell of the lake, Odo of the crypt, Fenna of the garden) asks, sitting down, to SEE a find of their world: "Show me next time".
// When they sit down again and your bag holds one, they look at your newest find of their world (it stays yours: nothing leaves the
// bag), give a LEAD to the first thing of their world you have never found (where it turns up) and sign your guest book. Words only, in
// the regular's speech bubble: no money, no gift, no timer, no expiry (an open ask waits quietly, never nags), at most one show-me
// moment per regular per UTC day. Speaks only when nothing else was said on that sit (guests.ts, after the world ask).
// State = Player.seen only (no SAVE bump): 'show_me:<regular>' (count 1 = asked and waiting, 0 = shown; firstSeenAt = the last
// moment) and 'guest_book:<regular>' (count = times they looked and signed). Pure: time is passed in, no rng.
import fishData from '../data/fish.json';
import data from '../data/regularShowMe.json';
import { REGULAR_SHOW_ME_MIN_VISITS } from './config.ts';
import type { GameState } from './gameState.ts';
import { CROP_TYPES, getMaterialType, isMaterialId } from './materials.ts';
import { RANKS } from './ranks.ts';
import { utcDay } from './realm/dailyFinds.ts';
import { regularVisits, type Regular } from './regulars.ts';
import { recipeHint, SPECIAL_RECIPES } from './splice.ts';
import { unlocked, type StageId } from './staging.ts';
import type { MaterialId, SeenMap } from './types.ts';

interface ShowMeData {
  place: StageId;
  wants: string;
  ask: string;
  look: string[];
  lead: string;
  allFound: string;
  book: string;
  shelf: string[];
  leads: Record<string, string>;
}

const D = (data as unknown as { regulars: Record<string, ShowMeData> }).regulars;
const FISH_HINTS: Record<string, string> = Object.fromEntries(
  (fishData as unknown as { id: string; hint?: string }[]).filter((f) => f.hint).map((f) => [f.id, f.hint!]),
);

/** The regulars who ask to see a find (data keys). */
export const SHOW_ME_REGULARS: readonly string[] = Object.keys(D);

export const showMeKey = (regularId: string): string => `show_me:${regularId}`;
export const guestBookKey = (regularId: string): string => `guest_book:${regularId}`;

const fillIn = (line: string, fill: Record<string, string>): string => line.replace(/\{(\w+)\}/g, (m, k: string) => fill[k] ?? m);
const nameOf = (id: string): string => getMaterialType(id as MaterialId).name;
const lower = (id: string): string => nameOf(id).toLowerCase();

/** Fenna's lead for a crop: the seed stall when it sells the seed, else one seed of its splice (the Book's own hint), else chests. */
function cropLead(crop: string, seen: SeenMap): string {
  const c = CROP_TYPES.find((x) => x.id === crop);
  if (!c) return '';
  if (c.seedPrice !== null) return `The Seed Barrow on the square sells ${lower(c.seed)}.`;
  const recipe = SPECIAL_RECIPES.find((r) => r.result === c.seed);
  if (recipe) return `Try splicing with ${lower(recipeHint(recipe, seen) ?? recipe.a)}.`;
  return 'Those seeds turn up in chests now and then.';
}

/** Where a regular's shelf item is found (their words), or '' when nothing is known. */
export function showMeLead(regularId: string, item: string, seen: SeenMap = {}): string {
  const d = D[regularId];
  if (!d) return '';
  return d.leads[item] ?? FISH_HINTS[item] ?? (regularId === 'fenna_dibble' ? cropLead(item, seen) : '');
}

/** The first thing of their world you have never found (shelf order = easiest first), or null when you have found them all. */
export function missingFind(regularId: string, seen: SeenMap): string | null {
  return D[regularId]?.shelf.find((id) => seen[id] === undefined) ?? null;
}

/** The find they look at: of their world, in the bag, first found after `since`; the newest found (Player.seen firstSeenAt), then the
 *  higher rank, then shelf order. */
export function findToShow(regularId: string, state: Pick<GameState, 'player'>, since = -1): string | null {
  const d = D[regularId];
  if (!d) return null;
  const { materials, seen } = state.player;
  let best: string | null = null;
  let bestAt = -1;
  let bestRank = -1;
  for (const id of d.shelf) {
    if ((materials[id as MaterialId] ?? 0) <= 0) continue;
    const at = seen[id]?.firstSeenAt ?? 0;
    if (at <= since) continue;
    const rank = RANKS.indexOf(getMaterialType(id as MaterialId).rank);
    if (at > bestAt || (at === bestAt && rank > bestRank)) {
      best = id;
      bestAt = at;
      bestRank = rank;
    }
  }
  return best;
}

/** The Book sheet's facts for a regular: an open ask ('Wants to see') and the guest book signatures. Empty for others. */
export function showMeFacts(seen: SeenMap, regularId: string): { label: string; value: string }[] {
  const d = D[regularId];
  if (!d) return [];
  const out: { label: string; value: string }[] = [];
  if ((seen[showMeKey(regularId)]?.count ?? 0) > 0) out.push({ label: 'Wants to see', value: d.wants });
  const signed = seen[guestBookKey(regularId)]?.count ?? 0;
  if (signed > 0) out.push({ label: 'Guest book', value: signed === 1 ? 'Signed once' : `Signed ${signed} times` });
  return out;
}

/**
 * The show-me moment of a place regular sitting down (call only while the player is here and nothing else was said). Null = say
 * nothing. Once per UTC day per regular, from REGULAR_SHOW_ME_MIN_VISITS visits, their place open: an open ask (or an earlier show)
 * and a find of their world in the bag (after a show: one made since the last moment) = they look, give the lead, sign the guest book;
 * else no open ask = the ask; an open ask without such a find = quiet (the ask waits, never nags).
 */
export function showMeStep(state: GameState, reg: Pick<Regular, 'id'>, at: number, open: readonly StageId[] = unlocked(state)): { state: GameState; text: string } | null {
  const d = D[reg.id];
  if (!d || !open.includes(d.place)) return null;
  const seen = state.player.seen;
  const visits = regularVisits(seen, reg.id);
  if (visits < REGULAR_SHOW_ME_MIN_VISITS) return null;
  const last = seen[showMeKey(reg.id)];
  if (last && utcDay(last.firstSeenAt) === utcDay(at)) return null;
  const asked = (last?.count ?? 0) > 0;
  const signed = seen[guestBookKey(reg.id)]?.count ?? 0;
  // The first ask takes any find. Once they have signed, only a find made SINCE the last moment counts: after a show it is shown at
  // once (no second ask), else the ask comes again and waits for something new (never the same old find twice in a row).
  const have = asked || last ? findToShow(reg.id, state, signed > 0 && last ? last.firstSeenAt : -1) : null;
  const withSeen = (next: SeenMap): GameState => ({ ...state, player: { ...state.player, seen: next } });
  if (have) {
    const missing = missingFind(reg.id, seen);
    const look = fillIn(d.look[signed % d.look.length]!, { have: nameOf(have) });
    const where = missing ? showMeLead(reg.id, missing, seen) : '';
    const lead = missing && where ? fillIn(d.lead, { missing: lower(missing), where }) : missing ? null : d.allFound;
    const next: SeenMap = {
      ...seen,
      [showMeKey(reg.id)]: { count: 0, firstSeenAt: at },
      [guestBookKey(reg.id)]: { count: signed + 1, firstSeenAt: seen[guestBookKey(reg.id)]?.firstSeenAt ?? at },
    };
    return { state: withSeen(next), text: [look, lead, d.book].filter(Boolean).join(' ') };
  }
  if (asked) return null;
  return { state: withSeen({ ...seen, [showMeKey(reg.id)]: { count: 1, firstSeenAt: at } }), text: d.ask };
}

/** True when every shelf id is a known material (data check for the tests). */
export const showMeShelfValid = (regularId: string): boolean => (D[regularId]?.shelf ?? []).every((id) => isMaterialId(id));
