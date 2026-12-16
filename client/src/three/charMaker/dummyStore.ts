// D24. A rack copies the clothes and colours, never the outfit slot, player body or wardrobe stock.
import { lookAllowed, ownedClothing, START_LOOK, type AvatarLook, type FurnitureItem, type Player } from '@pixel-hotel/shared';
import { applyOutfit, captureOutfit, outfitPieceCount, parseOutfits, storeOutfits, type Outfit } from './wardrobeModel3d.ts';

function rackKey(player: Player, rack: FurnitureItem): string | null {
  if (rack.typeId !== 'coat_rack' || rack.ownerId !== player.id || rack.roomId === null || !Number.isSafeInteger(rack.uid)) return null;
  // Solo saves can share a numeric player ID. Keep a new keeper's first rack separate.
  return `ph3d:rack:v1:${player.id}:${player.name}:${player.seen.coat_rack?.firstSeenAt ?? 0}:${rack.uid}`;
}

/** Empty sets, missing pieces, wrong slots and invalid colours must never become displayed outfits. */
export function rackLook(player: Player, outfit: Outfit): AvatarLook | null {
  if (!outfitPieceCount(outfit)) return null;
  const { look, missing } = applyOutfit(START_LOOK, outfit, player.wardrobe);
  return !missing.length && lookAllowed(look, ownedClothing(player)) ? look : null;
}

/** For the rack editor only. Keep the saved list available for naming missing pieces and clearing it. */
export function savedRackOutfit(player: Player, rack: FurnitureItem): Outfit | null {
  const key = rackKey(player, rack);
  if (!key) return null;
  try {
    return parseOutfits(localStorage.getItem(key))[0] ?? null;
  } catch {
    return null;
  }
}

export function rackOutfit(player: Player, rack: FurnitureItem): Outfit | null {
  const outfit = savedRackOutfit(player, rack);
  return outfit && rackLook(player, outfit) ? outfit : null;
}

/** A null outfit removes the display even if a previously displayed piece has gone. */
export function setRackOutfit(player: Player, rack: FurnitureItem, outfit: Outfit | null): boolean {
  const key = rackKey(player, rack);
  if (!key) return false;
  try {
    if (outfit === null) localStorage.removeItem(key);
    else {
      const look = rackLook(player, outfit);
      if (!look) return false;
      localStorage.setItem(key, storeOutfits([captureOutfit(look)]));
    }
    return true;
  } catch {
    return false;
  }
}

export function rackOutfits(player: Player, items: readonly FurnitureItem[]): Map<number, AvatarLook> {
  const looks = new Map<number, AvatarLook>();
  for (const rack of items) {
    const outfit = savedRackOutfit(player, rack);
    const look = outfit && rackLook(player, outfit);
    if (look) looks.set(rack.uid, look);
  }
  return looks;
}
