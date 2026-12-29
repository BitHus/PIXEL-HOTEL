// EV3 EVENT TICKETS + THE MIDWINTER STALL (owner 3 Dec; docs/RESEARCH-EVENTS-3DEC.md CORRECTIONS: the Travellers Rest pattern, recipes pay
// event tickets that are spent at ONE NPC shop on decor). Owner rules: the ticket is a PLAIN BAG ITEM (materials 'midwinter_ticket', no
// wallet field), there is NO visible earn cap; the limit is the stall's small STOCK per player + its prices + a hidden kill switch
// (MIDWINTER_TICKETS_ENABLED) + a gate test (balanceFaucets midwinterTicketGate: tickets never turn into gems or gold).
//   Earn: every order handed over while Midwinter Lights runs pays MIDWINTER_TICKETS_PER_SERVE, a WARM order (riddle tag 'warm') pays
//   MIDWINTER_TICKETS_WARM_BONUS more, and every MIDWINTER_STREAK_EVERY-th serve of a streak (serves at most MIDWINTER_STREAK_GAP_MS
//   apart) pays MIDWINTER_STREAK_BONUS more. All through the ledger (reason 'event').
//   Spend: the event stall (data midwinter.json shop) sells LIMITED decor (furniture/events.json, inCatalog false; owner L4: earned in
//   play, tradeable once trading is live) for tickets only; each row has a per-player stock for the event. Open while the event runs and
//   MIDWINTER_STALL_EXTRA_MS after it (left-over tickets only: nothing is earned in that week).
// Pure: time is passed in. State: GameState.events.midwinter.shop (optional, no SAVE bump).
import {
  MIDWINTER_ENABLED,
  MIDWINTER_STALL_EXTRA_MS,
  MIDWINTER_START_MS,
  MIDWINTER_STREAK_BONUS,
  MIDWINTER_STREAK_EVERY,
  MIDWINTER_STREAK_GAP_MS,
  MIDWINTER_TICKETS_ENABLED,
  MIDWINTER_TICKETS_PER_SERVE,
  MIDWINTER_TICKETS_WARM_BONUS,
  MIDWINTER_WARN_MS,
  midwinterWindow,
} from '../config.ts';
import { getClothing } from '../clothing.ts';
import { getFurnitureType } from '../furniture.ts';
import type { GameState } from '../gameState.ts';
import { applyChange } from '../ledger.ts';
import type { MaterialId, Rank } from '../types.ts';
import { isWarmServe, MIDWINTER, midwinterLabel, midwinterOf, midwinterOpen, midwinterYear, type MidwinterShopProgress } from './midwinter.ts';

export const MIDWINTER_TICKET = MIDWINTER.ticket as MaterialId;

const EMPTY_SHOP: MidwinterShopProgress = { streak: 0, lastAt: 0, earned: 0, bought: {} };

export function midwinterShopOf(state: Pick<GameState, 'events'>, at: number): MidwinterShopProgress {
  return midwinterOf(state, at).shop ?? EMPTY_SHOP;
}

function withShop(state: GameState, shop: MidwinterShopProgress, at: number): GameState {
  const p = midwinterOf(state, at);
  return { ...state, events: { ...state.events, midwinter: { ...p, shop } } };
}

/** True while tickets are EARNED: the event runs and the ticket switch is on. */
export function midwinterTicketsOpen(at: number, force = false): boolean {
  return MIDWINTER_TICKETS_ENABLED && midwinterOpen(at, force);
}

/** True while the stall TRADES: as long as tickets are earned, and the left-over week after the event. Both kill switches shut it. */
export function midwinterStallOpen(at: number, force = false): boolean {
  if (midwinterTicketsOpen(at, force)) return true;
  return MIDWINTER_ENABLED && MIDWINTER_TICKETS_ENABLED && at >= MIDWINTER_START_MS && at < stallEndMs(at);
}

/** The first ms the stall is shut in the event year of `at`. */
const stallEndMs = (at: number): number => midwinterWindow(midwinterYear(at)).endMs + MIDWINTER_STALL_EXTRA_MS;

/** Tickets one serve pays, given the streak count AFTER it (pure maths, no state). */
export function ticketsForServe(item: string, streakAfter: number): number {
  const warm = isWarmServe(item) ? MIDWINTER_TICKETS_WARM_BONUS : 0;
  const streak = streakAfter > 0 && streakAfter % MIDWINTER_STREAK_EVERY === 0 ? MIDWINTER_STREAK_BONUS : 0;
  return MIDWINTER_TICKETS_PER_SERVE + warm + streak;
}

/**
 * An order was handed to a guest: while the event runs, pay its tickets into the bag (ledger 'event') and move the streak on. Returns the
 * state unchanged (and 0) outside the event or with the switch off.
 */
export function earnMidwinterTickets(state: GameState, item: string, at: number, force = false): { state: GameState; tickets: number; streak: number } {
  if (!midwinterTicketsOpen(at, force)) return { state, tickets: 0, streak: 0 };
  const shop = midwinterShopOf(state, at);
  const streak = shop.streak > 0 && at - shop.lastAt <= MIDWINTER_STREAK_GAP_MS ? shop.streak + 1 : 1;
  const n = ticketsForServe(item, streak);
  const paid = applyChange(state, { reason: 'event', materials: { [MIDWINTER_TICKET]: n } as Partial<Record<MaterialId, number>>, note: `${MIDWINTER.id}:tickets` }, at);
  if (!paid) return { state, tickets: 0, streak: shop.streak };
  return { state: withShop(paid, { ...shop, streak, lastAt: at, earned: shop.earned + n }, at), tickets: n, streak };
}

export interface MidwinterStallRow {
  id: string;
  /** EI-A3: 'clothing' = a wardrobe piece (the fur mantle), else a decor piece for the bag. */
  kind: 'furniture' | 'clothing';
  name: string;
  rank: Rank;
  price: number;
  stock: number;
  bought: number;
  /** stock - bought. */
  left: number;
  canBuy: boolean;
}

export interface MidwinterStallView {
  open: boolean;
  /** Serving pays tickets now (false in the left-over week). */
  earning: boolean;
  /** The left-over week, and this player still has tickets in the bag. */
  leftover: boolean;
  /** The first ms the stall is shut (real clock). */
  endMs: number;
  /** The left-over week ends within MIDWINTER_WARN_MS. */
  endsSoon: boolean;
  seller: { name: string; role: string; line: string };
  /** "Midwinter Lights 2026": the line on every limited piece. */
  label: string;
  /** Tickets in the bag now. */
  tickets: number;
  /** Tickets earned this event. */
  earned: number;
  /** Serves in the current streak. */
  streak: number;
  rows: MidwinterStallRow[];
}

/** A stall row's piece: a clothing id (EI-A3 fur mantle: a wardrobe copy) or a furniture id (decor for the bag). */
function stallPiece(id: string): { kind: 'furniture' | 'clothing'; name: string; rank: Rank } {
  const c = getClothing(id);
  if (c) return { kind: 'clothing', name: c.name, rank: c.rank };
  const f = getFurnitureType(id);
  return { kind: 'furniture', name: f.name, rank: f.rank };
}

/** The booth stays visible with any tickets. Only promote it when a trade is possible. */
export function canSpendMidwinterTickets(s: Pick<MidwinterStallView, 'rows'>): boolean {
  return s.rows.some(row => row.canBuy);
}

/** Everything the event stall panel shows. */
export function midwinterStallView(state: GameState, at: number, force = false): MidwinterStallView {
  const open = midwinterStallOpen(at, force);
  const earning = midwinterTicketsOpen(at, force);
  const shop = midwinterShopOf(state, at);
  const tickets = state.player.materials[MIDWINTER_TICKET] ?? 0;
  const rows = MIDWINTER.shop.rows.map((r) => {
    const t = stallPiece(r.id);
    const bought = shop.bought[r.id] ?? 0;
    const left = Math.max(0, r.stock - bought);
    return { id: r.id, kind: t.kind, name: t.name, rank: t.rank, price: r.price, stock: r.stock, bought, left, canBuy: open && left > 0 && tickets >= r.price };
  });
  const leftover = open && !earning && tickets > 0;
  return {
    open,
    earning,
    leftover,
    endMs: stallEndMs(at),
    endsSoon: leftover && canSpendMidwinterTickets({ rows }) && stallEndMs(at) - at <= MIDWINTER_WARN_MS,
    seller: { ...MIDWINTER.shop.seller },
    label: midwinterLabel(midwinterYear(at)),
    tickets,
    earned: shop.earned,
    streak: shop.streak,
    rows,
  };
}

export type MidwinterStallProblem = 'closed' | 'unknown' | 'sold_out' | 'tickets';

/** Buys one piece at the event stall: tickets out, the piece into the bag, in ONE ledger entry ('event'). Never gems or gold. */
export function buyMidwinterStall(state: GameState, id: string, at: number, force = false): { ok: true; state: GameState } | { ok: false; problem: MidwinterStallProblem } {
  if (!midwinterStallOpen(at, force)) return { ok: false, problem: 'closed' };
  const row = MIDWINTER.shop.rows.find((r) => r.id === id);
  if (!row) return { ok: false, problem: 'unknown' };
  const shop = midwinterShopOf(state, at);
  const bought = shop.bought[id] ?? 0;
  if (bought >= row.stock) return { ok: false, problem: 'sold_out' };
  if ((state.player.materials[MIDWINTER_TICKET] ?? 0) < row.price) return { ok: false, problem: 'tickets' };
  const paid = applyChange(
    state,
    { reason: 'event', materials: { [MIDWINTER_TICKET]: -row.price } as Partial<Record<MaterialId, number>>, ...(stallPiece(id).kind === 'clothing' ? { addClothing: [id] } : { addFurniture: [id] }), note: `${MIDWINTER.id}:stall` },
    at,
  );
  if (!paid) return { ok: false, problem: 'tickets' };
  return { ok: true, state: withShop(paid, { ...shop, bought: { ...shop.bought, [id]: bought + 1 } }, at) };
}

/** The most tickets the stall can ever take from one player this event (sum of price x stock): the hidden limit the gate checks. */
export function midwinterStallTotal(): { tickets: number; pieces: number } {
  return MIDWINTER.shop.rows.reduce((a, r) => ({ tickets: a.tickets + r.price * r.stock, pieces: a.pieces + r.stock }), { tickets: 0, pieces: 0 });
}
