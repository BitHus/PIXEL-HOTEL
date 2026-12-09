// 2.13 RIDDLE ORDERS (GP2, docs/PLAN-NEXT-SLICES.md 5, owner Q30). Pure: no rng, no time.
//
// Now and then (about 1 guest in RIDDLE_EVERY, chosen by the guest id) a seated guest DESCRIBES what they want instead of naming it:
// "Something warm, from the ground, not sweet." The wish is the normal order the price rule chose (same item, same price): the riddle
// only hides it. The clues are the FEWEST tags (data/riddleTags.json + derived ones) that leave the wish the ONLY thing on the menu that
// fits, so a riddle is never ambiguous or unsolvable when it is asked; an answer that needs more than RIDDLE_MAX_CLUES is not riddled.
// The player guesses from the menu (riddleGuess.ts): a guess that fits EVERY clue is a hit (+RIDDLE_TIP_RATE of the price, renown);
// a miss is served at its normal price, nothing is lost and the patience is not shortened.

import data from '../data/riddleTags.json';
import { RIDDLE_EVERY, RIDDLE_MAX_CLUES, RIDDLE_MIN_OFFERS, RIDDLE_TIP_RATE } from './config.ts';
import { getDrinkType, getFoodType, isDrinkId, isFoodId, materialGroup } from './materials.ts';
import { slotOfDish } from './slotRecipes.ts';
import type { MaterialId } from './types.ts';

/** One clue: a tag the wish has (`not` absent) or a tag it does not have (`not: true`). */
export interface RiddleClue {
  tag: string;
  not?: boolean;
}

/** The riddle on a GuestOrder (GuestOrder.riddle). `guess` is set once the player picked; then `hit` says whether it fit every clue. */
export interface Riddle {
  clues: RiddleClue[];
  /** What the guest says (made once, so the chip and the bubble never change). */
  text: string;
  /** The wish (the order's item until a guess replaces it). */
  answer: MaterialId;
  /** The seat comfort gems when they ordered (the house bonus of a guessed item uses the same seat). */
  seat: number;
  guess?: MaterialId;
  hit?: boolean;
  /** The riddle tip inside the order's coins (a hit). */
  tip?: number;
  /** F5-1 THE USUAL (regularsStory.ts): the regular's id when this is "the usual" (no clues, no tip; a miss shows the ticket). */
  usual?: string;
}

interface TagWords {
  yes: string[];
  no: string[];
}

const ORDER: readonly string[] = data.order;
const WORDS = data.words as Record<string, TagWords>;
const STARTS: readonly string[] = data.starts;
const ITEMS = data.items as Record<string, string[]>;
const TEMPLATES = data.templates as Record<string, string[]>;
const CROPS = data.crops as Record<string, string[]>;

const cache = new Map<string, ReadonlySet<string>>();

/** The tags of a drink or dish (data plus derived: drink / dish, aged tiers, spoon for a bowl, lake for fish, the crops' tags). */
export function riddleTagsOf(id: string): ReadonlySet<string> {
  const hit = cache.get(id);
  if (hit) return hit;
  const tags = new Set<string>();
  const inputs: string[] = [];
  if (isDrinkId(id)) {
    const d = getDrinkType(id);
    const base = d.baseId ?? d.id;
    tags.add('drink');
    if (d.tier) tags.add('aged');
    for (const t of ITEMS[base] ?? []) tags.add(t);
    inputs.push(...Object.keys(getDrinkType(base).inputs));
  } else if (isFoodId(id)) {
    const f = getFoodType(id);
    tags.add('dish');
    const slot = slotOfDish(id);
    for (const t of ITEMS[id] ?? (slot ? TEMPLATES[slot.template.id] : undefined) ?? []) tags.add(t);
    if (f.icon.shape === 'bowl') tags.add('spoon');
    inputs.push(...Object.keys(f.inputs));
  }
  for (const i of inputs) {
    for (const t of CROPS[i] ?? []) tags.add(t);
    if (materialGroup(i) === 'fish') tags.add('lake');
  }
  // Only tags with words can be clues.
  for (const t of [...tags]) if (!WORDS[t]) tags.delete(t);
  cache.set(id, tags);
  return tags;
}

/** True when the item fits every clue. */
export function fitsClues(id: string, clues: readonly RiddleClue[]): boolean {
  const tags = riddleTagsOf(id);
  return clues.every((c) => tags.has(c.tag) !== (c.not === true));
}

const keyOf = (id: string): string => [...riddleTagsOf(id)].sort().join(',');

/** At least RIDDLE_MIN_OFFERS different things guests can order now (different tag sets). */
export function canRiddle(offerIds: readonly string[]): boolean {
  return new Set(offerIds.map(keyOf)).size >= RIDDLE_MIN_OFFERS;
}

/**
 * The FEWEST clues (at most RIDDLE_MAX_CLUES, at least one said as a yes) that fit `answer` and no other offer; tags the wish has come
 * first, then tags it lacks, both in data order. Null when no such set exists (another offer has the same tags, or it needs more clues).
 */
export function riddleClues(answer: string, offerIds: readonly string[]): RiddleClue[] | null {
  const others = [...new Set(offerIds)].filter((id) => id !== answer);
  const mine = riddleTagsOf(answer);
  const seen = new Set<string>();
  for (const o of others) for (const t of riddleTagsOf(o)) seen.add(t);
  const yes = ORDER.filter((t) => mine.has(t)).map((tag): RiddleClue => ({ tag }));
  const no = ORDER.filter((t) => !mine.has(t) && seen.has(t)).map((tag): RiddleClue => ({ tag, not: true }));
  const pool = [...yes, ...no];
  const pick: RiddleClue[] = [];
  const search = (from: number, k: number): RiddleClue[] | null => {
    if (pick.length === k) return pick.some((c) => !c.not) && others.every((o) => !fitsClues(o, pick)) ? [...pick] : null;
    for (let i = from; i < pool.length; i++) {
      pick.push(pool[i]!);
      const r = search(i + 1, k);
      pick.pop();
      if (r) return r;
    }
    return null;
  };
  for (let k = 1; k <= RIDDLE_MAX_CLUES; k++) {
    const r = search(0, k);
    if (r) return r;
  }
  return null;
}

/** A small integer hash (no rng: the same guest id always gives the same answer). */
export function riddleHash(n: number): number {
  let x = Math.abs(Math.trunc(n)) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0;
  return (x ^ (x >>> 16)) >>> 0;
}

/** About 1 guest in RIDDLE_EVERY orders with a riddle (by the guest id, independent of the regulars' id rule). */
export function isRiddleGuest(guestId: number): boolean {
  return riddleHash(guestId) % RIDDLE_EVERY === 0;
}

/** What the guest says: "Something warm, from the ground, not sweet." The wording is picked by `seed` (the guest id). */
export function riddleText(clues: readonly RiddleClue[], seed: number): string {
  const h = riddleHash(seed);
  const start = STARTS[h % STARTS.length]!;
  const parts = clues.map((c, i) => {
    const w = WORDS[c.tag]!;
    const list = c.not ? w.no : w.yes;
    return list[(h >>> (4 + i * 3)) % list.length]!;
  });
  return `${start} ${parts.join(', ')}.`;
}

/** The riddle for this wish on this menu, or null (not enough to choose from, or no unique clue set). */
export function makeRiddle(guestId: number, answer: MaterialId, offerIds: readonly string[], seat: number): Riddle | null {
  if (!offerIds.includes(answer) || !canRiddle(offerIds)) return null;
  const clues = riddleClues(answer, offerIds);
  return clues ? { clues, text: riddleText(clues, guestId), answer, seat } : null;
}

/** The tip a solved riddle adds (Q30: +25% of the price, rounded, at least 1). */
export function riddleTip(price: number): number {
  return price > 0 ? Math.max(1, Math.round(price * RIDDLE_TIP_RATE)) : 0;
}

/** The result of a guess: `hit` when it fits every clue, and the tip it adds. */
export function answerRiddle(r: Pick<Riddle, 'clues'>, servedId: string, price: number): { hit: boolean; tipExtra: number } {
  const hit = fitsClues(servedId, r.clues);
  return { hit, tipExtra: hit ? riddleTip(price) : 0 };
}

/** True while an order is a riddle nobody guessed yet: it is not poured, carried or shown as its item until the player guesses. */
export function riddleOpen(order: { riddle?: Riddle } | null | undefined): boolean {
  return order?.riddle !== undefined && order.riddle.guess === undefined;
}
