// GUEST OF THE EVENING (owner 22 Dec). Each UTC day ONE regular you know has a WISH that leads back from the other places to the tavern:
// a dish made with a caught fish (lake), something from the mine, or a crop from your own land. Hand it over from the bag (it leaves the
// bag, ledger 'keepsake') and they give friendship (EVENING_WISH_POINTS, the same hearts as a request served), so the NEXT STEP OF THEIR
// STORY is told at once when one is due (regularsStory.ts tellStory; the last step gives their keepsake, once); otherwise a small memory
// of theirs (data/eveningGuest.json). Built ON the regulars: the same hearts, story and keepsake; no second friendship, no second keepsake.
// Never gems, gold, renown or items back: no new income, the balance gates are untouched.
// Calm: one wish a day, no timer, no streak; a wish not handed over simply gives way to the next day's. A kind only comes up when its place
// is open (staging.ts: lake / mine / land), and only regulars met EVENING_GUEST_MIN_VISITS times can be the guest.
// State = Player.seen only (no SAVE bump): 'evening_wish:done' (count = wishes ever handed over, firstSeenAt = the last time),
// 'evening_wish:told' (firstSeenAt = when the guest last said the wish at the table), 'regular_evening:<id>' (count = wishes handed to
// that regular). Pure: the time is passed in, no rng (the day number picks).
import data from '../data/eveningGuest.json';
import { EVENING_GUEST_ENABLED, EVENING_GUEST_MIN_VISITS, EVENING_WISH_QTY } from './config.ts';
import { seamAt } from './dungeon/mineSeam.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { FIXED_FOOD_TYPES, getMaterialType, isMaterialId, materialGroup } from './materials.ts';
import { utcDay } from './realm/dailyFinds.ts';
import { eveningsOf, weekdayOf } from './regularEvenings.ts';
import { REGULARS, regularVisits, type Regular } from './regulars.ts';
import { eveningKey, tellStory } from './regularsStory.ts';
import { gardenCrop } from './regularWorldAsk.ts';
import { addSeen } from './seen.ts';
import { unlocked, type StageId } from './staging.ts';
import type { MaterialId, SeenMap } from './types.ts';

export type EveningWishKind = 'fish_dish' | 'mine' | 'crop';

interface Lines {
  wish: Record<EveningWishKind, string[]>;
  thanks: Record<EveningWishKind, string[]>;
  where: Record<EveningWishKind, string>;
  memory: Record<string, string[]>;
}
const D = data as unknown as Lines;

export const EVENING_DONE_KEY = 'evening_wish:done';
export const EVENING_TOLD_KEY = 'evening_wish:told';

/** The stage a wish kind needs (the place its thing comes from). */
export const EVENING_KIND_STAGE: Readonly<Record<EveningWishKind, StageId>> = { fish_dish: 'lake', mine: 'mine', crop: 'land' };

const KINDS: readonly EveningWishKind[] = ['fish_dish', 'mine', 'crop'];
const PLACE_KIND: Readonly<Record<string, EveningWishKind>> = { lake: 'fish_dish', mine: 'mine', garden: 'crop' };

const pick = <T>(list: readonly T[], n: number): T => list[Math.abs(Math.floor(n)) % list.length]!;
const lower = (id: string): string => getMaterialType(id as MaterialId).name.toLowerCase();
const fillIn = (line: string, fill: Record<string, string>): string => line.replace(/\{(\w+)\}/g, (m, k: string) => fill[k] ?? m);

const isFishDish = (id: string): boolean => {
  const f = FIXED_FOOD_TYPES.find((x) => x.id === id);
  return !!f && Object.keys(f.inputs).some((i) => materialGroup(i) === 'fish');
};

/** The common dishes made with a caught fish (the wish list of the lake). */
export const EVENING_FISH_DISHES: readonly MaterialId[] = FIXED_FOOD_TYPES.filter((f) => f.rank === 'common' && isFishDish(f.id)).map((f) => f.id as MaterialId);

/** Wishes handed to this regular so far (friendPoints counts them). */
export function eveningWishes(seen: SeenMap, regularId: string): number {
  return seen[eveningKey(regularId)]?.count ?? 0;
}

/** The kinds this regular can wish for (their own place's kind, else any), limited to open places. */
function kindsOf(r: Regular, open: readonly StageId[]): EveningWishKind[] {
  const own = r.place ? PLACE_KIND[r.place] : undefined;
  return (own ? [own] : KINDS).filter((k) => open.includes(EVENING_KIND_STAGE[k]));
}

/** The thing a kind asks for today. */
function wishItem(state: Pick<GameState, 'realm'>, r: Regular, kind: EveningWishKind, at: number): MaterialId {
  if (kind === 'fish_dish') return isFishDish(r.favourite) ? (r.favourite as MaterialId) : pick(EVENING_FISH_DISHES, utcDay(at));
  if (kind === 'mine') {
    // Today's seam when plain tools can dig it (mithril needs the steel pickaxe), else copper.
    const seam = seamAt(at);
    const ore = seam && seam.kind !== 'mithril' ? `${seam.kind}_ore` : 'copper_ore';
    return (isMaterialId(ore) ? ore : 'copper_ore') as MaterialId;
  }
  return gardenCrop(state, at).crop;
}

export interface EveningGuest {
  regular: Regular;
  kind: EveningWishKind;
  item: MaterialId;
  qty: number;
  /** The wish in their words. */
  text: string;
  /** Short hint for the card: where the thing comes from. */
  where: string;
  /** Handed over today already. */
  done: boolean;
}

/** True when a wish was handed over on the UTC day of `at`. */
export function eveningDone(seen: SeenMap, at: number): boolean {
  const e = seen[EVENING_DONE_KEY];
  return !!e && e.count > 0 && utcDay(e.firstSeenAt) === utcDay(at);
}

/**
 * The guest of the evening of the UTC day of `at`, or null (kill switch, nobody known well enough, or none of the three places open).
 * The same all day: regulars whose evening it is come first; the day number picks among them, and the kind when they have a choice.
 */
export function eveningGuest(
  state: Pick<GameState, 'player' | 'realm'> & Partial<GameState>, at: number, open: readonly StageId[] = unlocked(state as GameState), enabled: boolean = EVENING_GUEST_ENABLED,
): EveningGuest | null {
  if (!enabled) return null;
  const seen = state.player.seen;
  const known = REGULARS.filter((r) => (r.story?.length ?? 0) > 0 && regularVisits(seen, r.id) >= EVENING_GUEST_MIN_VISITS && kindsOf(r, open).length > 0);
  if (known.length === 0) return null;
  const day = utcDay(at);
  const weekday = weekdayOf(at);
  const tonight = known.filter((r) => eveningsOf(r).includes(weekday));
  const regular = pick(tonight.length > 0 ? tonight : known, day);
  const kind = pick(kindsOf(regular, open), day + REGULARS.indexOf(regular));
  const item = wishItem(state, regular, kind, at);
  const qty = EVENING_WISH_QTY[kind];
  const fill = { item: lower(item), qty: String(qty) };
  return { regular, kind, item, qty, text: fillIn(pick(D.wish[kind], day), fill), where: D.where[kind], done: eveningDone(seen, at) };
}

/**
 * Sitting down (call only while the player is here): the guest of the evening says the wish, once a UTC day and never after it was
 * handed over. Null = this regular is not tonight's guest or already said it.
 */
export function eveningWishLine(state: GameState, reg: Pick<Regular, 'id'>, at: number, open: readonly StageId[] = unlocked(state)): { state: GameState; text: string } | null {
  const told = state.player.seen[EVENING_TOLD_KEY];
  if (told && utcDay(told.firstSeenAt) === utcDay(at)) return null;
  const g = eveningGuest(state, at, open);
  if (!g || g.done || g.regular.id !== reg.id) return null;
  const seen: SeenMap = { ...state.player.seen, [EVENING_TOLD_KEY]: { count: (told?.count ?? 0) + 1, firstSeenAt: at } };
  return { state: { ...state, player: { ...state.player, seen } }, text: g.text };
}

export type EveningRefusal = 'none' | 'done' | 'short';

export interface EveningGift {
  regularId: string;
  item: MaterialId;
  qty: number;
  /** Their thanks. */
  thanks: string;
  /** The bit of their story: the next story step when one is due, else a small memory. */
  story: string;
  /** The story step told (1-based), or null when it was a memory. */
  step: number | null;
  /** Their keepsake (furniture id) when the last story step was told now. */
  keepsake: string | null;
}

/** Why the wish cannot be handed over now (null = it can). */
export function eveningRefusal(state: GameState, at: number, open: readonly StageId[] = unlocked(state)): EveningRefusal | null {
  const g = eveningGuest(state, at, open);
  if (!g) return 'none';
  if (g.done) return 'done';
  return (state.player.materials[g.item] ?? 0) < g.qty ? 'short' : null;
}

/** Hands the wish over from the bag: the things leave (ledger 'keepsake'), friendship grows, a story step or a memory is told. */
export function giveEveningWish(state: GameState, at: number, open: readonly StageId[] = unlocked(state)): ({ state: GameState } & EveningGift) | { refused: EveningRefusal } {
  const why = eveningRefusal(state, at, open);
  if (why) return { refused: why };
  const g = eveningGuest(state, at, open)!;
  const id = g.regular.id;
  const paid = applyChange(state, { reason: 'keepsake', materials: { [g.item]: -g.qty }, note: `evening_wish ${id} ${g.qty} ${g.item}` }, at);
  if (!paid) return { refused: 'short' };
  const before = eveningWishes(paid.player.seen, id);
  const total = paid.player.seen[EVENING_DONE_KEY]?.count ?? 0;
  const seen: SeenMap = { ...addSeen(paid.player.seen, eveningKey(id), 1, at), [EVENING_DONE_KEY]: { count: total + 1, firstSeenAt: at } };
  let s: GameState = { ...paid, player: { ...paid.player, seen } };
  const thanks = fillIn(pick(D.thanks[g.kind], before), { item: lower(g.item), qty: String(g.qty) });
  const told = tellStory(s, g.regular, at);
  if (told) s = told.state;
  const story = told ? told.text : pick(D.memory[id] ?? [''], before);
  return { state: s, regularId: id, item: g.item, qty: g.qty, thanks, story, step: told ? told.step : null, keepsake: told ? told.keepsake : null };
}

/** What the card shows. */
export interface EveningGuestView {
  regularId: string;
  name: string;
  kind: EveningWishKind;
  item: MaterialId;
  qty: number;
  /** How many the bag holds now. */
  have: number;
  text: string;
  where: string;
  done: boolean;
}

export function eveningGuestView(state: GameState, at: number, open: readonly StageId[] = unlocked(state)): EveningGuestView | null {
  const g = eveningGuest(state, at, open);
  if (!g) return null;
  return { regularId: g.regular.id, name: g.regular.name, kind: g.kind, item: g.item, qty: g.qty, have: state.player.materials[g.item] ?? 0, text: g.text, where: g.where, done: g.done };
}
