// 3D character maker: WHAT can be picked (pure, no DOM). The tabs, the clothing choices per slot (free, starter and
// unlocked pieces of shared/data/clothing.json; every id has a 3D part, so no "drawn PNG" filter as in 2D) and the
// colour lists (config LOOK_COLORS). createPlayer / setLook check the result again (lookAllowed).
// NO HAIR (owner 3 Dec late, ROADMAP L11): no Hair tab; a look keeps its hair style and colour (saves stay valid), the
// figure draws nothing for them and the random look leaves them as they were.
import { LOOK_COLORS, OPTIONAL_SLOTS, SLOT_FIELD, STARTER_WARDROBE, selectableClothing, type AvatarLook, type ClothingSlot, type ClothingType } from '@pixel-hotel/shared';

export type ColorField = 'skin' | 'shirt' | 'legs' | 'shoes';

export interface TabDef {
  id: 'body' | 'top' | 'bottoms' | 'shoes' | 'hat' | 'outer' | 'back' | 'hand' | 'face';
  label: string;
  /** The clothing slot whose pieces this tab shows (none for Body and Shoes). */
  slot?: ClothingSlot;
  /** The colour row of this tab (hats and outer pieces keep their own colours). */
  color?: { field: ColorField; list: readonly number[]; label: string };
  /** Optional slots (hat, outer) offer "None" first. */
  optional?: boolean;
}

export const TABS: readonly TabDef[] = [
  { id: 'body', label: 'Body', color: { field: 'skin', list: LOOK_COLORS.skin, label: 'Skin' } },
  { id: 'top', label: 'Top', slot: 'top', color: { field: 'shirt', list: LOOK_COLORS.top, label: 'Top colour' } },
  { id: 'bottoms', label: 'Bottoms', slot: 'bottoms', color: { field: 'legs', list: LOOK_COLORS.bottoms, label: 'Bottoms colour' } },
  // EI-R2: the Shoes tab also shows owned shoe PIECES (None = the plain coloured boots); the colour row is always there.
  { id: 'shoes', label: 'Shoes', slot: 'shoes', optional: true, color: { field: 'shoes', list: LOOK_COLORS.shoes, label: 'Shoes colour' } },
  { id: 'hat', label: 'Hat', slot: 'hat', optional: true },
  { id: 'outer', label: 'Cloak', slot: 'outer', optional: true },
  // EI-R2 new slots: shown only once a piece is owned (a new player never sees them: staged discovery).
  { id: 'back', label: 'Back', slot: 'back', optional: true },
  { id: 'hand', label: 'Hand', slot: 'hand', optional: true },
  { id: 'face', label: 'Face', slot: 'face', optional: true },
];

/** The pieces a player may wear in a slot (EI-R1: `unlocked` = the owned ids; missing = the start set a new player gets). */
export function optionsFor(slot: ClothingSlot, unlocked: readonly string[] = STARTER_WARDROBE): ClothingType[] {
  return selectableClothing(slot, unlocked);
}

/** The tabs worth showing: an optional slot (hat, cloak, back, hand, face) only when at least one piece is wearable; Shoes always (colour). */
export function tabsFor(unlocked: readonly string[] = STARTER_WARDROBE): TabDef[] {
  return TABS.filter((t) => !t.optional || t.color !== undefined || (t.slot !== undefined && optionsFor(t.slot, unlocked).length > 0));
}

/** The look with one clothing piece chosen ('' on an optional slot = none). */
export function withPiece(look: AvatarLook, slot: ClothingSlot, id: string): AvatarLook {
  const field = SLOT_FIELD[slot];
  const next: AvatarLook = { ...look, [field]: id };
  if (id === '' && (OPTIONAL_SLOTS as readonly string[]).includes(slot)) delete next[field as keyof AvatarLook];
  return next;
}

/** A random look from the free choices; `rng` in [0, 1). Hats, outer pieces and the (undrawn) hair stay as they were. */
export function randomLook(base: AvatarLook, rng: () => number, unlocked: readonly string[] = STARTER_WARDROBE): AvatarLook {
  const pick = <T>(xs: readonly T[]): T => xs[Math.min(xs.length - 1, Math.floor(rng() * xs.length))]!;
  const style = (slot: 'top' | 'bottoms'): string => pick(optionsFor(slot, unlocked)).id;
  return {
    ...base,
    skin: pick(LOOK_COLORS.skin),
    shirt: pick(LOOK_COLORS.top),
    legs: pick(LOOK_COLORS.bottoms),
    shoes: pick(LOOK_COLORS.shoes),
    top: style('top'),
    bottoms: style('bottoms'),
  };
}
