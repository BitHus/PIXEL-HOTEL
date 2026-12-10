// RF RARE FINDS (docs/PLAN-RARE-FINDS-10DEC.md): the 12 rare finds that had no use (crypt bat / skeleton / mimic / Bone King drops,
// the mine's rough jewel, gold nugget and diamond, the legendary tree's golden acorn) are each the STAR ingredient of one crafted decor
// piece (shared/data/furniture/rareFinds.json, recipes.json; Workshop Crafting tab, under its own "Rare finds" header). Decor only: no
// piece pays coins, gold, tokens, xp or items. This file holds the list and the FIRST-FIND line (pure, reads Player.seen: a find's own
// seen entry appears the first time it enters the bag, so no extra flag and no SAVE bump).
import { getMaterialType } from './materials.ts';
import { getFurnitureType } from './furniture.ts';
import type { MaterialId, SeenMap } from './types.ts';

/** One rare find and the piece it is the star of. */
export interface RareFind {
  find: MaterialId;
  piece: string;
}

/** The 12, in Workshop order (crypt by enemy, then the mine, then trees). */
export const RARE_FINDS: readonly RareFind[] = [
  { find: 'moon_membrane', piece: 'moonveil_screen' },
  { find: 'night_pearl', piece: 'nightpearl_orrery' },
  { find: 'grave_ring', piece: 'ringbearer_hand' },
  { find: 'ancient_skull', piece: 'ancestor_shrine' },
  { find: 'gilded_lock', piece: 'gilded_vault_door' },
  { find: 'greedy_heart', piece: 'greedy_guts' },
  { find: 'royal_bone', piece: 'royal_bone_harp' },
  { find: 'kings_heart', piece: 'kings_heart_jar' },
  { find: 'gem', piece: 'jewel_window' },
  { find: 'gold_nugget', piece: 'prospector_pan' },
  { find: 'diamond', piece: 'diamond_prism' },
  { find: 'golden_acorn', piece: 'golden_oak' },
] as const as readonly RareFind[];

export const RARE_FIND_IDS: readonly string[] = RARE_FINDS.map((r) => r.find);
export const RARE_FIND_PIECES: readonly string[] = RARE_FINDS.map((r) => r.piece);
const PIECES = new Set(RARE_FIND_PIECES);
const BY_FIND = new Map(RARE_FINDS.map((r) => [r.find as string, r.piece]));

/** True for one of the 12 crafted rare-find pieces (furniture type id) or its recipe id (the same id). */
export function isRareFindPiece(id: string): boolean {
  return PIECES.has(id);
}

/** The piece a rare find is the star of, or null. */
export function rareFindPiece(findId: string): string | null {
  return BY_FIND.get(findId) ?? null;
}

/** "a night pearl" / "an ancient skull": the find's name in lower case with its article. */
function aName(findId: MaterialId): string {
  const n = getMaterialType(findId).name.toLowerCase();
  return `${/^[aeiou]/.test(n) ? 'an' : 'a'} ${n}`;
}

/** The toast line for the first find of one rare find (workshopOpen = the Workshop is shown by staged discovery). */
export function rareFindLine(findId: MaterialId, workshopOpen: boolean): string {
  const a = aName(findId);
  const first = a.charAt(0).toUpperCase() + a.slice(1);
  return workshopOpen ? `${first}! The workshop can make something of this.` : `${first}! Keep it safe: the workshop will know what to do.`;
}

/**
 * THE FIRST-FIND RULE: the rare finds that are new in `next` (no Player.seen entry in `prev`, one in `next`) and their toast lines, in
 * RARE_FINDS order. A find seen before (also on an old save) never speaks again. Pure.
 */
export function newRareFindLines(prev: SeenMap, next: SeenMap, workshopOpen: boolean): { find: MaterialId; piece: string; line: string }[] {
  if (prev === next) return [];
  return RARE_FINDS.filter((r) => prev[r.find] === undefined && next[r.find] !== undefined).map((r) => ({ find: r.find, piece: r.piece, line: rareFindLine(r.find, workshopOpen) }));
}

/** The rare-find pieces whose star find the player holds right now and that were never made (the Workshop tile's dot and the row
 *  marks; making the piece once puts it in Player.seen and its dot goes). */
export function rareFindsReady(materials: Readonly<Partial<Record<MaterialId, number>>>, seen: SeenMap): string[] {
  return RARE_FINDS.filter((r) => (materials[r.find] ?? 0) > 0 && seen[r.piece] === undefined).map((r) => r.piece);
}

/** The Book line of a find: "Makes: Nightpearl orrery", or null. */
export function rareFindMakesLine(findId: string): string | null {
  const piece = rareFindPiece(findId);
  return piece ? `Makes: ${getFurnitureType(piece).name}` : null;
}
