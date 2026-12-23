// BIG-TAV-2 REGULARS FROM THE OTHER WORLDS, slice 1 (coder 19 Dec; ROADMAP BIG-TAV-2, IDEAS B1). The four place regulars (D10: Brannoc
// of the mine, Nell of the lake, Odo of the crypt, Fenna of the garden) send you OUTWARD: sitting down, a regular who knows you names ONE
// thing from today's real world (today's mine seam, Today's crypt, what the tide washes up on South Beach, what grows on your land) and
// asks you to bring one back. When they sit down again and your bag holds it, they say a warm line; they only LOOK at it (nothing leaves
// the bag). The first thing ever brought back to each of them gives a small thank-you once (a few common materials, ledger 'keepsake',
// no xp, never gems or gold). No counter, no timer, nothing expires: an unanswered ask quietly gives way to the next day's ask.
// State = Player.seen only (no SAVE bump): 'world_ask:<regular>:<item>' (at most ONE per regular; count 1 = open, 0 = answered;
// firstSeenAt = when asked or answered, so one moment a UTC day) and
// 'world_thanks:<regular>' (count = things brought back). Pure: time is passed in, no rng (the visit count picks the line).
import data from '../data/regularWorldAsks.json';
import { REGULAR_WORLD_ASK_MIN_VISITS } from './config.ts';
import { cravings, weekIndexOf } from './cravings.ts';
import { DAILY_CRYPT_ENABLED } from './config/dailyCrypt.ts';
import { dailyCryptDay, dailyTwist } from './dungeon/dailyTwists.ts';
import { seamAt } from './dungeon/mineSeam.ts';
import { BEACH_FINDS } from './beach.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { FIXED_FOOD_TYPES, getMaterialType, materialGroup } from './materials.ts';
import { utcDay } from './realm/dailyFinds.ts';
import { plinthRemark } from './regularRemark.ts';
import { regularVisits, type Regular } from './regulars.ts';
import { addSeen } from './seen.ts';
import { seedProduct } from './seeds.ts';
import { unlocked, type StageId } from './staging.ts';
import type { MaterialId, SeenMap, SeedId } from './types.ts';

interface AskData {
  ask: string[];
  thanks: string[];
  already: string;
  gift: Partial<Record<MaterialId, number>>;
  giftLine: string;
}

const D = data as unknown as { asks: Record<string, AskData>; things: Record<string, string> };

/** The regulars who give world asks (data keys). */
export const WORLD_ASK_REGULARS: readonly string[] = Object.keys(D.asks);

export interface WorldAsk {
  /** The thing to bring back (a bag material). */
  item: MaterialId;
  /** The ask line, filled. */
  text: string;
  /** The fills, kept for the thanks line. */
  fill: Record<string, string>;
}

export const worldAskPrefix = (regularId: string): string => `world_ask:${regularId}:`;
export const worldThanksKey = (regularId: string): string => `world_thanks:${regularId}`;

const fillIn = (line: string, fill: Record<string, string>): string => line.replace(/\{(\w+)\}/g, (m, k: string) => fill[k] ?? m);
const lower = (id: string): string => getMaterialType(id as MaterialId).name.toLowerCase();
const pick = <T>(list: readonly T[], n: number): T => list[Math.abs(Math.floor(n)) % list.length]!;

/** The food crop a land plant grows, or null. */
function cropOfSeed(seed: SeedId): MaterialId | null {
  try {
    const id = seedProduct(seed);
    return materialGroup(id) === 'crop' ? (id as MaterialId) : null;
  } catch {
    return null;
  }
}

/** Fenna's crop: the food crop on your land that ripens soonest (still growing), else the crop of this week's craved dish, else turnip. */
export function gardenCrop(state: Pick<GameState, 'realm'> & Partial<Pick<GameState, 'player'>>, at: number): { crop: MaterialId; growing: boolean; dish: string } {
  const dish = FIXED_FOOD_TYPES.find((f) => f.id === cravings(weekIndexOf(at), state.player).dish);
  const plants = Object.values(state.realm?.plants ?? {})
    .filter((p) => p.readyAt > at && !p.with)
    .sort((a, b) => a.readyAt - b.readyAt);
  for (const p of plants) {
    const crop = cropOfSeed(p.seed);
    if (crop) return { crop, growing: true, dish: dish?.name ?? '' };
  }
  const fromDish = dish ? (Object.keys(dish.inputs).find((id) => materialGroup(id) === 'crop') as MaterialId | undefined) : undefined;
  return { crop: fromDish ?? ('turnip' as MaterialId), growing: false, dish: dish?.name ?? 'Roasted turnip' };
}

/** Today's ask of this regular (null = not a place regular, its place is not open yet, or the day has nothing to name). */
export function worldAskOf(state: Pick<GameState, 'realm'> & Partial<Pick<GameState, 'player'>>, reg: Pick<Regular, 'id'>, at: number, open: readonly StageId[], visits: number): WorldAsk | null {
  const d = D.asks[reg.id];
  if (!d) return null;
  const day = utcDay(at);
  if (reg.id === 'brannoc_flint') {
    const seam = open.includes('mine') ? seamAt(at) : null;
    if (!seam) return null;
    const item = `${seam.kind}_ore` as MaterialId;
    const fill = { ore: seam.kind, depth: String(seam.depth), item: lower(item) };
    return { item, text: fillIn(pick(d.ask, visits), fill), fill };
  }
  if (reg.id === 'nell_brackwater') {
    const item = pick(BEACH_FINDS, day) as MaterialId;
    const fill = { thing: D.things[item] ?? lower(item) };
    return { item, text: fillIn(pick(d.ask, visits), fill), fill };
  }
  if (reg.id === 'odo_lantry') {
    if (!open.includes('crypt') || !DAILY_CRYPT_ENABLED) return null;
    const fill = { twist: dailyTwist(dailyCryptDay(at)).name.toLowerCase() };
    return { item: 'crypt_shard' as MaterialId, text: fillIn(pick(d.ask, visits), fill), fill };
  }
  if (reg.id === 'fenna_dibble') {
    if (!open.includes('land')) return null;
    const g = gardenCrop(state, at);
    const fill = { crop: lower(g.crop), dish: g.dish };
    return { item: g.crop, text: fillIn(d.ask[g.growing ? 0 : 1]!, fill), fill };
  }
  return null;
}

/** The last ask of a regular (at most one key per regular): the item, when, and whether it is still open (count 1) or answered (count 0). */
export function lastAsk(seen: SeenMap, regularId: string): { key: string; item: MaterialId; at: number; open: boolean } | null {
  const pre = worldAskPrefix(regularId);
  for (const [key, e] of Object.entries(seen)) if (key.startsWith(pre)) return { key, item: key.slice(pre.length) as MaterialId, at: e.firstSeenAt, open: e.count > 0 };
  return null;
}

/** The open ask of a regular (null = none). */
export function pendingAsk(seen: SeenMap, regularId: string): { key: string; item: MaterialId; at: number } | null {
  const a = lastAsk(seen, regularId);
  return a?.open ? a : null;
}

const withoutKey = (seen: SeenMap, key: string): SeenMap => {
  const { [key]: _gone, ...rest } = seen;
  return rest;
};

/** The ask key marked answered (count 0) at `at`: no second ask or thanks on the same UTC day. */
const answered = (seen: SeenMap, regularId: string, item: MaterialId, at: number): SeenMap => {
  const prev = lastAsk(seen, regularId);
  const base = prev ? withoutKey(seen, prev.key) : seen;
  return { ...base, [`${worldAskPrefix(regularId)}${item}`]: { count: 0, firstSeenAt: at } };
};

/** The thanks: count it, give the once-only gift on the first, and say the warm line (+ the gift line). */
function thank(state: GameState, reg: Pick<Regular, 'id'>, item: MaterialId, lead: string | null, at: number): { state: GameState; text: string } {
  const d = D.asks[reg.id]!;
  const before = state.player.seen[worldThanksKey(reg.id)]?.count ?? 0;
  let s: GameState = { ...state, player: { ...state.player, seen: addSeen(state.player.seen, worldThanksKey(reg.id), 1, at) } };
  let giftLine: string | null = null;
  if (before === 0) {
    const given = applyChange(s, { reason: 'keepsake', materials: d.gift, note: `world_ask ${reg.id}` }, at);
    if (given) {
      s = given;
      giftLine = d.giftLine;
    }
  }
  const fill = { item: lower(item), thing: D.things[item] ?? lower(item), crop: lower(item) };
  const warm = lead ? fillIn(d.already, fill) : fillIn(pick(d.thanks, before), fill);
  return { state: s, text: [lead, warm, giftLine].filter(Boolean).join(' ') };
}

/** Last chance to speak at the table. A request or thanks has priority over the jewel on display. */
export function worldAskStep(state: GameState, reg: Pick<Regular, 'id'>, at: number, open: readonly StageId[] = unlocked(state)): { state: GameState; text: string } | null {
  const visits = regularVisits(state.player.seen, reg.id);
  return askOrThank(state, reg, at, open, visits) ?? plinthRemark(state, reg.id, visits, at);
}

/**
 * The world-ask moment of a place regular sitting down (call only while the player is here). In order: a thing asked for earlier is in
 * the bag = the warm line (nothing leaves the bag); else, once per UTC day from REGULAR_WORLD_ASK_MIN_VISITS visits, today's ask (it
 * replaces an older open one); when the bag already holds today's thing, the ask and the warm line together. Null = nothing to say.
 */
function askOrThank(state: GameState, reg: Pick<Regular, 'id'>, at: number, open: readonly StageId[], visits: number): { state: GameState; text: string } | null {
  if (!D.asks[reg.id]) return null;
  const seen = state.player.seen;
  if (visits < REGULAR_WORLD_ASK_MIN_VISITS) return null;
  const has = (item: MaterialId): boolean => (state.player.materials[item] ?? 0) > 0;
  const last = lastAsk(seen, reg.id);
  if (last?.open && has(last.item)) return thank({ ...state, player: { ...state.player, seen: answered(seen, reg.id, last.item, at) } }, reg, last.item, null, at);
  if (last && utcDay(last.at) === utcDay(at)) return null;
  const today = worldAskOf(state, reg, at, open, visits);
  if (!today) return null;
  if (has(today.item)) return thank({ ...state, player: { ...state.player, seen: answered(seen, reg.id, today.item, at) } }, reg, today.item, today.text, at);
  const base = last ? withoutKey(seen, last.key) : seen;
  const asked = { ...base, [`${worldAskPrefix(reg.id)}${today.item}`]: { count: 1, firstSeenAt: at } };
  return { state: { ...state, player: { ...state.player, seen: asked } }, text: today.text };
}
