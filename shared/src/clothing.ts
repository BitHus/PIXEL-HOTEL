// Clothing and the avatar look (step 7b, brief section 8). Clothing is data in
// shared/data/clothing.json: { id, slot: 'hair' | 'top' | 'bottoms', name, free }. Free items can be
// picked from the start; the others are found. EI-R1 (SAVE 55): every piece but hair is a counted ITEM in
// Player.wardrobe (wardrobe.ts); a top, bottoms, hat or outer may only be worn with a copy, or left empty
// (top / bottoms '' = the bound linen UNDERCLOTHES). Colours come from short lists of palette indices per
// slot (config LOOK_COLORS). The styles only change the hair, top and bottoms boxes of the avatar.

import clothingData from '../data/clothing.json';
import { DEFAULT_INN_NAME, DISPLAY_NAME_MAX, LEGACY_INN_NAME, LOOK_COLORS } from './config.ts';
import type { Icon } from './icons.ts';
import type { AvatarLook } from './avatar.ts';
import type { Rank } from './types.ts';

export type ClothingSlot = 'hair' | 'top' | 'bottoms' | 'hat' | 'outer' | 'back' | 'hand' | 'face' | 'shoes';

/** EI-R2 (docs/PLAN-EVERYTHING-ITEM.md 5.3): the four slots added on 8 Dec. Each is an OPTIONAL look field (missing or '' = nothing worn),
 *  so old saves fit without a migration. 'shoes' keeps the old colour field look.shoes; the shoe PIECE is look.shoesStyle. */
export const NEW_SLOTS = ['back', 'hand', 'face', 'shoes'] as const;
/** Slots that may be left empty (no underclothes, nothing drawn). */
export const OPTIONAL_SLOTS = ['hat', 'outer', 'back', 'hand', 'face', 'shoes'] as const;
export type OptionalSlot = (typeof OPTIONAL_SLOTS)[number];

/** Where a hat comes from (step 9g-1); the unlock events grant it through the ledger (addClothing). */
export type HatSource = 'catalog' | 'book' | 'fish' | 'loot' | 'splice' | 'boss' | 'sunken' | 'mine' | 'tavern' | 'beach' | 'tailor' | 'pack' | 'woods' | 'event' | 'claw' | 'forge' | 'level';

export interface ClothingType {
  id: string;
  slot: ClothingSlot;
  name: string;
  free: boolean;
  /** CH1: a drawn piece every new player may wear and pick (the tunic) though it is also a drop; not free for the packs and the splice. */
  starter?: boolean;
  /** How hard it is to find (step BG8; the clothes packs roll the rank first). */
  rank: Rank;
  /** Gold a spare copy sells for (times config SPARE_SELL). */
  baseValue: number;
  /** The inventory icon (step BG2). */
  icon: Icon;
  /** False = never in a clothes pack (hats, step 9g-1). Missing = in the pool when not free. */
  pack?: boolean;
  /** Hats: where it comes from, and the hint shown while it is locked. */
  source?: HatSource;
  unlock?: string;
  /** Hats (U1/C17): which hair layers the hat covers. Missing = none. */
  hides?: 'none' | 'front' | 'all';
  /** EI-R2: sold at the tailor (The Loose Thread on the castle square) for gems (tailorStall.ts tailorPrice); every copy is one more item. */
  tailor?: boolean;
}

export const CLOTHING = clothingData as ClothingType[];

/** EI-R1: an empty top or bottoms field = the bound linen underclothes drawn on the body (not an item, always allowed). */
export const UNDERCLOTHES = '';

/**
 * EI-R1: the pieces every player holds one copy of from the start: every free top and bottoms plus the starter tunic.
 * New players get them through the ledger (reason 'start'); the 54 -> 55 migration gives them to every old save. Free hair
 * is look data, not an item, so it is not in this list.
 */
export const STARTER_WARDROBE: readonly string[] = CLOTHING.filter((c) => (c.slot === 'top' || c.slot === 'bottoms') && (c.free || c.starter === true)).map((c) => c.id);

export function getClothing(id: string): ClothingType | undefined {
  return CLOTHING.find((c) => c.id === id);
}

/**
 * The clothing of a slot the player may pick, in data order. `owned` = the ids with a wardrobe copy (wardrobe.ts ownedClothing);
 * missing = the start set (what a new player holds, for the character maker). Hair is look data: a free style always, an owned one too.
 * Every other slot needs a copy (EI-R1).
 */
export function selectableClothing(slot: ClothingSlot, owned: readonly string[] = STARTER_WARDROBE): ClothingType[] {
  return CLOTHING.filter((c) => c.slot === slot && ((slot === 'hair' && c.free) || owned.includes(c.id)));
}

/** The look's field for a clothing slot. */
export const SLOT_FIELD = { hair: 'hairStyle', top: 'top', bottoms: 'bottoms', hat: 'hat', outer: 'outer', back: 'back', hand: 'hand', face: 'face', shoes: 'shoesStyle' } as const;

/** The hats (step 9g-1), in data order. */
export const HATS = CLOTHING.filter((c) => c.slot === 'hat');

/** Gold price of a catalog hat: baseValue * 3 (brief section 7). Null for a hat that is not sold. */
export function hatCatalogPrice(id: string): number | null {
  const c = getClothing(id);
  return c && c.slot === 'hat' && c.source === 'catalog' ? c.baseValue * 3 : null;
}

/** True if the player may wear this hat id (owned). */
export function hatWearable(id: string, owned: readonly string[]): boolean {
  return selectableClothing('hat', owned).some((c) => c.id === id);
}

/**
 * True if every style is selectable and every colour is in its list. `owned` as selectableClothing (missing = the start set).
 * An empty top or bottoms is the bound underclothes and always allowed (EI-R1).
 */
export function lookAllowed(look: AvatarLook, owned: readonly string[] = STARTER_WARDROBE): boolean {
  const styleOk = (slot: ClothingSlot): boolean => ((slot === 'top' || slot === 'bottoms') && look[SLOT_FIELD[slot]] === UNDERCLOTHES) || selectableClothing(slot, owned).some((c) => c.id === look[SLOT_FIELD[slot]]);
  const hatOk = !look.hat || hatWearable(look.hat, owned);
  // Optional slots (outer and the EI-R2 back / hand / face / shoes): empty, or an owned piece of that slot.
  const optOk = (slot: Exclude<OptionalSlot, 'hat'>): boolean => {
    const id = look[SLOT_FIELD[slot]];
    return !id || selectableClothing(slot, owned).some((c) => c.id === id);
  };
  const outerOk = optOk('outer') && optOk('back') && optOk('hand') && optOk('face') && optOk('shoes');
  const colorOk = (list: readonly number[], v: number): boolean => list.includes(v);
  return (
    styleOk('hair') &&
    styleOk('top') &&
    styleOk('bottoms') &&
    hatOk &&
    outerOk &&
    colorOk(LOOK_COLORS.skin, look.skin) &&
    colorOk(LOOK_COLORS.hair, look.hair) &&
    colorOk(LOOK_COLORS.top, look.shirt) &&
    colorOk(LOOK_COLORS.bottoms, look.legs) &&
    colorOk(LOOK_COLORS.shoes, look.shoes)
  );
}

/** A copy of the look without empty optional fields (hat, outer, back, hand, face, shoesStyle: '' or missing = nothing worn). */
export function tidyLook(look: AvatarLook): AvatarLook {
  const out: AvatarLook = { ...look };
  for (const slot of OPTIONAL_SLOTS) {
    const f = SLOT_FIELD[slot];
    if (!out[f]) delete out[f];
  }
  return out;
}

/**
 * A display name: letters, digits and spaces only, at most DISPLAY_NAME_MAX characters, spaces
 * trimmed and joined. Null when nothing is left or a character is not allowed.
 */
export function cleanDisplayName(name: string): string | null {
  const s = name.trim().replace(/\s+/g, ' ');
  if (s.length === 0 || s.length > DISPLAY_NAME_MAX) return null;
  return /^[\p{L}\p{N} ]+$/u.test(s) ? s : null;
}

/** ONBOARD-1: the tavern name derived from the player's name ("Ada's Tavern"); the saved field is still player.innName. */
export function defaultTavernName(playerName: string): string {
  const n = playerName.trim();
  return n === '' ? DEFAULT_INN_NAME : `${n}'s Tavern`;
}

/** What the screens show for a saved tavern name: the old default 'The Inn' reads as the new fallback. */
export function tavernLabel(saved: string): string {
  return saved === LEGACY_INN_NAME ? DEFAULT_INN_NAME : saved;
}

/** The tavern name (MB-1): the same rules as a display name; nothing typed = the default; null when not allowed. */
export function cleanInnName(name: string | undefined): string | null {
  if (name === undefined || name.trim() === '') return DEFAULT_INN_NAME;
  return cleanDisplayName(name);
}
