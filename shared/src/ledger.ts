// Every change to gold, materials or owned furniture goes through applyChange and is written to
// the ledger (brief section 9). Pure: the time is passed in.

import type { GameState } from './gameState.ts';
import { getFurnitureType } from './furniture.ts';
import { LEDGER_KEEP, LEDGER_TRIM_AT } from './config.ts';
import { foldLedger } from './ledgerFold.ts';
import { addSeen } from './seen.ts';
import { addXp } from './levels.ts';
import { xpFor } from './xp.ts';
import type { FurnitureItem, LedgerReason, MaterialId } from './types.ts';

export interface Change {
  reason: LedgerReason;
  /** Gold added (negative = spent). */
  gold?: number;
  /** Gems added (negative = spent). */
  gems?: number;
  /** Materials added (negative = used). */
  materials?: Partial<Record<MaterialId, number>>;
  /** New furniture items (type ids), added to the inventory. */
  addFurniture?: string[];
  /** Furniture items (uids) taken out of the game state (set aside). Must be in the inventory. */
  removeFurniture?: number[];
  /** Furniture items put back into the inventory with their old uid (given back). */
  returnFurniture?: { uid: number; typeId: string }[];
  /** Clothing copies gained, by id (step BG8; ids may repeat). The first copy of a piece unlocks it for good, later copies become spares. */
  addClothing?: string[];
  /** Spare copies of clothing sold, by id (step BG8). Null result if the player has fewer spares. */
  sellSpares?: Record<string, number>;
  /**
   * Of the materials added: how many are NOT new finds (things that only come back: food brought
   * home from a run). Everything else the player gains counts as found in the Book (Player.seen).
   */
  notFound?: Partial<Record<MaterialId, number>>;
  note?: string;
}

/** Changes with these reasons only move things the player already has (off a shop slot, step S1): no finds. A TRADE is no find either
 *  (no Book entry, no xp: trading back and forth must not farm Book rewards or xp). */
const NO_FIND_REASONS: readonly LedgerReason[] = ['shelf', 'shop_closed', 'tavern_order', 'tap', 'stock', 'stash', 'cask_fill', 'rats', 'drop', 'trade', 'exchange', 'display'];
/** SK-2: finds of these reasons give no Book-entry xp (the start kit, debug grants). */
const NO_XP_REASONS: readonly LedgerReason[] = ['start', 'debug', 'guide', 'trophy']; // TP1: a trophy is not a find (no Book xp loop)

/**
 * Applies a change and writes it to the ledger. Null if gold or a material would go below 0, or a
 * furniture change does not fit (removing an item that is not in the inventory, returning a uid
 * that exists).
 */
export function applyChange(state: GameState, change: Change, at: number): GameState | null {
  const p = state.player;
  const gold = p.wallet.gold + (change.gold ?? 0);
  if (gold < 0 || !Number.isInteger(gold)) return null;
  const gems = (p.wallet.gems ?? 0) + (change.gems ?? 0);
  if (gems < 0 || !Number.isInteger(gems)) return null;
  const materials = { ...p.materials };
  for (const [id, n] of Object.entries(change.materials ?? {}) as [MaterialId, number][]) {
    const next = (materials[id] ?? 0) + n;
    if (next < 0 || !Number.isInteger(next)) return null;
    if (next === 0) delete materials[id];
    else materials[id] = next;
  }
  // Clothing (step BG8): the first copy of a piece unlocks it, every later copy is a spare; spares can be sold.
  let unlockedClothing = p.unlockedClothing;
  const spares = { ...p.clothingSpares };
  const clothingDelta: Record<string, number> = {};
  for (const id of change.addClothing ?? []) {
    clothingDelta[id] = (clothingDelta[id] ?? 0) + 1;
    if (unlockedClothing.includes(id)) spares[id] = (spares[id] ?? 0) + 1;
    else unlockedClothing = [...unlockedClothing, id];
  }
  for (const [id, n] of Object.entries(change.sellSpares ?? {})) {
    if (!Number.isInteger(n) || n <= 0 || (spares[id] ?? 0) < n) return null;
    spares[id] = spares[id]! - n;
    if (spares[id] === 0) delete spares[id];
    clothingDelta[id] = (clothingDelta[id] ?? 0) - n;
  }
  let nextUid = state.nextUid;
  const added: FurnitureItem[] = (change.addFurniture ?? []).map((typeId) => ({
    uid: nextUid++,
    typeId,
    ownerId: p.id,
    roomId: null,
    x: 0,
    y: 0,
    facing: getFurnitureType(typeId).facings[0] ?? 'down',
    onItemUid: null,
  }));
  const remove = new Set(change.removeFurniture ?? []);
  for (const uid of remove) {
    if (!state.items.some((i) => i.uid === uid && i.roomId === null)) return null;
  }
  const returned: FurnitureItem[] = (change.returnFurniture ?? []).map(({ uid, typeId }) => ({
    uid,
    typeId,
    ownerId: p.id,
    roomId: null,
    x: 0,
    y: 0,
    facing: getFurnitureType(typeId).facings[0] ?? 'down',
    onItemUid: null,
  }));
  if (returned.some((r) => state.items.some((i) => i.uid === r.uid))) return null;
  const last = state.ledger[state.ledger.length - 1];
  const addedUids = [...added, ...returned].map((i) => i.uid);
  const entry = {
    id: (last?.id ?? 0) + 1,
    at,
    playerId: p.id,
    reason: change.reason,
    goldDelta: change.gold ?? 0,
    ...(change.gems ? { gemsDelta: change.gems } : {}),
    ...(change.materials ? { materials: { ...change.materials } } : {}),
    ...(Object.keys(clothingDelta).length > 0 ? { clothing: clothingDelta } : {}),
    ...(addedUids.length > 0 ? { furnitureUids: addedUids } : {}),
    ...(remove.size > 0 ? { removedUids: [...remove] } : {}),
    ...(change.note ? { note: change.note } : {}),
  };
  // The Book (step 9e): every gain is a find.
  let seen = p.seen;
  if (!NO_FIND_REASONS.includes(change.reason)) {
    for (const [id, n] of Object.entries(change.materials ?? {}) as [MaterialId, number][]) {
      const found = n - (change.notFound?.[id] ?? 0);
      if (found > 0) seen = addSeen(seen, id, found, at);
    }
    for (const item of added) seen = addSeen(seen, item.typeId, 1, at);
    for (const [id, n] of Object.entries(clothingDelta)) if (n > 0) seen = addSeen(seen, id, n, at);
  }
  // SK-2: xp for every NEW Book entry (an id seen for the first time); not for the start kit or debug grants.
  const newFinds = seen === p.seen || NO_XP_REASONS.includes(change.reason) ? 0 : Object.keys(seen).filter((id) => p.seen[id] === undefined).length;
  const leveled = newFinds > 0 ? addXp(p, xpFor({ t: 'book_entry', count: newFinds })) : p;
  const next: GameState = {
    ...state,
    player: { ...leveled, wallet: { gold, gems }, materials, seen, unlockedClothing, clothingSpares: spares },
    items: [...state.items.filter((i) => !remove.has(i.uid)), ...returned, ...added],
    nextUid,
    ledger: [...state.ledger, entry],
  };
  // The ledger never grows without end: old entries fold into per-reason counters (achievements keep their progress).
  return next.ledger.length > LEDGER_TRIM_AT ? foldLedger(next, LEDGER_KEEP) : next;
}
