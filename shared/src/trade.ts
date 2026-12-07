// TRADE WINDOW (owner 1 Dec night, docs/PLAN-TRADE.md): the pure rules of a two-player trade like Growtopia / Pixel Worlds, our own way.
// request -> open -> both offer -> each LOCKS -> countdown -> confirm -> both ACCEPT -> done -> applyTrade swaps in ONE change per side.
// Any offer change unlocks both and restarts the wait; cancel any time before done. No gems or gold in v1 (owner).
// Pure: time comes in as `at`; nothing here sends or stores anything. The server (P5) runs the same functions and writes both
// ledgers in one SQLite transaction; until then only the debug test partner (client/src/three/game/trade3d.ts) uses them.
import {
  TRADE_COUNTDOWN_MS,
  TRADE_DAILY_MAX,
  TRADE_GAP_WARN_MIN,
  TRADE_GAP_WARN_RATIO,
  TRADE_IDLE_MS,
  TRADE_LEGENDARY_ENABLED,
  TRADE_NEW_ACCOUNT_MS,
  TRADE_RELOCK_MS,
  TRADE_REQUEST_TTL_MS,
  TRADE_SLOTS,
} from './config.ts';
import { getClothing } from './clothing.ts';
import { getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { applyChange, type Change } from './ledger.ts';
import { getMaterialType, isMaterialId } from './materials.ts';
import { bagSlotsOf, bonusesOf } from './skillRules.ts';
import type { Icon } from './icons.ts';
import type { MaterialId, Rank } from './types.ts';
import { clothingCount, freeCopies } from './wardrobe.ts';

/** One line of an offer: a stack of a material, spare copies of one clothing piece, or one furniture piece (by uid). */
export type TradeLine =
  | { kind: 'material'; id: MaterialId; qty: number }
  | { kind: 'clothing'; id: string; qty: number }
  | { kind: 'furniture'; uid: number; typeId: string };

export type TradePhase = 'request' | 'open' | 'countdown' | 'confirm' | 'done' | 'cancelled';
export type TradeCancelReason = 'declined' | 'cancelled' | 'expired' | 'idle';

export interface TradeSide {
  playerId: number;
  offer: TradeLine[];
  locked: boolean;
  accepted: boolean;
}

/** What the last offer edit changed (the other side sees it highlighted; look-alikes get a warning). */
export interface TradeEdit {
  side: 0 | 1;
  at: number;
  added: TradeLine[];
  removed: TradeLine[];
}

export interface TradeSession {
  id: number;
  phase: TradePhase;
  /** sides[0] asked for the trade, sides[1] was asked. */
  sides: [TradeSide, TradeSide];
  openedAt: number;
  /** The last action of any kind (idle close). */
  lastActionAt: number;
  /** The last offer edit (no lock before editedAt + TRADE_RELOCK_MS). */
  editedAt: number;
  /** Set while both are locked: Accept opens at this time. */
  countdownEndsAt: number | null;
  /** True once anyone has locked in this session: from then on a look-alike swap is refused. */
  everLocked: boolean;
  /** Counts every change of state (the UI and the server compare it: an accept is for ONE exact version). */
  version: number;
  lastEdit: TradeEdit | null;
  cancelReason?: TradeCancelReason;
}

export type TradeAction =
  | { t: 'accept_request'; by: number }
  | { t: 'decline'; by: number }
  | { t: 'cancel'; by: number }
  | { t: 'set_offer'; by: number; offer: readonly TradeLine[] }
  | { t: 'lock'; by: number }
  | { t: 'unlock'; by: number }
  | { t: 'accept'; by: number };

export type TradeError =
  | 'not_in_trade'
  | 'wrong_phase'
  | 'not_yours'
  | 'too_soon'
  | 'empty'
  | 'countdown'
  | 'lookalike'
  | 'bad_offer';

export type TradeResult = { ok: true; session: TradeSession } | { ok: false; error: TradeError };

const LIVE: readonly TradePhase[] = ['open', 'countdown', 'confirm'];

/** A new trade request from one player to another. */
export function requestTrade(id: number, from: number, to: number, at: number): TradeSession {
  const side = (playerId: number): TradeSide => ({ playerId, offer: [], locked: false, accepted: false });
  return { id, phase: 'request', sides: [side(from), side(to)], openedAt: at, lastActionAt: at, editedAt: at, countdownEndsAt: null, everLocked: false, version: 0, lastEdit: null };
}

/** Which side a player is (0 or 1), or -1. */
export function sideOf(s: TradeSession, playerId: number): 0 | 1 | -1 {
  return s.sides[0].playerId === playerId ? 0 : s.sides[1].playerId === playerId ? 1 : -1;
}

/** The time rules: a request expires, an idle window closes, a finished countdown opens Accept. Call before every action and on a timer. */
export function tickTrade(s: TradeSession, at: number): TradeSession {
  if (s.phase === 'request' && at - s.openedAt >= TRADE_REQUEST_TTL_MS) return { ...s, phase: 'cancelled', cancelReason: 'expired', version: s.version + 1 };
  if (LIVE.includes(s.phase) && at - s.lastActionAt >= TRADE_IDLE_MS) return { ...s, phase: 'cancelled', cancelReason: 'idle', version: s.version + 1 };
  if (s.phase === 'countdown' && s.countdownEndsAt !== null && at >= s.countdownEndsAt) return { ...s, phase: 'confirm', version: s.version + 1 };
  return s;
}

const lineKey = (l: TradeLine): string => (l.kind === 'furniture' ? `f:${l.uid}` : `${l.kind === 'material' ? 'm' : 'c'}:${l.id}`);

/**
 * The offer in one fixed form: stacks of the same material or clothing merged, sorted (materials, clothing, furniture). Null when it is
 * malformed: a quantity that is not a positive whole number, a furniture uid twice, or more than TRADE_SLOTS lines.
 */
export function normalizeOffer(offer: readonly TradeLine[]): TradeLine[] | null {
  const by = new Map<string, TradeLine>();
  for (const l of offer) {
    if (l.kind !== 'furniture' && (!Number.isInteger(l.qty) || l.qty <= 0)) return null;
    if (l.kind === 'furniture' && !Number.isInteger(l.uid)) return null;
    const k = lineKey(l);
    const had = by.get(k);
    if (had && l.kind === 'furniture') return null;
    if (had && had.kind !== 'furniture' && l.kind !== 'furniture') by.set(k, { ...had, qty: had.qty + l.qty } as TradeLine);
    else by.set(k, { ...l });
  }
  if (by.size > TRADE_SLOTS) return null;
  const order = { material: 0, clothing: 1, furniture: 2 } as const;
  return [...by.values()].sort((a, b) => order[a.kind] - order[b.kind] || lineKey(a).localeCompare(lineKey(b)));
}

const sameOffer = (a: readonly TradeLine[], b: readonly TradeLine[]): boolean => JSON.stringify(a) === JSON.stringify(b);

/** What changed between two normalized offers: lines (or the part of a stack) added and removed. */
export function offerDiff(before: readonly TradeLine[], after: readonly TradeLine[]): { added: TradeLine[]; removed: TradeLine[] } {
  const qty = (l: TradeLine): number => (l.kind === 'furniture' ? 1 : l.qty);
  const map = (o: readonly TradeLine[]) => new Map(o.map((l) => [lineKey(l), l] as const));
  const b = map(before);
  const a = map(after);
  const part = (l: TradeLine, n: number): TradeLine => (l.kind === 'furniture' ? l : ({ ...l, qty: n } as TradeLine));
  const added: TradeLine[] = [];
  const removed: TradeLine[] = [];
  for (const [k, l] of a) {
    const d = qty(l) - (b.has(k) ? qty(b.get(k)!) : 0);
    if (d > 0) added.push(part(l, d));
  }
  for (const [k, l] of b) {
    const d = qty(l) - (a.has(k) ? qty(a.get(k)!) : 0);
    if (d > 0) removed.push(part(l, d));
  }
  return { added, removed };
}

/** The item id of a line (material id, clothing id or furniture type id). */
export const lineItemId = (l: TradeLine): string => (l.kind === 'furniture' ? l.typeId : l.id);

/** Name, rank, icon and gem value of a line's item (unknown ids: null). */
export function lineFacts(l: TradeLine): { name: string; rank: Rank; icon: Icon | null; value: number } | null {
  try {
    if (l.kind === 'material') {
      if (!isMaterialId(l.id)) return null;
      const m = getMaterialType(l.id);
      return { name: m.name, rank: m.rank, icon: m.icon, value: m.baseValue * l.qty };
    }
    if (l.kind === 'clothing') {
      const c = getClothing(l.id);
      return c ? { name: c.name, rank: c.rank, icon: c.icon, value: c.baseValue * l.qty } : null;
    }
    const f = getFurnitureType(l.typeId);
    return { name: f.name, rank: f.rank, icon: f.icon ?? null, value: f.baseValue };
  } catch {
    return null;
  }
}

/**
 * Look-alike swaps in one edit (the Habbo trophy scam): an item taken out and a DIFFERENT item put in that shows the same name or the same
 * icon. The same furniture type under another uid is the same thing, not a look-alike.
 */
export function lookalikeSwaps(added: readonly TradeLine[], removed: readonly TradeLine[]): { out: TradeLine; in: TradeLine }[] {
  const pairs: { out: TradeLine; in: TradeLine }[] = [];
  for (const r of removed) {
    const rf = lineFacts(r);
    for (const a of added) {
      if (lineItemId(a) === lineItemId(r)) continue;
      const af = lineFacts(a);
      if (!rf || !af) continue;
      const sameName = rf.name.trim().toLowerCase() === af.name.trim().toLowerCase();
      const sameIcon = rf.icon !== null && af.icon !== null && JSON.stringify(rf.icon) === JSON.stringify(af.icon);
      if (sameName || sameIcon) pairs.push({ out: r, in: a });
    }
  }
  return pairs;
}

const bump = (s: TradeSession, at: number, patch: Partial<TradeSession>): TradeSession => ({ ...s, ...patch, lastActionAt: at, version: s.version + 1 });
const setSides = (s: TradeSession, f: (side: TradeSide, i: 0 | 1) => TradeSide): [TradeSide, TradeSide] => [f(s.sides[0], 0), f(s.sides[1], 1)];
const unlockAll = (s: TradeSession): [TradeSide, TradeSide] => setSides(s, (x) => ({ ...x, locked: false, accepted: false }));

/** The state machine: one action by one player at a time. The time rules (tickTrade) run first. */
export function tradeStep(s0: TradeSession, a: TradeAction, at: number): TradeResult {
  const s = tickTrade(s0, at);
  const me = sideOf(s, a.by);
  if (me === -1) return { ok: false, error: 'not_in_trade' };
  const fail = (error: TradeError): TradeResult => ({ ok: false, error });
  const ok = (session: TradeSession): TradeResult => ({ ok: true, session });
  if (s.phase === 'done' || s.phase === 'cancelled') return fail('wrong_phase');

  switch (a.t) {
    case 'accept_request':
      if (s.phase !== 'request') return fail('wrong_phase');
      if (me !== 1) return fail('not_yours');
      return ok(bump(s, at, { phase: 'open', editedAt: at }));
    case 'decline':
    case 'cancel':
      return ok(bump(s, at, { phase: 'cancelled', cancelReason: s.phase === 'request' && me === 1 ? 'declined' : 'cancelled', countdownEndsAt: null }));
    case 'set_offer': {
      if (!LIVE.includes(s.phase)) return fail('wrong_phase');
      const offer = normalizeOffer(a.offer);
      if (!offer) return fail('bad_offer');
      const before = s.sides[me].offer;
      if (sameOffer(before, offer)) return ok(s);
      const { added, removed } = offerDiff(before, offer);
      if (s.everLocked && lookalikeSwaps(added, removed).length > 0) return fail('lookalike');
      const sides = unlockAll(s);
      sides[me] = { ...sides[me], offer };
      return ok(bump(s, at, { phase: 'open', sides, editedAt: at, countdownEndsAt: null, lastEdit: { side: me, at, added, removed } }));
    }
    case 'lock': {
      if (s.phase !== 'open') return s.sides[me].locked ? ok(s) : fail('wrong_phase');
      if (s.sides[me].locked) return ok(s);
      if (at < s.editedAt + TRADE_RELOCK_MS) return fail('too_soon');
      if (s.sides[0].offer.length === 0 && s.sides[1].offer.length === 0) return fail('empty');
      const sides = setSides(s, (x, i) => (i === me ? { ...x, locked: true } : x));
      const both = sides[0].locked && sides[1].locked;
      return ok(bump(s, at, { sides, everLocked: true, phase: both ? 'countdown' : 'open', countdownEndsAt: both ? at + TRADE_COUNTDOWN_MS : null }));
    }
    case 'unlock':
      if (!LIVE.includes(s.phase)) return fail('wrong_phase');
      if (!s.sides[me].locked) return ok(s);
      return ok(bump(s, at, { sides: setSides(s, (x, i) => ({ ...x, locked: i === me ? false : x.locked, accepted: false })), phase: 'open', countdownEndsAt: null }));
    case 'accept': {
      if (s.phase === 'countdown') return fail('countdown');
      if (s.phase !== 'confirm') return fail('wrong_phase');
      const sides = setSides(s, (x, i) => (i === me ? { ...x, accepted: true } : x));
      return ok(bump(s, at, { sides, phase: sides[0].accepted && sides[1].accepted ? 'done' : 'confirm' }));
    }
  }
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Validation against the real inventories.

/** 'worn' (EI-R1): the last copy of a piece the player wears: "Take it off first". */
export type TradeProblemCode = 'not_owned' | 'untradeable' | 'unknown_item' | 'rank_blocked' | 'bad_offer' | 'bag_full' | 'worn';
export interface TradeProblem {
  code: TradeProblemCode;
  line?: TradeLine;
}

/** Why this line can never be traded (null = it can, given the player has it). noDrop items are bound (claw prizes). */
export function lineBlocked(l: TradeLine): TradeProblemCode | null {
  const f = lineFacts(l);
  if (!f) return 'unknown_item';
  if (l.kind === 'material' && getMaterialType(l.id).noDrop) return 'untradeable';
  if (l.kind === 'furniture' && getFurnitureType(l.typeId).noDrop) return 'untradeable';
  if (!TRADE_LEGENDARY_ENABLED && f.rank === 'legendary') return 'rank_blocked';
  return null;
}

/** Every problem of an offer against the giver's state: unknown, bound or blocked items, and things the giver does not hold in the bag. */
export function validateOffer(state: GameState, offer: readonly TradeLine[]): TradeProblem[] {
  const norm = normalizeOffer(offer);
  if (!norm) return [{ code: 'bad_offer' }];
  const p = state.player;
  const out: TradeProblem[] = [];
  for (const l of norm) {
    const blocked = lineBlocked(l);
    if (blocked) {
      out.push({ code: blocked, line: l });
      continue;
    }
    // EI-R1: every wardrobe copy may go, the first one too, except the copy the player wears.
    if (l.kind === 'clothing' && freeCopies(p, state.look, l.id) < l.qty) {
      out.push({ code: clothingCount(p, l.id) >= l.qty ? 'worn' : 'not_owned', line: l });
      continue;
    }
    const has =
      l.kind === 'material'
        ? (p.materials[l.id] ?? 0) >= l.qty
        : l.kind === 'clothing'
          ? true
          : state.items.some((i) => i.uid === l.uid && i.typeId === l.typeId && i.roomId === null && i.ownerId === p.id);
    if (!has) out.push({ code: 'not_owned', line: l });
  }
  return out;
}

/** The receiver's bag must hold the new material kinds (the materials tab has bagSlotsOf slots; stacks of kinds it holds always fit). */
export function canReceive(state: GameState, incoming: readonly TradeLine[], outgoing: readonly TradeLine[] = []): boolean {
  const m = { ...state.player.materials };
  for (const l of outgoing) if (l.kind === 'material') m[l.id] = (m[l.id] ?? 0) - l.qty;
  for (const l of incoming) if (l.kind === 'material') m[l.id] = (m[l.id] ?? 0) + l.qty;
  return Object.values(m).filter((n) => (n ?? 0) > 0).length <= Math.max(bagSlotsOf(bonusesOf(state.player)), Object.values(state.player.materials).filter((n) => (n ?? 0) > 0).length);
}

/** Who may trade at all: the account age (server-supplied) and the finished trades of this UTC day (read from the ledger). */
export type TradeGate = 'new_account' | 'daily_cap' | null;
const DAY_MS = 24 * 60 * 60 * 1000;
export function tradesToday(state: GameState, at: number): number {
  const dayStart = Math.floor(at / DAY_MS) * DAY_MS;
  return state.ledger.filter((e) => e.reason === 'trade' && e.at >= dayStart).length;
}
export function tradeGate(state: GameState, accountCreatedAt: number, at: number): TradeGate {
  if (at - accountCreatedAt < TRADE_NEW_ACCOUNT_MS) return 'new_account';
  if (tradesToday(state, at) >= TRADE_DAILY_MAX) return 'daily_cap';
  return null;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Value gap (a warning, never a block: gifts between friends are allowed).

export function offerValue(offer: readonly TradeLine[]): number {
  return offer.reduce((sum, l) => sum + (lineFacts(l)?.value ?? 0), 0);
}

export type ValueGap = 'none' | 'big' | 'gift';
/** 'gift' = one side gives nothing; 'big' = one side worth TRADE_GAP_WARN_RATIO x the other and TRADE_GAP_WARN_MIN gems apart. */
export function valueGap(mine: readonly TradeLine[], theirs: readonly TradeLine[]): { mine: number; theirs: number; gap: ValueGap } {
  const a = offerValue(mine);
  const b = offerValue(theirs);
  const hi = Math.max(a, b);
  const lo = Math.min(a, b);
  const gap: ValueGap =
    (mine.length === 0) !== (theirs.length === 0) ? 'gift' : hi - lo >= TRADE_GAP_WARN_MIN && hi >= lo * TRADE_GAP_WARN_RATIO ? 'big' : 'none';
  return { mine: a, theirs: b, gap };
}

// ---------------------------------------------------------------------------------------------------------------------------------
// The swap.

function changeFor(give: readonly TradeLine[], get: readonly TradeLine[], tradeId: number, other: number): Change {
  const materials: Partial<Record<MaterialId, number>> = {};
  for (const l of give) if (l.kind === 'material') materials[l.id] = (materials[l.id] ?? 0) - l.qty;
  for (const l of get) if (l.kind === 'material') materials[l.id] = (materials[l.id] ?? 0) + l.qty;
  for (const k of Object.keys(materials) as MaterialId[]) if (materials[k] === 0) delete materials[k];
  const removeClothing: Record<string, number> = {};
  for (const l of give) if (l.kind === 'clothing') removeClothing[l.id] = (removeClothing[l.id] ?? 0) + l.qty;
  const addClothing = get.flatMap((l) => (l.kind === 'clothing' ? Array<string>(l.qty).fill(l.id) : []));
  return {
    reason: 'trade',
    ...(Object.keys(materials).length > 0 ? { materials } : {}),
    removeFurniture: give.flatMap((l) => (l.kind === 'furniture' ? [l.uid] : [])),
    addFurniture: get.flatMap((l) => (l.kind === 'furniture' ? [l.typeId] : [])),
    ...(addClothing.length > 0 ? { addClothing } : {}),
    ...(Object.keys(removeClothing).length > 0 ? { removeClothing } : {}),
    note: `trade ${tradeId} with player ${other}`,
  };
}

/**
 * The swap of a finished trade (phase 'done'): both offers checked again against both states, then ONE applyChange per side with the
 * 'trade' reason. Null when anything does not fit (the server then cancels the trade; nothing moved). `a` and `b` are the states of
 * sides[0] and sides[1]. A received furniture piece gets a new uid in the receiver's state.
 */
export function applyTrade(a: GameState, b: GameState, s: TradeSession, at: number): { a: GameState; b: GameState } | null {
  if (s.phase !== 'done') return null;
  const [sa, sb] = s.sides;
  if (a.player.id !== sa.playerId || b.player.id !== sb.playerId || sa.playerId === sb.playerId) return null;
  if (!sa.locked || !sb.locked || !sa.accepted || !sb.accepted) return null;
  if (validateOffer(a, sa.offer).length > 0 || validateOffer(b, sb.offer).length > 0) return null;
  if (!canReceive(a, sb.offer, sa.offer) || !canReceive(b, sa.offer, sb.offer)) return null;
  const na = applyChange(a, changeFor(sa.offer, sb.offer, s.id, sb.playerId), at);
  const nb = applyChange(b, changeFor(sb.offer, sa.offer, s.id, sa.playerId), at);
  if (!na || !nb) return null;
  return { a: na, b: nb };
}
