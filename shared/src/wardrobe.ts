// EI-R1 WARDROBE COUNTS (SAVE 55, docs/PLAN-EVERYTHING-ITEM.md 2): every piece of clothing is a counted item.
// Player.wardrobe = how many copies of each piece the player holds, the WORN copy included (owned = count >= 1,
// spares = count - 1). It replaces Player.unlockedClothing (a one-way unlock list) and Player.clothingSpares.
// Every gain and loss goes through ledger.ts applyChange (addClothing / removeClothing). Pure: plain data only.
//
// BOUND UNDERCLOTHES: an EMPTY top or bottoms ('') is the plain linen underclothes drawn on the body. They are not an
// item, cannot be traded and are always allowed, so nobody is ever naked (even after every piece is traded away).
// HAIR stays look data (3D draws no hair, owner 3 Dec): a free hair style needs no copy; owned hair ids keep their count.

import { CLOTHING, STARTER_WARDROBE, UNDERCLOTHES, getClothing, type ClothingSlot } from './clothing.ts';
import type { AvatarLook } from './avatar.ts';
import type { Player, WornFields } from './types.ts';

/** How many copies of a piece the player holds (the worn one included); 0 = none. */
export function clothingCount(p: Pick<Player, 'wardrobe'>, id: string): number {
  return p.wardrobe[id] ?? 0;
}

/** The ids the player holds at least one copy of, in data order (unknown ids last, as saved). */
export function ownedClothing(p: Pick<Player, 'wardrobe'>): string[] {
  const owned = Object.entries(p.wardrobe).filter(([, n]) => n >= 1).map(([id]) => id);
  const order = new Map(CLOTHING.map((c, i) => [c.id, i]));
  return owned.sort((a, b) => (order.get(a) ?? Number.MAX_SAFE_INTEGER) - (order.get(b) ?? Number.MAX_SAFE_INTEGER));
}

/** Extra copies beyond the first, by id (only ids with at least one extra): what the bag and the pack card show as spares. */
export function wardrobeSpares(p: Pick<Player, 'wardrobe'>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, n] of Object.entries(p.wardrobe)) if (n > 1) out[id] = n - 1;
  return out;
}

/** The look fields that hold a worn ITEM (EI-R2: back, hand, face and shoesStyle too). */
export type { WornFields };
export const WORN_FIELDS: readonly WornFields[] = ['top', 'bottoms', 'hat', 'outer', 'back', 'hand', 'face', 'shoesStyle'];

/** The clothing ids the look wears as items (top, bottoms, hat, outer, back, hand, face, shoes; underclothes and hair are not items). */
export function wornClothing(look: Pick<AvatarLook, 'top' | 'bottoms'> & Partial<Pick<AvatarLook, WornFields>>): string[] {
  return WORN_FIELDS.map((f) => look[f] ?? '').filter((id) => id !== UNDERCLOTHES);
}

/** How many copies of a piece may leave the wardrobe (a trade): all but the worn copy. "Take it off first" for that one. With Keep my look
 *  the piece that works counts as worn too (one copy serves both). */
export function freeCopies(p: Pick<Player, 'wardrobe'> & Partial<Pick<Player, 'equipped'>>, look: Pick<AvatarLook, 'top' | 'bottoms'> & Partial<Pick<AvatarLook, WornFields>>, id: string): number {
  return Math.max(0, clothingCount(p, id) - (wornClothing(look).includes(id) || (p.equipped?.keepLook === true && Object.values(p.equipped.power ?? {}).includes(id)) ? 1 : 0));
}

/** Is a slot's piece an ITEM slot (needs a copy) or look data (hair)? */
export function isItemSlot(slot: ClothingSlot): boolean {
  return slot !== 'hair';
}

/**
 * MIGRATION 54 -> 55: the wardrobe from the old fields. Nothing is lost:
 * 1. every unlocked id = 1 + its spares (a spare of an id that was somehow not unlocked still counts);
 * 2. every STARTER_WARDROBE piece at least 1 (it could be worn at any time before);
 * 3. every piece the look wears at least 1 (odd saves);
 * then unlockedClothing and clothingSpares are dropped. Already migrated (a wardrobe and no old fields) = unchanged.
 */
export function migrateWardrobe(player: Record<string, unknown>, look: unknown): Record<string, unknown> {
  const { unlockedClothing, clothingSpares, ...rest } = player;
  if (unlockedClothing === undefined && clothingSpares === undefined && typeof player.wardrobe === 'object' && player.wardrobe !== null) return player;
  const had = typeof player.wardrobe === 'object' && player.wardrobe !== null && !Array.isArray(player.wardrobe) ? (player.wardrobe as Record<string, unknown>) : {};
  const wardrobe: Record<string, number> = {};
  for (const [id, n] of Object.entries(had)) if (typeof n === 'number' && Number.isInteger(n) && n > 0) wardrobe[id] = n;
  const unlocked = Array.isArray(unlockedClothing) ? unlockedClothing.filter((id): id is string => typeof id === 'string') : [];
  const spares = typeof clothingSpares === 'object' && clothingSpares !== null && !Array.isArray(clothingSpares) ? (clothingSpares as Record<string, unknown>) : {};
  for (const id of new Set(unlocked)) wardrobe[id] = (wardrobe[id] ?? 0) + 1;
  for (const [id, n] of Object.entries(spares)) if (typeof n === 'number' && Number.isInteger(n) && n > 0) wardrobe[id] = (wardrobe[id] ?? 0) + n;
  for (const id of STARTER_WARDROBE) wardrobe[id] = Math.max(1, wardrobe[id] ?? 0);
  if (typeof look === 'object' && look !== null) {
    const l = look as Record<string, unknown>;
    for (const field of WORN_FIELDS) {
      const id = l[field];
      if (typeof id === 'string' && id !== UNDERCLOTHES && getClothing(id)) wardrobe[id] = Math.max(1, wardrobe[id] ?? 0);
    }
  }
  return { ...rest, wardrobe };
}
