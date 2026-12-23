// The block types (shared/data/blocks.json, step BG5): data and types only, no rules (blocks.ts has
// those). Blocks stack in the bag like materials (materials.ts adds them with group 'block').

import blockData from '../data/blocks.json';
import worldBlockData from '../data/worldBlocks.json';
import jewelData from '../data/jewelBlocks.json';
import { FAMILY_BLOCKS } from './blockFamilies.ts';
import type { Icon } from './icons.ts';
import type { RoomKind } from './room.ts';
import type { BlockId, MaterialId, Rank } from './types.ts';
import { WILD_FIND_BLOCKS } from './wildFindTypes.ts';

/** WG10 BLOCK FAMILIES (docs/PLAN-WORLD-GAMEPLAY.md 2): soil (shovel), wood (axe), stone and metal (pickaxe), glass (any tool). */
export const BLOCK_FAMILIES = ['soil', 'wood', 'stone', 'glass', 'metal'] as const;
export type BlockFamily = (typeof BLOCK_FAMILIES)[number];

/** An extra item a broken block may drop, besides itself. */
export interface BlockDrop {
  item: MaterialId;
  /** 0 to 1. */
  chance: number;
}

export interface BlockType {
  id: BlockId;
  name: string;
  /** Hits to break it (1 to 8). */
  hardness: number;
  rank: Rank;
  /** WG10: the block FAMILY (sound / break feel, and the tool that breaks it faster: shared/src/toolClass.ts). */
  family: BlockFamily;
  baseValue: number;
  /** True = sold in the Catalog (price = baseValue * 3). The rest comes from drops, later splicing. */
  inCatalog: boolean;
  /** Extra drops besides the block itself (which always comes back). */
  drops: BlockDrop[];
  /** The seed a broken block may drop, and that grows this block when planted (step BG6): `<id>_seed`. */
  seedId: MaterialId | null;
  /** The room kinds it can be placed in. */
  placeIn: RoomKind[];
  icon: Icon;
  /** True = food crops may be planted on it as on soil (dirt, rich soil; step SG4). */
  soilHost?: boolean;
  /** True = only splicing makes this block's seed (not in the packs, step SG1). */
  spliceOnly?: boolean;
  /**
   * LR1 LEGENDARY ROAD: true = this block's seed comes ONLY from its hand-made recipe (splice.json); the general splice rule never hands it
   * out (spliceRule.ts poolOf), so no hashed pair moves and no other pair makes a core or a legendary.
   */
  specialOnly?: boolean;
  /** Random Blocks Pack override. True includes selected blocks whose seeds require splicing. False excludes catalog-only building kits. */
  inPack?: boolean;
  /** Natural finds can have a harvestable seed outside the random seed pool. */
  inSeedPack?: boolean;
  /** K2 (owner 30 Nov): BASIC TERRAIN. Its seed multiplies (a harvest returns BASIC_SEED_GUARANTEED seed + BASIC_SEED_EXTRA_CHANCE extra). */
  basic?: boolean;
  /** W-B8: a basic terrain block's own grow time, ms (BASIC_GROW_MS_MIN..MAX, config/farm.ts); absent = SEED_GROW_MS by rank. */
  growMs?: number;
  /** SH4: true = only the Workshop makes it (stained glass from glass + a dye): never in a pack, no seed (seedId null), not in the catalog. */
  crafted?: boolean;
  /** RB2 JEWEL BLOCKS (shared/src/jewels.ts): a jewel block, SET at the carpentry bench (crafted, no seed, never in a pack). */
  jewel?: boolean;
  /** OWN WORLDS: true = bound to the player (the world lock): never dropped, given or traded. */
  noDrop?: boolean;
  /** True = the block's seed never takes part in a splice. */
  noSplice?: boolean;
  /** STYLE 7: the block's SHAPE ('full' when absent). 'stairs' = a two-step half block, walked as a half step (shared/src/stairs.ts). */
  shape?: BlockShape;
  /** C3 TOY BLOCKS (shared/src/toyBlocks.ts): what the block does. 'song' plays a note when stepped on or punched, 'spring' bounces the
   *  player, 'bell' rings (in the tavern it calls the longest-waiting guest), 'lantern' glows. Absent = a plain block. */
  use?: ToyUse;
  /** C3: tavern appeal of one block of this id in the tavern (copies count half of the one before, like decor). Absent = 0. */
  appeal?: number;
}

/** C3 TOY BLOCKS: the uses. Never random, never money (Q28). D7 (14 Dec, shared/src/toyActions.ts): 'door' opens and shuts on a tap,
 *  'ball' rolls when kicked, 'campfire' is a fire to sit at. */
export type ToyUse = 'song' | 'spring' | 'bell' | 'lantern' | 'door' | 'ball' | 'campfire';

/** STYLE 7: block shapes. 'full' = a cube (the default); 'stairs' = two steps rising toward the cell's facing. D16 (blockShapes.ts):
 *  'fence' and 'pane' = walls along an axis (facing 0 east-west, 1 north-south), 'slab' = a half block walked at n - 0.5.
 *  SPLICE TREE S4: 'post' = a square pillar in the middle of the cell (no axis, no facing): a wall for the player, nothing on top. */
export type BlockShape = 'full' | 'stairs' | 'fence' | 'slab' | 'pane' | 'post';

/** One block standing in a cell of a room's foreground layer (Room.blocks, key "col,row"). */
export interface BlockCell {
  id: BlockId;
  /** Hits taken so far (it heals when it was not hit for BLOCK_HEAL_MS). */
  hits: number;
  /** The time of the last hit (ms). */
  hitAt: number;
  /** STYLE 7: a stairs block's facing = the side it RISES toward: 0 north (row - 1), 1 east, 2 south, 3 west. Absent = 0; full blocks never carry it. */
  facing?: number;
  /** D7 TOY DOOR (toyActions.ts): true = the door stands open (the player walks through it). Absent = shut. Optional: no SAVE bump. */
  open?: boolean;
}

/** blocks.json (hand-written, never reordered), then the SPLICE TREE blocks (blockFamilies.ts, docs/PLAN-SPLICE-TREE.md), then the
 *  BIG-LAND-4 wild finds (wildFindTypes.ts; last, so no earlier block moves). */
export const BLOCK_TYPES: BlockType[] = [...(blockData as BlockType[]), ...FAMILY_BLOCKS, ...WILD_FIND_BLOCKS, ...(jewelData as BlockType[]), ...(worldBlockData as BlockType[])]; // RB2: the jewel blocks (jewels.ts), then the world lock (worlds.ts)

const BY_ID = new Map(BLOCK_TYPES.map((b) => [b.id as string, b]));

export type BlockLookup = (id: string) => BlockType;

export function getBlockType(id: string): BlockType {
  const b = BY_ID.get(id);
  if (!b) throw new Error(`unknown block ${id}`);
  return b;
}

export function isBlockId(id: string): id is BlockId {
  return BY_ID.has(id);
}

/** True = the id is a BASIC TERRAIN block (flag `basic` in blocks.json: dirt, clay, stone, sandstone, rich soil, planks, brick, thatch, hay bale, wicker). */
export function isBasicTerrain(id: string): boolean {
  return BLOCK_TYPES.some((b) => b.id === id && b.basic === true);
}
