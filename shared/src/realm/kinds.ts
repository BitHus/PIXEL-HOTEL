// REALM KINDS (B1 S2): what a palette kind is in the block rules. Terrain kinds keep their origin ("t:dirt", "t:stone", "grass"), so a
// later terrain gem source can never pay for placed blocks; placed blocks are "<id>", stairs "<id>@<0-3>", (S4) slabs "<id>@h". Breaking terrain dirt and
// putting it back stores "dirt". bedrock, lava and air are no blocks.
import { isFamilyBlock } from '../blockFamilies.ts';
import { getBlockType, isBlockId } from '../blockTypes.ts';
import { TERRAIN_HARDNESS } from '../config/blocks.ts';
import { REALM_QUICK_DIV } from '../config/realm.ts';
import { isStairsId, stairFacing } from '../stairs.ts';
import { isWildFindId } from '../wildFindTypes.ts';

/** GEN 2 terrain aliases (grid.ts REALM_GEN2_KINDS): a look of their own, but they break as a cheap common block (never a splice-only one). */
const TERRAIN_ALIAS: Readonly<Record<string, string>> = { sand: 'dirt', path: 'dirt', tilled: 'dirt', moss: 'dirt', heath: 'dirt', fence: 'planks', cobble: 'stone' };

/** The blocks.json id a kind breaks as (terrain dirt and grass = dirt, terrain stone = stone, a gen 2 alias its block, a stair = its block), or null (air, bedrock, lava, unknown). */
export function realmBlockId(kind: string): string | null {
  if (kind === 'grass') return 'dirt';
  const raw = kind.startsWith('t:') ? kind.slice(2) : kind.split('@')[0]!;
  const id = kind.startsWith('t:') ? (TERRAIN_ALIAS[raw] ?? raw) : raw;
  return isBlockId(id) ? id : null;
}

/** True for the seeded base kinds (they never pay gems in B1). */
export const isTerrainKind = (kind: string): boolean => kind.startsWith('t:') || kind === 'grass';

/** Only on land do these materials become slopes. Untagged pieces in older builds stay cubes. */
export const isRoofBlock = (id: string): boolean => id === 'roof_tiles' || id === 'slate_roof' || id === 'wood_shingles';
export const isRoofKind = (kind: string): boolean => /@[0-3]$/.test(kind) && isRoofBlock(kind.slice(0, -2));

/** True for a placed stairs kind (no flat top: nothing goes on it). */
export const isStairKind = (kind: string): boolean => kind.includes('@') && isStairsId(kind.split('@')[0]!);

/** SPLICE TREE S4: a splice-tree SLAB (granite slab ...) is stored on the land as "<id>@h" (a half block: drawn half high, nothing on
 *  top). The older slab blocks (stone_slab, terracotta_edge) stay the full land cubes they always were (blocks.test), so no block ever floats. */
export const HALF_SUFFIX = '@h';
const isSlabId = (id: string): boolean => isFamilyBlock(id) && getBlockType(id).shape === 'slab';
/** S4: true for a POST block id (a pillar: nothing on top, never stood on). */
export const isPostId = (id: string): boolean => isBlockId(id) && getBlockType(id).shape === 'post';
/** S4: true for a half slab kind ("<id>@h"). */
export const isHalfKind = (kind: string): boolean => kind.endsWith(HALF_SUFFIX) && isSlabId(kind.slice(0, -HALF_SUFFIX.length));
/** S4: true for a placed post kind. */
export const isPostKind = (kind: string): boolean => !kind.startsWith('t:') && !kind.includes('@') && isPostId(kind);
/** BIG-LAND-4 (19 Dec): a PLACED wild find (wild bush, reed bundle, ice crystal ...) on the land: drawn as its find model, not a cube;
 *  nothing goes on top and nobody stands on it (like a post). One placed under a block before this keeps its cube look (realmMeshCore). */
export const isFindKind = (kind: string): boolean => !kind.startsWith('t:') && !kind.includes('@') && isWildFindId(kind);
/** S4: the land shape of a kind: 'slab' (a half block), 'post' (a pillar), 'find' (a placed wild find's model) or null (a cube, a stair or a roof slope). */
export function realmShapeOf(kind: string): 'slab' | 'post' | 'find' | null {
  return isHalfKind(kind) ? 'slab' : isPostKind(kind) ? 'post' : isFindKind(kind) ? 'find' : null;
}
/** True when nothing goes ON TOP of this kind (no block, no plant, no tree): a stair, a roof slope, a half slab, a post (S4) or a placed find. */
export const realmNoTop = (kind: string): boolean => isStairKind(kind) || isRoofKind(kind) || isHalfKind(kind) || isPostKind(kind) || isFindKind(kind);

/** The kind a placed block is stored as: "<id>", "<id>@<facing 0-3>" for stairs and slopes, "<id>@h" for a slab (S4). */
export function placedKind(blockId: string, facing?: number): string {
  if (isRoofBlock(blockId) || isStairsId(blockId)) return `${blockId}@${stairFacing(facing)}`;
  return isSlabId(blockId) ? `${blockId}${HALF_SUFFIX}` : blockId;
}

/** Hits to break a kind: its block's hardness, with QUICK BREAK ceil(hardness / REALM_QUICK_DIV). Null when it never breaks. */
export function realmHardness(kind: string, quick = false): number | null {
  const id = realmBlockId(kind);
  if (!id) return null;
  const h = TERRAIN_HARDNESS[kind] ?? getBlockType(id).hardness; // W-B8: a terrain kind may be harder than the block it drops as
  return quick ? Math.max(1, Math.ceil(h / REALM_QUICK_DIV)) : h;
}

/** True when food crops grow on this kind (blocks.json soilHost: dirt, rich soil; grass counts as dirt). */
export function realmSoilHost(kind: string): boolean {
  const id = realmBlockId(kind);
  return id !== null && getBlockType(id).soilHost === true;
}
