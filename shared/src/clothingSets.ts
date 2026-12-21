// EI-R2 OUTFIT SETS (docs/PLAN-EVERYTHING-ITEM.md 5.5): a set = 3 to 5 clothing pieces across slots (ONE per slot), named after a loop
// of the game; each piece is earned or found on its own. Wearing EVERY piece of a set gives a LOOKS-ONLY extra (the renderer's foot
// sparkle in the set colour, the set name on the card): never a stat, never gems. Data shared/data/clothingSets.json. Pure.

import setData from '../data/clothingSets.json';
import type { AvatarLook } from './avatar.ts';
import { getClothing, SLOT_FIELD } from './clothing.ts';
import { isPaletteName, type PaletteName } from './palette.ts';

export interface ClothingSet {
  id: string;
  name: string;
  /** The extra's colour (Endesga 32 name). */
  color: PaletteName;
  /** The game loop it belongs to (tavern, crypt, lake, mine, farm, packs): flavour for the panel. */
  loop: string;
  /** Clothing ids, one per slot, never hair. */
  pieces: string[];
}

/** The problems of set data (empty = valid). */
export function validateSets(raw: readonly object[]): string[] {
  const err: string[] = [];
  const seen = new Set<string>();
  for (const s of raw as readonly Record<string, unknown>[]) {
    const at = String(s.id);
    if (typeof s.id !== 'string' || s.id === '' || seen.has(s.id)) err.push(`${at}: id missing or twice`);
    seen.add(at);
    if (typeof s.name !== 'string' || s.name.trim() === '') err.push(`${at}: name missing`);
    if (typeof s.color !== 'string' || !isPaletteName(s.color)) err.push(`${at}: color is not a palette name`);
    const pieces = Array.isArray(s.pieces) ? (s.pieces as unknown[]) : [];
    if (pieces.length < 3 || pieces.length > 5) err.push(`${at}: 3 to 5 pieces`);
    const slots = new Set<string>();
    for (const id of pieces) {
      const c = typeof id === 'string' ? getClothing(id) : undefined;
      if (!c) err.push(`${at}: unknown piece ${String(id)}`);
      else if (c.slot === 'hair') err.push(`${at}: hair is look data, not a set piece`);
      else if (slots.has(c.slot)) err.push(`${at}: two pieces for the ${c.slot} slot`);
      else slots.add(c.slot);
    }
  }
  return err;
}

function load(raw: readonly Record<string, unknown>[]): readonly ClothingSet[] {
  const errors = validateSets(raw);
  if (errors.length > 0) throw new Error(`clothingSets.json: ${errors.join('; ')}`);
  return raw as unknown as ClothingSet[];
}

export const CLOTHING_SETS: readonly ClothingSet[] = load(setData.sets as Record<string, unknown>[]);

export function getClothingSet(id: string): ClothingSet | undefined {
  return CLOTHING_SETS.find((s) => s.id === id);
}

/** Is this piece worn by the look (in its own slot's field)? */
function isWorn(look: AvatarLook, id: string): boolean {
  const c = getClothing(id);
  return !!c && look[SLOT_FIELD[c.slot]] === id;
}

/** The FIRST set (data order) whose every piece the look wears, or null. Drives the looks-only extra. */
export function wornSet(look: AvatarLook): ClothingSet | null {
  return CLOTHING_SETS.find((s) => s.pieces.every((id) => isWorn(look, id))) ?? null;
}

export interface SetProgress {
  id: string;
  /** Pieces with at least one wardrobe copy. */
  owned: number;
  /** Pieces the look wears now. */
  worn: number;
  total: number;
  complete: boolean;
}

/** How far a player is with a set (the wardrobe panel's line): owned pieces, worn pieces, total. */
export function setProgress(set: ClothingSet, wardrobe: Readonly<Record<string, number>>, look: AvatarLook): SetProgress {
  const owned = set.pieces.filter((id) => (wardrobe[id] ?? 0) >= 1).length;
  const worn = set.pieces.filter((id) => isWorn(look, id)).length;
  return { id: set.id, owned, worn, total: set.pieces.length, complete: worn === set.pieces.length };
}

export type SetNotice =
  | { kind: 'complete'; set: ClothingSet }
  | { kind: 'broken'; set: ClothingSet }
  | { kind: 'one_to_go'; set: ClothingSet; pieceId: string; owned: boolean };

/**
 * R21-CLOTH recognisable set notice (pattern: Habbo "show off" looks, own form): what a change of look means for the outfit sets.
 * Complete wins, then broken, then the set the change moved closest (ONE piece left; `owned` = a copy is in the wardrobe).
 * Pure; the panel only says it. Looks-only, never a stat.
 */
export function setNotice(before: AvatarLook, after: AvatarLook, wardrobe: Readonly<Record<string, number>>): SetNotice | null {
  const was = wornSet(before);
  const now = wornSet(after);
  if (now && now.id !== was?.id) return { kind: 'complete', set: now };
  if (was && !now) return { kind: 'broken', set: was };
  let best: SetNotice | null = null;
  for (const set of CLOTHING_SETS) {
    const left = set.pieces.filter((id) => !isWorn(after, id));
    const leftBefore = set.pieces.filter((id) => !isWorn(before, id));
    if (left.length !== 1 || leftBefore.length <= 1) continue;
    best = { kind: 'one_to_go', set, pieceId: left[0]!, owned: (wardrobe[left[0]!] ?? 0) >= 1 };
    break;
  }
  return best;
}

/** One short line for a set notice (the wardrobe's tap line). */
export function setNoticeText(n: SetNotice): string {
  if (n.kind === 'complete') return `Full set: ${n.set.name}. A ${n.set.color} sparkle follows your steps.`;
  if (n.kind === 'broken') return `${n.set.name} is undone.`;
  const name = getClothing(n.pieceId)?.name ?? n.pieceId;
  return n.owned ? `One to go for ${n.set.name}: wear ${name}.` : `One to go for ${n.set.name}: ${name}.`;
}
