// K1 slice 5: THE COMMISSION BOARD (docs/PLAN-TAVERN-DEEP.md slice 5; owner 30 Nov OWNER-DECISIONS Q10 = the recommendation).
// From renown rank COMMISSION_FROM_RANK a board by the tavern door holds COMMISSION_SLOTS requests ("2 root ale", "1 potato stew"): only things
// the player can make from plain crops (no splice-only crop, no fish). No deadline. "Hand in" takes them from the BAG (never off the taps or the
// hatch) and pays ceil(base value x qty x COMMISSION_PAY_MULT) gems (ledger 'commission') + COMMISSION_RENOWN_PER_ITEM renown per item.
// A filled slot gets a new request the NEXT day. At most COMMISSION_HANDINS_PER_DAY hand-ins a day and at most the DAY CAP of gems by player
// level; every request is rolled to fit the cap and never underpays (a hand-in over what is left of today's cap waits for tomorrow).
// The day key ('YYYY-MM-DD', questBoard.ts dayInfo) is passed in; a clock moved back never refills early (the latest day seen counts). Pure.

import { keyTooFarAhead, latestDayKey } from './clockBack.ts';
import { knowsRecipe, type RecipeKnower } from './recipeKnown.ts';
import { carnivalTicketsForCommission } from './carnival.ts';
import {
  CARNIVAL_ENABLED,
  CLAW_TOKENS_COMMISSION,
  COMMISSION_DAY_CAP,
  COMMISSION_FROM_RANK,
  COMMISSION_HANDINS_PER_DAY,
  COMMISSION_PAY_MULT,
  COMMISSION_QTY_MAX,
  COMMISSION_RARE_FROM_LEVEL,
  COMMISSION_RENOWN_PER_ITEM,
  COMMISSION_SLOTS,
} from './config.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { CROP_TYPES, DRINK_TYPES, FIXED_FOOD_TYPES } from './materials.ts';
import { addRenown, renownRankOf } from './renown.ts';
import { addClawTokens } from './claw.ts';
import type { MaterialId, Rng } from './types.ts';

export interface Commission {
  slot: number;
  /** The drink or dish asked for. */
  item: string;
  qty: number;
  /** Gems paid on hand-in (ceil(base value x qty x COMMISSION_PAY_MULT)). */
  gems: number;
  /** Renown given on hand-in. */
  renown: number;
  /** The day key it was handed in (it is replaced the next day). Absent = still open. */
  filledDay?: string;
}

/** Today's commission count: the day key, gems paid and hand-ins done that day. */
export interface CommissionDay {
  key: string;
  gems: number;
  n: number;
}

export const NO_COMMISSION_DAY: CommissionDay = { key: '', gems: 0, n: 0 };

/** The day cap of commission gems for a player level. */
export function commissionDayCap(level: number): number {
  let cap = 0;
  for (const [from, c] of COMMISSION_DAY_CAP) if (level >= from) cap = c;
  return cap;
}

const PLAIN = new Map(CROP_TYPES.filter((c) => !c.spliceOnly).map((c) => [c.id as string, c.rank]));
/** True when every input is a plain crop of the allowed ranks. */
const makeable = (inputs: Partial<Record<string, number>>, rare: boolean): boolean =>
  Object.keys(inputs).every((id) => {
    const r = PLAIN.get(id);
    return r === 'common' || (rare && r === 'rare');
  });

/** What the board may ask for at a player level: plain base drinks and fixed dishes from common plain crops (rare ones from COMMISSION_RARE_FROM_LEVEL), and only what `who` can make. */
export function commissionPool(level: number, who?: RecipeKnower): { id: string; value: number }[] {
  const rare = level >= COMMISSION_RARE_FROM_LEVEL;
  return [
    ...DRINK_TYPES.filter((d) => d.tier === undefined && knowsRecipe(who, d.id) && makeable(d.inputs, rare)).map((d) => ({ id: d.id as string, value: d.baseValue })),
    ...FIXED_FOOD_TYPES.filter((f) => knowsRecipe(who, f.id) && makeable(f.inputs, rare)).map((f) => ({ id: f.id as string, value: f.baseValue })),
  ];
}

/** The pay of a request: ceil(value x qty x COMMISSION_PAY_MULT), so never under value x qty x the multiplier. */
export function commissionPay(value: number, qty: number): number {
  return Math.ceil(Math.round(value * qty * COMMISSION_PAY_MULT * 1000) / 1000);
}

/**
 * Rolls one request for a slot: a thing from the pool whose single pay fits the day cap (not one already on the board, when another fits),
 * 1..COMMISSION_QTY_MAX of it, the quantity lowered until the pay fits the cap. Null when nothing fits.
 */
export function rollCommission(slot: number, level: number, rng: Rng, taken: readonly string[] = [], who?: RecipeKnower): Commission | null {
  const cap = commissionDayCap(level);
  const fits = commissionPool(level, who).filter((p) => commissionPay(p.value, 1) <= cap);
  const fresh = fits.filter((p) => !taken.includes(p.id));
  const pool = fresh.length > 0 ? fresh : fits;
  if (pool.length === 0) return null;
  const p = pool[Math.floor(rng() * pool.length) % pool.length]!;
  let qty = 1 + (Math.floor(rng() * COMMISSION_QTY_MAX) % COMMISSION_QTY_MAX);
  while (qty > 1 && commissionPay(p.value, qty) > cap) qty--;
  return { slot, item: p.id, qty, gems: commissionPay(p.value, qty), renown: COMMISSION_RENOWN_PER_ITEM * qty };
}

/** True when the tavern's renown has opened the board. */
export function commissionsOpen(renown: number | undefined): boolean {
  return renownRankOf(renown ?? 0) >= COMMISSION_FROM_RANK;
}

/** The day that counts: today, or a later day already seen (a clock moved back never refills early or resets the cap; one far ahead was a wrong clock). */
export function commissionDayKey(state: GameState, todayKey: string): string {
  const t = state.tavern;
  return latestDayKey(todayKey, [t.commissionDay?.key, ...(t.commissions ?? []).map((c) => c.filledDay)]);
}

/** Today's count (a new day starts at 0). */
function dayCount(state: GameState, day: string): CommissionDay {
  const cd = state.tavern.commissionDay ?? NO_COMMISSION_DAY;
  return cd.key === day ? cd : { key: day, gems: 0, n: 0 };
}

/**
 * Fills the board: empty slots, and slots handed in on an EARLIER day, get a new request. Nothing before the board is open.
 * Returns the same state when nothing changed.
 */
export function refreshBoard(state: GameState, todayKey: string, rng: Rng): GameState {
  if (!commissionsOpen(state.tavern.renown)) return state;
  const day = commissionDayKey(state, todayKey);
  const old = state.tavern.commissions ?? [];
  const next: Commission[] = [];
  let changed = false;
  for (let slot = 0; slot < COMMISSION_SLOTS; slot++) {
    const c = old.find((x) => x.slot === slot);
    if (c && (c.filledDay === undefined || (c.filledDay >= day && !keyTooFarAhead(c.filledDay, todayKey)))) {
      next.push(c);
      continue;
    }
    const taken = [...old.filter((x) => x.slot !== slot && x.filledDay === undefined).map((x) => x.item), ...next.map((x) => x.item)];
    const r = rollCommission(slot, state.player.level, rng, taken, state.player);
    if (r) next.push(r);
    changed = true;
  }
  return changed ? { ...state, tavern: { ...state.tavern, commissions: next } } : state;
}

export type CommissionRefusal = 'closed' | 'none' | 'filled' | 'short' | 'day_limit' | 'day_cap';

/** Why a slot cannot be handed in now (null = it can). */
export function handInRefusal(state: GameState, slot: number, todayKey: string): CommissionRefusal | null {
  if (!commissionsOpen(state.tavern.renown)) return 'closed';
  const c = (state.tavern.commissions ?? []).find((x) => x.slot === slot);
  if (!c) return 'none';
  if (c.filledDay !== undefined) return 'filled';
  const day = commissionDayKey(state, todayKey);
  const count = dayCount(state, day);
  if (count.n >= COMMISSION_HANDINS_PER_DAY) return 'day_limit';
  if (count.gems + c.gems > commissionDayCap(state.player.level)) return 'day_cap';
  if ((state.player.materials[c.item as MaterialId] ?? 0) < c.qty) return 'short';
  return null;
}

/** Hands one request in: the things leave the bag, the gems come in (ledger 'commission'), renown is added, the slot waits for tomorrow.
 * L14b: with the carnival on (`carnival`), the SAME ledger entry also adds the hand-in's carnival tickets (a bag item; 0 while off). The
 * tickets ride on the board's own day limit (COMMISSION_HANDINS_PER_DAY): no hand-in, no ticket. */
export function handIn(
  state: GameState, slot: number, todayKey: string, at: number, carnival: boolean = CARNIVAL_ENABLED,
): { state: GameState; gems: number; renown: number; item: string; qty: number; tickets: number } | { refused: CommissionRefusal } {
  const why = handInRefusal(state, slot, todayKey);
  if (why) return { refused: why };
  const c = state.tavern.commissions.find((x) => x.slot === slot)!;
  const day = commissionDayKey(state, todayKey);
  const tickets = carnivalTicketsForCommission(carnival);
  const materials = { [c.item]: -c.qty, ...(tickets > 0 ? { carnival_ticket: tickets } : {}) };
  const paid = applyChange(state, { reason: 'commission', gems: c.gems, materials, note: `commission ${c.qty} ${c.item}` }, at);
  if (!paid) return { refused: 'short' };
  const count = dayCount(state, day);
  const commissions = paid.tavern.commissions.map((x) => (x.slot === slot ? { ...x, filledDay: day } : x));
  // F1: every commission handed in earns CLAW_TOKENS_COMMISSION tavern token(s) for the claw.
  const tavern = addClawTokens(addRenown({ ...paid.tavern, commissions, commissionDay: { key: day, gems: count.gems + c.gems, n: count.n + 1 } }, c.renown), CLAW_TOKENS_COMMISSION);
  return { state: { ...paid, tavern }, gems: c.gems, renown: c.renown, item: c.item, qty: c.qty, tickets };
}

/** Hands in every request that can be filled now, slot by slot (short stock or the day cap skip a slot). */
export function handInAll(
  state: GameState, todayKey: string, at: number, carnival: boolean = CARNIVAL_ENABLED,
): { state: GameState; gems: number; renown: number; slots: number[]; tickets: number } {
  let s = state;
  let tickets = 0;
  let gems = 0;
  let renown = 0;
  const slots: number[] = [];
  for (const c of [...(state.tavern.commissions ?? [])].sort((a, b) => a.slot - b.slot)) {
    const r = handIn(s, c.slot, todayKey, at, carnival);
    if ('refused' in r) continue;
    s = r.state;
    tickets += r.tickets;
    gems += r.gems;
    renown += r.renown;
    slots.push(c.slot);
  }
  return { state: s, gems, renown, slots, tickets };
}

/** What the board shows. */
export interface CommissionCard {
  slot: number;
  item: string;
  qty: number;
  gems: number;
  renown: number;
  /** How many the bag holds now. */
  have: number;
  /** Handed in today (a new request comes tomorrow). */
  filled: boolean;
  /** Why it cannot be handed in now, or null. */
  refusal: CommissionRefusal | null;
}

export interface CommissionBoard {
  open: boolean;
  /** The rank that opens the board. */
  fromRank: number;
  cards: CommissionCard[];
  /** Today's cap, what is paid today and the hand-ins left. */
  cap: number;
  paidToday: number;
  handInsLeft: number;
}

export function commissionBoard(state: GameState, todayKey: string): CommissionBoard {
  const open = commissionsOpen(state.tavern.renown);
  const day = commissionDayKey(state, todayKey);
  const count = dayCount(state, day);
  const cards = open
    ? [...(state.tavern.commissions ?? [])]
        .sort((a, b) => a.slot - b.slot)
        .map((c) => ({ slot: c.slot, item: c.item, qty: c.qty, gems: c.gems, renown: c.renown, have: state.player.materials[c.item as MaterialId] ?? 0, filled: c.filledDay !== undefined, refusal: handInRefusal(state, c.slot, todayKey) }))
    : [];
  return { open, fromRank: COMMISSION_FROM_RANK, cards, cap: commissionDayCap(state.player.level), paidToday: count.gems, handInsLeft: Math.max(0, COMMISSION_HANDINS_PER_DAY - count.n) };
}

/** The ids the board wants now (open requests), for the Wanted marks in the Cooking and Brewing panels. */
export function wantedIds(state: GameState): string[] {
  if (!commissionsOpen(state.tavern.renown)) return [];
  return (state.tavern.commissions ?? []).filter((c) => c.filledDay === undefined).map((c) => c.item);
}
