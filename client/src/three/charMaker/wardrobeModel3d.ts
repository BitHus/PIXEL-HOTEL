// EI-U1 WARDROBE PANEL + FH1 SAVED OUTFITS (D24 SHOW OFF): the pure model behind wardrobePanel3d.ts. No DOM, no API: the rows of
// owned pieces per slot (count, spares = count - 1, worn), wear / take off as a NEW look (the caller saves it through api.setLook,
// which checks ownership), the set progress lines, and up to OUTFIT_SLOTS saved outfits kept on this DEVICE (no GameState field,
// so no SAVE bump; a piece no longer owned is skipped when the outfit is put on).
import {
  CLOTHING_SETS,
  getClothing,
  MINE_GEAR,
  MINE_GEAR_ENABLED,
  ownedClothing,
  wornClothing,
  type MineGear,
  SLOT_FIELD,
  setProgress,
  UNDERCLOTHES,
  WORN_FIELDS,
  type AvatarLook,
  type ClothingSet,
  type ClothingSlot,
  type Rank,
  type SetProgress,
  type WornFields,
} from '@pixel-hotel/shared';

/** The item slots in the panel's order (head to feet; hair is look data and has no row). */
export const WARDROBE_SLOTS = ['hat', 'face', 'top', 'outer', 'back', 'hand', 'bottoms', 'shoes'] as const satisfies readonly ClothingSlot[];
export type WardrobeSlot = (typeof WARDROBE_SLOTS)[number];
export const WARDROBE_SLOT_LABEL: Readonly<Record<WardrobeSlot, string>> = {
  hat: 'Hats', face: 'Face', top: 'Tops', outer: 'Over', back: 'Back', hand: 'In hand', bottoms: 'Bottoms', shoes: 'Shoes',
};

export interface WardrobePiece {
  id: string;
  name: string;
  slot: WardrobeSlot;
  rank: Rank;
  /** Copies held, the worn one included. */
  count: number;
  /** count - 1 (never below 0). */
  spares: number;
  worn: boolean;
}

export interface WardrobeGroup {
  slot: WardrobeSlot;
  label: string;
  pieces: WardrobePiece[];
}

const fieldOf = (slot: WardrobeSlot): WornFields => SLOT_FIELD[slot] as WornFields;

/** The owned pieces grouped by slot (data order inside a slot); empty slots are left out. */
export function wardrobeGroups(wardrobe: Readonly<Record<string, number>>, look: AvatarLook): WardrobeGroup[] {
  const owned = ownedClothing({ wardrobe: { ...wardrobe } });
  const groups: WardrobeGroup[] = [];
  for (const slot of WARDROBE_SLOTS) {
    const pieces: WardrobePiece[] = [];
    for (const id of owned) {
      const c = getClothing(id);
      if (!c || c.slot !== slot) continue;
      const count = wardrobe[id] ?? 0;
      pieces.push({ id, name: c.name, slot, rank: c.rank, count, spares: Math.max(0, count - 1), worn: look[fieldOf(slot)] === id });
    }
    if (pieces.length > 0) groups.push({ slot, label: WARDROBE_SLOT_LABEL[slot], pieces });
  }
  return groups;
}

/** The look with this piece worn in its own slot (null = unknown piece or hair). Ownership is the API's check. */
export function wearPiece(look: AvatarLook, id: string): AvatarLook | null {
  const c = getClothing(id);
  if (!c || c.slot === 'hair') return null;
  return { ...look, [fieldOf(c.slot as WardrobeSlot)]: id };
}

/** Layer owned set pieces over the current look, keeping occupied slots for missing pieces. */
export function wearOwnedSet(look: AvatarLook, set: ClothingSet, wardrobe: Readonly<Record<string, number>>): AvatarLook {
  let next = look;
  for (const id of set.pieces) {
    if ((wardrobe[id] ?? 0) >= 1) next = wearPiece(next, id) ?? next;
  }
  return next;
}

/** The figure in this whole set and nothing else, owned or not: the picture of the set (a look to draw, never saved). */
export function lookInSet(look: AvatarLook, set: ClothingSet): AvatarLook {
  let next: AvatarLook = { ...look };
  for (const f of WORN_FIELDS) next[f] = UNDERCLOTHES;
  for (const id of set.pieces) next = wearPiece(next, id) ?? next;
  return next;
}

/** The look with this slot emptied: a top or bottoms falls back to the bound underclothes, the rest to nothing. */
export function takeOff(look: AvatarLook, slot: WardrobeSlot): AvatarLook {
  return { ...look, [fieldOf(slot)]: UNDERCLOTHES };
}

/** A tap on a piece: worn = take it off, else wear it. */
export function togglePiece(look: AvatarLook, id: string): AvatarLook | null {
  const c = getClothing(id);
  if (!c || c.slot === 'hair') return null;
  const slot = c.slot as WardrobeSlot;
  return look[fieldOf(slot)] === id ? takeOff(look, slot) : wearPiece(look, id);
}

// ---- SPARES VIEW (19 Dec): only the pieces held more than once, the spares counted (they will trade later; nothing is sold) ----

/** The groups cut down to pieces with at least one spare; slots left empty are dropped. */
export function spareGroups(groups: readonly WardrobeGroup[]): WardrobeGroup[] {
  const out: WardrobeGroup[] = [];
  for (const g of groups) {
    const pieces = g.pieces.filter((p) => p.spares > 0);
    if (pieces.length > 0) out.push({ ...g, pieces });
  }
  return out;
}

/** All spares in the wardrobe (copies beyond the one kept of each piece). */
export function spareTotal(groups: readonly WardrobeGroup[]): number {
  return groups.reduce((n, g) => n + g.pieces.reduce((m, p) => m + p.spares, 0), 0);
}

// ---- MINE GEAR WORN (19 Dec): the forge-made clothes whose effect counts on the next mine visit ----

/** The mine gear pieces this look wears (data order), none when the switch is off: the same pieces mineWearOf sums at a mine start. */
export function wornMineGear(look: AvatarLook, enabled: boolean = MINE_GEAR_ENABLED): MineGear[] {
  if (!enabled) return [];
  const worn = wornClothing(look);
  return MINE_GEAR.filter((g) => worn.includes(g.id));
}

export interface SetLine {
  set: ClothingSet;
  progress: SetProgress;
}

/** One line per outfit set: owned pieces, worn pieces, total (data order). */
export function setLines(wardrobe: Readonly<Record<string, number>>, look: AvatarLook): SetLine[] {
  return CLOTHING_SETS.map((set) => ({ set, progress: setProgress(set, wardrobe, look) }));
}

// ---- FH1 saved outfits (device only) ----

export const OUTFIT_SLOTS = 4;
export const OUTFITS_KEY = 'ph3d:outfits';

/** A saved outfit: the worn item fields and the three cloth colours. Skin and hair stay as the player has them. */
export interface Outfit {
  pieces: Partial<Record<WornFields, string>>;
  shirt: number;
  legs: number;
  shoes: number;
}

export function captureOutfit(look: AvatarLook): Outfit {
  const pieces: Partial<Record<WornFields, string>> = {};
  for (const f of WORN_FIELDS) pieces[f] = look[f] ?? '';
  return { pieces, shirt: look.shirt, legs: look.legs, shoes: look.shoes };
}

/** How many item pieces an outfit wears (underclothes and empty slots not counted). */
export function outfitPieceCount(o: Outfit): number {
  return WORN_FIELDS.filter((f) => (o.pieces[f] ?? '') !== '').length;
}

/**
 * The look with the outfit put on. A piece with no copy in the wardrobe is skipped: an optional slot is left empty, a top or
 * bottoms keeps what is worn now. `missing` = the skipped ids (the panel says so). Colours come along; the API checks them.
 */
export function applyOutfit(look: AvatarLook, o: Outfit, wardrobe: Readonly<Record<string, number>>): { look: AvatarLook; missing: string[] } {
  const next: AvatarLook = { ...look, shirt: o.shirt, legs: o.legs, shoes: o.shoes };
  const missing: string[] = [];
  for (const f of WORN_FIELDS) {
    const id = o.pieces[f] ?? '';
    if (id === '' || (wardrobe[id] ?? 0) >= 1) {
      next[f] = id;
      continue;
    }
    missing.push(id);
    if (f !== 'top' && f !== 'bottoms') next[f] = '';
  }
  return { look: next, missing };
}

function isOutfit(v: unknown): v is Outfit {
  if (typeof v !== 'object' || v === null) return false;
  const o = v as Record<string, unknown>;
  if (typeof o.shirt !== 'number' || typeof o.legs !== 'number' || typeof o.shoes !== 'number') return false;
  if (typeof o.pieces !== 'object' || o.pieces === null) return false;
  return Object.entries(o.pieces).every(([k, id]) => (WORN_FIELDS as readonly string[]).includes(k) && typeof id === 'string');
}

/** The stored outfits: always OUTFIT_SLOTS entries, null = an empty slot; broken text = all empty. */
export function parseOutfits(text: string | null): (Outfit | null)[] {
  const out: (Outfit | null)[] = Array.from({ length: OUTFIT_SLOTS }, () => null);
  if (!text) return out;
  try {
    const raw: unknown = JSON.parse(text);
    if (!Array.isArray(raw)) return out;
    for (let i = 0; i < OUTFIT_SLOTS; i++) out[i] = isOutfit(raw[i]) ? (raw[i] as Outfit) : null;
  } catch {
    // keep all empty
  }
  return out;
}

export function storeOutfits(list: readonly (Outfit | null)[]): string {
  return JSON.stringify(list.slice(0, OUTFIT_SLOTS));
}

/** Writes them to this device; false = it could not (no storage, full or blocked). */
export function keepOutfits(store: Pick<Storage, 'setItem'> | null, list: readonly (Outfit | null)[]): boolean {
  try {
    store?.setItem(OUTFITS_KEY, storeOutfits(list));
    return store !== null;
  } catch {
    return false;
  }
}
