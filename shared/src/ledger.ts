// Every change to gold, materials or owned furniture goes through applyChange and is written to
// the ledger (brief section 9). Pure: the time is passed in.

import { returnSizes, spendSmallest } from './fishMarket.ts';
import type { GameState } from './gameState.ts';
import { getFurnitureType } from './furniture.ts';
import { LEDGER_KEEP, LEDGER_TRIM_AT } from './config.ts';
import { foldLedger } from './ledgerFold.ts';
import { addSeen } from './seen.ts';
import { addXp } from './levels.ts';
import { xpFor } from './xp.ts';
import type { ClosedFind, FishSizeCount, FurnitureItem, LedgerReason, MaterialId } from './types.ts';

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
  /** Clothing copies gained, by id (ids may repeat): each adds 1 to Player.wardrobe (EI-R1). */
  addClothing?: string[];
  /** EI-R1: clothing copies taken out of the wardrobe, by id. Null result if the player holds fewer copies. */
  removeClothing?: Record<string, number>;
  /**
   * Of the materials added: how many are NOT new finds (things that only come back: food brought
   * home from a run). Everything else the player gains counts as found in the Book (Player.seen).
   */
  notFound?: Partial<Record<MaterialId, number>>;
  /** Fish that come BACK (off a floor, a shelf, out of a pond): how many of a kind are small, large, huge; the rest is medium. */
  fishSizes?: Record<string, FishSizeCount>;
  /** SAVE 95: closed pouches and chests that go into the bag (each gets its own id here). */
  addFinds?: Omit<ClosedFind, 'id'>[];
  /** Closed pouches and chests that are opened (ids). Null result when one is not there: opened already. */
  removeFinds?: number[];
  note?: string;
}

/** Changes with these reasons only move things the player already has (off a shop slot, step S1): no finds. A TRADE is no find either
 *  (no Book entry, no xp: trading back and forth must not farm Book rewards or xp). */
const NO_FIND_REASONS: readonly LedgerReason[] = ['shelf', 'shop_closed', 'tavern_order', 'tap', 'stock', 'stash', 'cask_fill', 'rats', 'drop', 'trade', 'exchange', 'display', 'gift', 'world_lock', 'world_return'];
/** SK-2: finds of these reasons give no Book-entry xp (the start kit, debug grants). */
const NO_XP_REASONS: readonly LedgerReason[] = ['start', 'debug', 'guide', 'trophy', 'deed', 'keepsake', 'feed']; // TP1: a trophy is not a find (no Book xp loop)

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
  let fishSizes = p.fishSizes;
  for (const [id, n] of Object.entries(change.materials ?? {}) as [MaterialId, number][]) {
    const next = (materials[id] ?? 0) + n;
    if (next < 0 || !Number.isInteger(next)) return null;
    if (n < 0 && fishSizes?.[id]) fishSizes = spendSmallest({ materials: p.materials, fishSizes }, id, -n); // the smallest fish go first
    const came = change.fishSizes?.[id];
    if (n > 0 && came) fishSizes = returnSizes({ materials: p.materials, ...(fishSizes ? { fishSizes } : {}) }, id, n, came);
    if (next === 0) delete materials[id];
    else materials[id] = next;
  }
  // Clothing (EI-R1 WARDROBE): every copy is counted, the worn one included; a removal never goes below 0.
  const wardrobe = { ...p.wardrobe };
  const clothingDelta: Record<string, number> = {};
  for (const id of change.addClothing ?? []) {
    clothingDelta[id] = (clothingDelta[id] ?? 0) + 1;
    wardrobe[id] = (wardrobe[id] ?? 0) + 1;
  }
  for (const [id, n] of Object.entries(change.removeClothing ?? {})) {
    if (!Number.isInteger(n) || n <= 0 || (wardrobe[id] ?? 0) < n) return null;
    wardrobe[id] = wardrobe[id]! - n;
    if (wardrobe[id] === 0) delete wardrobe[id];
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
  // Closed finds: taken out and paid for in this one change, so a find can never pay twice.
  const opened = new Set(change.removeFinds ?? []);
  const closed = p.closedFinds ?? [];
  if (opened.size !== (change.removeFinds ?? []).length || [...opened].some((id) => !closed.some((f) => f.id === id))) return null;
  const found: ClosedFind[] = (change.addFinds ?? []).map((f) => ({ id: nextUid++, ...f }));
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
    ...(found.length > 0 ? { findsIn: found.map((f) => f.id) } : {}),
    ...(opened.size > 0 ? { findsOut: [...opened] } : {}),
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
    player: { ...leveled, wallet: { gold, gems }, materials, seen, wardrobe, ...(p.fishSizes || fishSizes ? { fishSizes } : {}), ...(found.length + opened.size > 0 ? { closedFinds: [...closed.filter((f) => !opened.has(f.id)), ...found] } : {}) },
    items: [...state.items.filter((i) => !remove.has(i.uid)), ...returned, ...added],
    nextUid,
    ledger: [...state.ledger, entry],
  };
  // The ledger never grows without end: old entries fold into per-reason counters (achievements keep their progress).
  return next.ledger.length > LEDGER_TRIM_AT ? foldLedger(next, LEDGER_KEEP) : next;
}
