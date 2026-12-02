// GOLD AS FURNITURE (owner 2 Dec: "like Habbo: 1 coin as a bronze coin, 5 as a silver coin in the room, 20 a bag, 50 a gold bar"):
// wallet GOLD (ECON-1, the rare trade money) can be MINTED into display pieces (normal furniture: placeable, tradeable, catalog false)
// and MELTED back into wallet gold. Lossless both ways, no fee, one ledger entry per exchange (reason 'exchange', a no-find reason:
// no Book entry, no xp). Off behind GOLD_FURNI_ENABLED until the server owns the wallet. Pure: the time is passed in.
import { GOLD_FURNI_ENABLED, GOLD_FURNI_LADDER, GOLD_FURNI_MAX_QTY, GOLD_PRICE_GEMS } from './config.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';

export type GoldPieceId = keyof typeof GOLD_FURNI_LADDER;

/** The ladder pieces, smallest first. */
export const GOLD_PIECES: readonly { id: GoldPieceId; gold: number }[] = (Object.entries(GOLD_FURNI_LADDER) as [GoldPieceId, number][])
  .map(([id, gold]) => ({ id, gold }))
  .sort((a, b) => a.gold - b.gold);

/** True for a gold piece's furniture type id. */
export const isGoldPiece = (id: string): id is GoldPieceId => Object.prototype.hasOwnProperty.call(GOLD_FURNI_LADDER, id);

/** The gold one piece holds (0 for anything that is not a gold piece). */
export const goldPieceValue = (id: string): number => (isGoldPiece(id) ? GOLD_FURNI_LADDER[id] : 0);

/** The gem value of a piece: exactly its gold at the gold price (ECON-1 GOLD_PRICE_GEMS), so the economy stays closed. */
export const goldPieceGems = (id: string): number => goldPieceValue(id) * GOLD_PRICE_GEMS;

const okQty = (qty: number): boolean => Number.isInteger(qty) && qty >= 1 && qty <= GOLD_FURNI_MAX_QTY;

/** Uids of the player's gold pieces of one type that are in the BAG (placed pieces must be picked up first), oldest first. */
export function bagPieces(state: GameState, id: string): number[] {
  return state.items
    .filter((i) => i.typeId === id && i.roomId === null && i.ownerId === state.player.id)
    .map((i) => i.uid)
    .sort((a, b) => a - b);
}

/** All the player's gold: the wallet plus every gold piece they own (in the bag or placed). */
export function totalGoldValue(state: GameState): number {
  let sum = state.player.wallet.gold;
  for (const i of state.items) if (i.ownerId === state.player.id) sum += goldPieceValue(i.typeId);
  return sum;
}

/**
 * MINT: `qty` pieces of `id` for qty x its gold from the wallet. Null when the exchange is off, `id` is not a gold piece, qty is not a whole
 * number from 1 to GOLD_FURNI_MAX_QTY, or the gold is short. `enabled` is for tests and the debug switch; the game passes nothing.
 */
export function exchangeGoldToFurni(state: GameState, id: string, qty: number, at: number, enabled: boolean = GOLD_FURNI_ENABLED): GameState | null {
  if (!enabled || !isGoldPiece(id) || !okQty(qty)) return null;
  const gold = goldPieceValue(id) * qty;
  return applyChange(state, { reason: 'exchange', gold: -gold, addFurniture: Array.from({ length: qty }, () => id), note: `minted ${qty} ${id} (${gold} gold)` }, at);
}

/** MELT: `qty` pieces of `id` from the BAG back into wallet gold (qty x its gold). Null when off, not a gold piece, a bad qty, or too few in the bag. */
export function exchangeFurniToGold(state: GameState, id: string, qty: number, at: number, enabled: boolean = GOLD_FURNI_ENABLED): GameState | null {
  if (!enabled || !isGoldPiece(id) || !okQty(qty)) return null;
  const uids = bagPieces(state, id);
  if (uids.length < qty) return null;
  const gold = goldPieceValue(id) * qty;
  return applyChange(state, { reason: 'exchange', gold, removeFurniture: uids.slice(0, qty), note: `melted ${qty} ${id} (${gold} gold)` }, at);
}

export interface GoldExchangeRow {
  id: GoldPieceId;
  gold: number;
  /** Pieces of this kind in the bag (meltable now). */
  inBag: number;
  /** Pieces that the wallet gold can mint now (capped at GOLD_FURNI_MAX_QTY). */
  canMint: number;
}

export interface GoldExchangeView {
  enabled: boolean;
  gold: number;
  /** Wallet + every owned piece. */
  total: number;
  rows: GoldExchangeRow[];
}

/** What the Exchange panel shows. */
export function goldExchangeView(state: GameState, enabled: boolean = GOLD_FURNI_ENABLED): GoldExchangeView {
  const gold = state.player.wallet.gold;
  return {
    enabled,
    gold,
    total: totalGoldValue(state),
    rows: GOLD_PIECES.map((p) => ({ id: p.id, gold: p.gold, inBag: bagPieces(state, p.id).length, canMint: Math.min(GOLD_FURNI_MAX_QTY, Math.floor(gold / p.gold)) })),
  };
}
