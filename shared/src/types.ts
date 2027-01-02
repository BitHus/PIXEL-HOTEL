// Plain data types from the brief (sections 5, 7, 8, 9, 10). No logic here.

import type { BugId } from './bugTypes.ts';
import type { Icon } from './icons.ts';
import type { SurpriseTier } from './config/surprise.ts';
import type { PlainChestId } from './plainChests.ts';
import type { SurpriseSourceId } from './surprise.ts';

// ---------- Common ----------
export type Facing = 'down' | 'right' | 'up' | 'left';
export interface Point {
  x: number;
  y: number;
}
/** Axis-aligned rectangle in world px: top-left corner plus size. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** Random number source passed into rules: returns a float in [0, 1). */
export type Rng = () => number;

// ---------- Rooms and styles (section 5) ----------
// Room and RoomKind live in room.ts.

export type StyleKind = 'floor' | 'wall';

export interface StyleType {
  id: string;
  kind: StyleKind;
  name: string;
  baseValue: number;
  inCatalog: boolean;
  appeal: number;
}

// ---------- Furniture (section 7) ----------
export type PlaceIn = 'hotel' | 'shop' | 'both' | 'farm';
/** The four ranks of every item, material, crop, food, ore, gem and furniture type (step 9e). */
export type Rank = 'common' | 'rare' | 'ultra_rare' | 'legendary';

/**
 * A placeholder box, for the 'down' facing. (dx, dy) is the front-left corner of the box on the
 * floor, relative to the anchor (dy <= 0 goes back). w and d are its size on the floor, z its
 * height above the floor and h the height of its front face. It is drawn as a front face (w by
 * h, darker) with a top face (w by d, lighter) above it. color is a palette index.
 */
export interface ArtBox {
  dx: number;
  dy: number;
  w: number;
  d: number;
  z: number;
  h: number;
  color: number;
  /** Optional part name: 'pillow' (where a lying head goes), 'cover' (drawn again over a lying avatar). */
  role?: 'pillow' | 'cover';
}

export type FurnitureArt = { boxes: ArtBox[] } | { sprite: string };

/** What a tap on a placed piece does (step 9g-2): switch a light or fire, play a tune, show the time, open the Avatar panel, the cat's basket, or a pastime (darts, dice). */
export type UseKind = 'toggle' | 'fire' | 'music' | 'clock' | 'mirror' | 'pet' | 'darts' | 'dice' | 'none';

export interface FurnitureType {
  id: string;
  name: string;
  /** The inventory icon (step BG2). */
  icon: Icon;
  category: string;
  theme: string;
  placeIn: PlaceIn;
  /** Shop decoration value, else 0. */
  appeal: number;
  /** Footprint on the floor in px. */
  w: number;
  d: number;
  /** For drawing only, px. */
  height: number;
  blocks: boolean;
  sittable: boolean;
  surface: boolean;
  onSurface: boolean;
  /** True for small decor on a surface (candle, lamp, plant, jug): it stands at ANY point on the top of the surface item (4 px snap), not on a cell. Register and tap stand leave it off. */
  freeOnSurface?: boolean;
  /**
   * FP1 (owner 4 Dec): small decor and every wall piece is placed FREE, not on the grid (freePlace.ts): any 4 px point of the floor or of ANY top, turned in 15 degree
   * steps; wall pieces along any wall face. A placeFree piece never blocks walking and is never a seat or a station. The flag is checked against the rule of thumb in placeFreeRule.ts.
   */
  placeFree?: boolean;
  /**
   * FP1: this piece has a flat TOP that free decor may stand on: h = its height above the floor (px, 32 px = one cell). dx, dy, w, d = the usable rectangle from the
   * anchor for the 'down' facing (missing = the whole footprint). Every `surface` type has one; shelves, cases and the mantel have one without being a `surface` (nothing structural stands there).
   */
  top?: { h: number; dx?: number; dy?: number; w?: number; d?: number };
  /** FP1: a wall piece that may hang over a window (curtains). Every other wall piece keeps the window free. */
  overWindow?: boolean;
  wall: boolean;
  facings: Facing[];
  /** Where a customer stands, relative to the anchor. Default { dx: 0, dy: 24 }. */
  standPoint: { dx: number; dy: number };
  /** Places to sit or lie (step 5b), relative to the anchor for the 'down' facing; turned with the item. */
  seats: Seat[];
  baseValue: number;
  rank: Rank;
  inCatalog: boolean;
  /** True for the shop counter (step 7): it can be moved and rotated, never picked up or sold. */
  noPickup?: boolean;
  /** True for the counter: the shopkeeper stands behind it (behindPoint) to take payments, so that
   *  spot must stay reachable from the door (canPlace). */
  servedFromBehind?: boolean;
  /** OA-6: a bar extension piece (one cell, surface): it must touch the counter or another piece in a straight line, same facing (barExtension.ts). Register, taps and mugs may stand on it; it is picked up freely. */
  barExtension?: boolean;
  /**
   * MODULAR BAR (owner 19 Nov): 'bar' = a one-cell bar piece that joins its neighbours like a wall (barTiles.ts picks the straight, end or corner art by the
   * bar pieces around it; the renderer draws that tile). Rules see every piece as a counter of its own (servedFromBehind, surface).
   */
  autotile?: 'bar';
  /** Where each slot's goods stand when the item faces down (bottom middle of the good, drawn px
   *  from the anchor: on a shelf board, inside a case). Other facings and types without it: spread
   *  along the top. */
  slotSpots?: { dx: number; dy: number }[];
  /** OA-2: the safe area of the DRAWN table top for dishes, mugs and coins, in footprint coordinates from the anchor (dx, dy = its top-left, w, d). A round table's
   *  art top is only its front part of the square footprint. Missing = the footprint. Used by tableSpots.ts. */
  topFace?: { dx: number; dy: number; w: number; d: number };
  /** C5 SHOWCASE (showcase.ts): what this piece shows off. 'items' = up to showSlots things moved out of the bag (curio shelf); 'fish' = one species
   *  of Player.fishRecords, read live (best-catch plaque); 'jewel' = one jewel block moved out of the bag (RB4 jewel plinth); 'tank' = an aquarium: the
   *  fish you put in, moved out of the bag, else your best catches by themselves; 'trophy' = one species for good (showFish), its record read live.
   *  Missing = not a showcase piece. */
  show?: 'items' | 'fish' | 'jewel' | 'bug' | 'tank' | 'trophy';
  /** The species of a wall trophy (fishTrophy.ts). */
  showFish?: string;
  /** C5: how many things a showcase piece shows (missing = 1). */
  showSlots?: number;
  /** F1: the Tavern claw cabinet (claw.ts): a tap opens the claw panel. */
  claw?: boolean;
  /** F1: bound to the player (claw prizes, owner Q60 open): never dropped or traded. */
  noDrop?: boolean;
  /** EV3 event decor: the 3D model of this OTHER type id is drawn for this piece (a reused model, e.g. a Midwinter copy of the candle stand), until it gets its own. */
  modelOf?: string;
  /** EV3 event decor: palette name of a soft tint laid over the reused model (render hook; missing = the model's own colours). */
  tint?: string;
  /** True for the brewing barrel (step 9t): crops go in, mugs come out (brewing.ts). */
  brews?: boolean;
  /** True for the keg rack and the cellar cask (step K2): it holds casks, each ripening mugs of one drink (casks.ts). */
  casks?: boolean;
  /** How many casks it holds when that is not CASK_SLOTS: 1 for the loose cellar cask (no skill adds a place to it: it IS one cask). */
  caskSlots?: number;
  /** True for the stove (step K1): crops go in, dishes come out in real time (cooking.ts). */
  cooks?: boolean;
  /** True for the tap stand (step T1): TAP_SLOTS taps, each holds one brewed drink (taps.ts). It stands ON the bar. */
  taps?: boolean;
  /** 3e FOOD STASH: true for the serving hatch: STASH_SLOTS slots, each holds plates of ONE cooked dish (stash.ts). A dish is on the menu only while a slot holds it. */
  stash?: boolean;
  /** THE TAVERN LOOP: true for the food counter: a stash piece that stands ON the bar. It is filled first and guests are served from it before the hatch (stash.ts). */
  foodCounter?: boolean;
  /** True for the register (step T1): the till on the bar; a tap opens Serve / Menu / Sell and collected coins fly into it. */
  till?: boolean;
  /** True for the prep table (step T1): inside the kitchen zone and next to a stove it adds dishes to a batch (kitchen.ts). */
  preps?: boolean;
  /** True for the hand mill (stations.ts): grain becomes flour, beet becomes sugar. */
  mills?: boolean;
  /** True for a placed oven (stations.ts): it bakes like the kitchen's own bread oven. */
  bakes?: boolean;
  /** True for kitchen furniture (step T1): pantry, sink, serving hatch, prep table. Only for the Room panel and the Book text; no rule. */
  kitchen?: boolean;
  /** A light source (atmosphere step): the client draws a warm pool around the item. Drawing only. */
  light?: LightSource;
  /** What a tap does in play mode (step 9g-2). Absent = nothing. 'toggle' and 'fire' keep an on/off state on the item (FurnitureItem.on). */
  use?: UseKind;
  /** For use 'music': the tune id in shared/data/tunes.json. */
  tune?: string;
  /** A small fish swimming in the item (the fish tank; step 9f). Drawing only: dx and z (px) of its start, size, how far it swims, colour. */
  swim?: { dx: number; z: number; w: number; h: number; range: number; color: number };
  art: FurnitureArt;
}

/** A light pool: radius in world px, color a palette index, flicker 0 (steady) to 1 (a candle). */
export interface LightSource {
  radius: number;
  color: number;
  flicker: number;
}

export type SeatPoseKind = 'sit' | 'lie';

/** A seat for the 'down' facing: (dx, dy) from the anchor; for 'lie' it is the middle of the body. */
export interface Seat {
  dx: number;
  dy: number;
  pose: SeatPoseKind;
}

export interface FurnitureItem {
  uid: number;
  typeId: string;
  ownerId: number;
  /** null = in the inventory. */
  roomId: number | null;
  /** Anchor: bottom center of the footprint, world px. */
  x: number;
  y: number;
  facing: Facing;
  /** null, or the uid of the surface item it stands on. */
  onItemUid: number | null;
  /** On/off state of a usable piece (use 'toggle' or 'fire', step 9g-2, save 28). Absent = on (isOn in itemUse.ts). */
  on?: boolean;
  /** FP1 (SAVE 54): extra turn of a placeFree floor or surface piece, whole degrees the way the facings turn (90 = from 'down' to 'right'), a multiple of PLACE_FREE_ROT_STEP. Absent = 0. */
  rot?: number;
  /**
   * FP1 (SAVE 54): the wall face a wall piece hangs on when it is NOT a back wall: 'left' / 'right' / 'front' (wallFaces.ts). Then (x, y) is the point on the floor edge under
   * the piece's middle and `z` is the height of its bottom above the floor (px). Absent = a back wall band as before (y holds the height inside the band).
   */
  wallSide?: 'left' | 'right' | 'front';
  z?: number;
  /** C5 SHOWCASE (optional, no SAVE bump): one id or null per slot. An 'items' piece holds ONE of each id outside the bag (ledger 'display'; back to the
   *  bag when the piece is picked up); a 'fish' piece names a species of Player.fishRecords (nothing is held, the record is read live); an aquarium holds the fish you put in it. */
  /** `fishSizes`: per slot, the size of a fish on show (missing = medium). */
  shown?: { ids: (string | null)[]; fishSizes?: (FishSizeCount | null)[] };
}

// ---------- Avatars (section 8) ----------
// Avatar, AvatarLook and AvatarState live in avatar.ts.

// ---------- Economy (section 9) ----------
/** Dungeon materials (section 10). */
/** The blocks (shared/data/blocks.json, step BG5). They stack in the bag like materials. */
export type BlockId = 'dirt' | 'clay' | 'thatch' | 'planks' | 'stone' | 'glass' | 'brick' | 'lantern_block' | 'mossy_stone' | 'cinder_block'
  | 'sandstone' | 'hay_bale' | 'wicker' | 'copper_plate' | 'rich_soil' | 'marble' | 'frost_brick' | 'rune_stone' | 'amber_block' | 'lava_glass' | 'quartz' | 'obsidian'
  | 'plank_stairs' | 'oak_stairs' | 'song_block' | 'spring_cushion' | 'call_bell'
  // LR1 the legendary road: three ultra rare cores and the two legendary blocks.
  | 'sunstone' | 'starcore' | 'tidestone' | 'hearthstar' | 'moonwell'
  | 'world_lock' // OWN WORLDS (worlds.ts): locks a wild world
  // MORE BLOCKS 10 DEC (owner "more blocks and items"): building sets, nature, cosy and festive, two glowing ultra rares (docs/NOTES.md MORE BLOCKS 10 DEC).
  | 'roof_tiles' | 'cobblestone' | 'half_timber' | 'birch_planks' | 'oak_log' | 'hedge_block' | 'snow_block'
  | 'slate_roof' | 'wood_shingles' | 'castle_stone' | 'herringbone' | 'lattice' | 'moss_block' | 'gingerbread' | 'woven_rug'
  | 'leaded_window' | 'flower_bed' | 'toadstool' | 'gift_box' | 'banner_block' | 'star_lantern' | 'firefly_hedge' | 'glowshroom' | 'aurora_glass'
  // D7 TOY BLOCKS (14 Dec, toyActions.ts): a door, a ball and a campfire.
  | 'toy_door' | 'kick_ball' | 'campfire_block'
  // D16 BLOCK SHAPES (blockShapes.ts): a fence, a slab and a window pane.
  | 'plank_fence' | 'stone_slab' | 'window_pane'
  | 'dock_planks' | 'pale_gravel' | 'landing_stairs'
  | 'limewash' | 'grape_trellis' | 'terracotta_edge'
  | 'shell_tile' | 'rope_post' | 'sea_brick' | 'granite'
  // BIG-LAND-4 WILD FINDS (shared/data/wildFinds.json): natural build pieces of the land, by biome, and the mushroom ring's gift.
  | 'wild_bush' | 'berry_bush' | 'clover_patch' | 'wildflowers' | 'golden_clover' | 'reed_bundle' | 'cattails' | 'sea_pebbles' | 'driftwood_log'
  | 'pearl_shell' | 'pine_shrub' | 'frost_fern' | 'frosted_stone' | 'ice_crystal' | 'fairy_cap'
  // SPLICE TREE S1 (shared/data/blockFamilies.json): bases, work agents and the worked stone blocks.
  | 'sand' | 'chalk' | 'flint' | 'mortar' | 'grit' | 'lichen'
  | 'stone_bricks' | 'granite_bricks' | 'sandstone_bricks' | 'chalk_bricks' | 'flint_wall' | 'marble_bricks'
  | 'polished_stone' | 'polished_granite' | 'polished_sandstone' | 'polished_flint' | 'polished_marble'
  | 'mossy_granite' | 'mossy_sandstone' | 'mossy_chalk' | 'mossy_stone_bricks' | 'mossy_granite_bricks' | 'granite_tiles' | 'chalk_tiles'
  // SPLICE TREE S2: wood and made bases, the tiles / carved / weathered agents and their worked blocks.
  | 'kaolin' | 'bog_oak' | 'terracotta' | 'glaze' | 'whetstone' | 'rock_salt'
  | 'glazed_terracotta' | 'porcelain' | 'parquet' | 'birch_parquet' | 'bog_oak_parquet' | 'glazed_sandstone' | 'glazed_marble' | 'glazed_roof_tiles'
  | 'carved_planks' | 'carved_oak' | 'carved_bog_oak' | 'carved_stone' | 'carved_granite' | 'carved_sandstone' | 'carved_chalk' | 'carved_marble'
  | 'carved_terracotta' | 'carved_brick' | 'carved_stone_bricks' | 'carved_porcelain'
  | 'weathered_planks' | 'weathered_birch' | 'weathered_oak' | 'weathered_bog_oak' | 'weathered_stone' | 'weathered_granite' | 'weathered_sandstone'
  | 'weathered_chalk' | 'weathered_terracotta' | 'verdigris' | 'weathered_stone_bricks' | 'mossy_carved_stone' | 'worn_parquet'
  // SPLICE TREE S3: the pigments (madder, weld, woad multiply; the mixed ones are spliced) and the dyed plaster, planks, rugs, roof tiles, porcelain.
  | 'madder' | 'weld' | 'woad' | 'marigold' | 'sap_green' | 'mulberry' | 'gall_ink'
  | 'red_plaster' | 'yellow_plaster' | 'blue_plaster' | 'orange_plaster' | 'green_plaster' | 'purple_plaster' | 'black_plaster'
  | 'red_planks' | 'yellow_planks' | 'blue_planks' | 'orange_planks' | 'green_planks' | 'purple_planks' | 'tarred_planks'
  | 'yellow_rug' | 'blue_rug' | 'orange_rug' | 'green_rug' | 'purple_rug' | 'black_rug'
  | 'yellow_roof_tiles' | 'blue_roof_tiles' | 'orange_roof_tiles' | 'green_roof_tiles' | 'purple_roof_tiles' | 'black_roof_tiles'
  | 'red_porcelain' | 'yellow_porcelain' | 'blue_porcelain' | 'orange_porcelain' | 'green_porcelain' | 'purple_porcelain' | 'black_porcelain'
  // SPLICE TREE S4: slate (multiplies), the form agents tread / ledge / stake, and the stairs, slabs and posts of 17 materials.
  | 'slate' | 'tread' | 'ledge' | 'stake'
  | 'slate_stairs' | 'stone_stairs' | 'cobblestone_stairs' | 'granite_stairs' | 'sandstone_stairs' | 'chalk_stairs' | 'marble_stairs' | 'brick_stairs'
  | 'stone_brick_stairs' | 'granite_brick_stairs' | 'sandstone_brick_stairs' | 'mossy_stone_brick_stairs' | 'birch_stairs' | 'bog_oak_stairs'
  | 'terracotta_stairs' | 'thatch_stairs'
  | 'slate_slab' | 'cobblestone_slab' | 'granite_slab' | 'sandstone_slab' | 'chalk_slab' | 'marble_slab' | 'brick_slab' | 'stone_brick_slab'
  | 'granite_brick_slab' | 'sandstone_brick_slab' | 'mossy_stone_brick_slab' | 'plank_slab' | 'birch_slab' | 'bog_oak_slab' | 'terracotta_slab' | 'thatch_slab'
  | 'slate_post' | 'stone_post' | 'cobblestone_post' | 'granite_post' | 'sandstone_post' | 'chalk_post' | 'marble_post' | 'brick_post' | 'stone_brick_post'
  | 'granite_brick_post' | 'mossy_stone_brick_post' | 'plank_post' | 'birch_post' | 'bog_oak_post' | 'terracotta_post'
  // SPLICE TREE S5: the scarce agents (found only, never multiply, never in a pack) and the rare works rimed / ember / gilded.
  | 'rime' | 'cinder' | 'gilt'
  | 'rimed_stone' | 'rimed_granite' | 'rimed_slate' | 'rimed_chalk' | 'rimed_marble' | 'rimed_glass' | 'rimed_stone_bricks'
  | 'ember_stone' | 'ember_granite' | 'ember_slate' | 'ember_flint' | 'ember_brick' | 'ember_stone_bricks'
  | 'gilded_marble' | 'gilded_granite' | 'gilded_porcelain' | 'gilded_obsidian' | 'gilded_slate' | 'gilded_bog_oak' | 'gilded_terracotta'
  // RB2 / RB5 JEWEL BLOCKS (shared/src/jewels.ts): SET at the carpentry bench from mine finds + rare works; no seed, never in a pack.
  | 'cinderheart' | 'tarnwater' | 'fernlight' | 'honeyknot' | 'sunvault' | 'stillfrost'
  // RB7 SEVENFOLD (jewels.ts): the legendary many-colour jewel, set from all six + a Hearthstar or Moonwell block.
  | 'sevenfold'
  | StainedGlassId;
/** SH1 DYES: the eight palette colours a dye comes in (one dye item and one stained glass block each, crafted at the Workshop's Dye tub tab). */
export type DyeColour = 'red' | 'orange' | 'yellow' | 'green' | 'blue' | 'purple' | 'white' | 'black';
export type DyeId = `${DyeColour}_dye`;
/** SH4: a see-through tinted glass block (blocks.json crafted: true, no seed), made from clear glass and a dye. */
export type StainedGlassId = `${DyeColour}_glass`;
export type BaseMaterialId =
  | 'bone'
  | 'cloth'
  | 'crystal'
  | 'wood'
  | 'throne_piece'
  // The dig mine (MG-3).
  | 'coal'
  | 'gold_nugget'
  | 'diamond'
  // Enemy drops (step 9e): one per rank for every enemy type.
  | EnemyDropId
  // The mine and the forge (section 10c, step 9c).
  | OreId
  | BarId
  | 'gem'
  // EV3-1 MIDWINTER LIGHTS (events/midwinter.ts): the bough from a realm tree felled during the event, and the dated keepsake stamp.
  | 'pine_bough'
  | 'midwinter_stamp_2026'
  // EV3 event tickets (events/midwinterTickets.ts): earned by serving while Midwinter Lights runs, spent at its event stall on limited decor.
  | 'midwinter_ticket'
  // L14b CARNIVAL TICKET (carnival.ts, flag CARNIVAL_ENABLED): a plain bag item earned by quests, one per game; tradeable later.
  | 'carnival_ticket'
  // L2c: a WIN TOKEN of a carnival game booth (carnivalGames.ts): the prize booth turns one into one prize roll. A plain bag item.
  | 'carnival_token'
  // RT2 TODAY'S CRYPT (dungeon/dailyRun.ts): the first clear of a day's crypt gives one; shards make fixed crypt decor (recipes.json).
  | 'crypt_shard'
  // RB6 DOWSING LANTERN (dowsing.ts): carried in the bag, it glows brighter near rare mine nodes and rare-agent rock.
  | 'dowsing_lantern'
  // RB7 SEVENFOLD (jewels.ts): the two halves set first (the bench holds four kinds): three warm jewels, three cool jewels.
  | 'sunward_setting'
  | 'moonward_setting'
  // L2e S3 THE BIG CATCH (bigCatch.ts): the keepsake everyone who helped land the Old One gets once.
  | 'old_one_scale'
  // L14c: the legendary carnival prizes, tiny follower pets (bag items for now; the follower art and rig come later).
  | 'pet_ember_mouse'
  | 'pet_lantern_moth'
  | 'pet_pocket_dragon'
  // The kiwi (SAVE 82, trophies.json showpieces): earned, bound to the player.
  | 'pet_kiwi'
  // SAVE 83, the same way: the fox, the star ray and the sky serpent.
  | 'pet_fox' | 'pet_star_ray' | 'pet_sky_serpent'
  // LEARNING RECIPES (SAVE 74): five ingredients gathered on the way (materials.json, recipeKnown.ts RECIPE_INGREDIENTS).
  | 'hop_cone' | 'river_mint' | 'sea_kelp' | 'cave_salt' | 'wild_honey'
  // THE KITCHEN CHAIN (SAVE 75, stations.ts): what the mill and the prep table make.
  | 'flour' | 'sugar' | 'dough' | 'raw_kroket'
  // SH1: the dyes (materials.json, crafted at the Dye tub from crops and coal).
  | DyeId;
export type EnemyDropId =
  | 'slime_gel' | 'sticky_core' | 'royal_jelly' | 'slime_crown'
  | 'bat_wing' | 'echo_fang' | 'moon_membrane' | 'night_pearl'
  | 'bone_dust' | 'rusty_buckle' | 'grave_ring' | 'ancient_skull'
  | 'chest_hinge' | 'mimic_tongue' | 'gilded_lock' | 'greedy_heart'
  | 'royal_bone' | 'king_seal' | 'crown_shard' | 'kings_heart';
export type OreId = 'copper_ore' | 'iron_ore' | 'silver_ore' | 'gold_ore' | 'cobalt_ore' | 'mithril_ore';
export type BarId = 'copper_bar' | 'iron_bar' | 'silver_bar' | 'gold_bar' | 'cobalt_bar' | 'mithril_bar';
/** Farm goods (section 10b, step 9b): seeds (crops.json), crops (crops.json) and food (food.json). */
export type CropSeedId = 'turnip_seed' | 'potato_seed' | 'carrot_seed' | 'pumpkin_seed' | 'glowcap_spore'
  | 'beet_seed' | 'leek_seed' | 'onion_seed' | 'pepper_seed' | 'berry_seed' | 'brown_cap_seed' | 'sunmelon_seed' | 'honey_root_seed'
  // MI-8 FIELD AND CASK
  | 'barley_seed' | 'cabbage_seed' | 'parsnip_seed' | 'butter_squash_seed' | 'hedge_plum_seed' | 'emberroot_seed'
  | 'wheat_seed';
/** Every block has a seed (step BG6): `<block id>_seed`; planted, it grows blocks. */
export type BlockSeedId = `${BlockId}_seed`;
/** Seeds that only splicing makes (step BG7, shared/data/spliceSeeds.json): they grow drinks, furniture, clothes and rarer goods. */
export type SpliceSeedId =
  | 'flaxbloom_seed' | 'hopvine_seed' | 'honeybloom_seed' | 'vine_bench_seed' | 'mohawk_seed' | 'baggy_seed' | 'tunic_seed'
  | 'gilded_chair_seed' | 'honey_table_seed' | 'ember_lamp_seed' | 'amberbud_seed' | 'spiritbrew_seed' | 'heartwood_throne_seed'
  | 'sweetmead_seed' | 'nettle_wine_seed' | 'briar_beer_seed' | 'frost_cider_seed' | 'ember_stout_seed' | 'moonmilk_porter_seed'
  | 'belt_seed' | 'apron_seed' | 'braids_seed' | 'tabard_seed' | 'cloak_seed' | 'kilt_seed' | 'wayfarer_cloak_seed' | 'moonweave_seed' | 'top_knot_seed'
  | 'hearth_stool_seed' | 'cask_table_seed' | 'trestle_bench_seed' | 'rug_runner_seed' | 'candle_stand_seed' | 'banner_stand_seed' | 'candelabra_seed'
  | 'wine_rack_seed' | 'hunters_table_seed' | 'cushion_bench_seed' | 'coat_rack_seed' | 'lord_chair_seed' | 'feast_table_seed' | 'iron_brazier_seed'
  // MI-1: the Starcanopy bed (special recipe only).
  | 'starcanopy_bed_seed'
  // MI-6: the Greenleaf wings (special recipe only).
  | 'greenleaf_wings_seed'
  // MI-14: the Hurdy-gurdy (special recipe only).
  | 'hurdy_gurdy_seed';
/** WG1: the realm's tree kinds (shared/data/trees.json); a tree is an entity on a host block, never voxels (shared/src/realm/trees.ts). */
export type TreeKindId = 'oak' | 'birch' | 'pine' | 'willow' | 'rowan';
/** WG1: a SAPLING is a seed item (`<tree>_sapling`): planted in the realm it grows a tree entity, never a block plant. */
export type SaplingId = `${TreeKindId}_sapling`;
export type SeedId = CropSeedId | BlockSeedId | SpliceSeedId | SaplingId;
export type CropId = 'turnip' | 'potato' | 'carrot' | 'pumpkin' | 'glowcap'
  | 'beet' | 'leek' | 'onion' | 'pepper' | 'berry' | 'brown_cap' | 'sunmelon' | 'honey_root'
  // MI-8 FIELD AND CASK
  | 'barley' | 'cabbage' | 'parsnip' | 'butter_squash' | 'hedge_plum' | 'emberroot'
  | 'wheat';
export type FoodId = 'roasted_turnip' | 'potato_stew' | 'carrot_soup' | 'pumpkin_pie' | 'glowcap_broth' | 'grilled_perch' | 'carp_stew' | 'eel_pie'
  | 'pickled_beets' | 'beet_stew' | 'leek_broth' | 'onion_tart' | 'pepper_roast' | 'berry_pudding' | 'cap_skewers' | 'hearty_hotpot' | 'sunmelon_tart' | 'honeyed_roots'
  // MI-2 FISH KITCHEN (docs/PLAN-MORE-ITEMS-10DEC.md): ten dishes from fish that had no dish.
  | 'mudfin_fritters' | 'minnow_skewers' | 'goby_crisps' | 'smoked_dace' | 'loach_leek_pot' | 'catfish_chowder' | 'glowgill_broth'
  | 'frostfin_on_leeks' | 'peppered_pike' | 'sturgeon_roast'
  // MI-8 FIELD AND CASK: six dishes from the new crops.
  | 'barley_broth' | 'parsnip_mash' | 'stuffed_cabbage' | 'squash_bake' | 'plum_dumplings' | 'emberroot_roast'
  // MI-12b SHORE SUPPER (18 Dec): one dish per MI-12 land-water fish.
  | 'sunspot_fry' | 'shiner_glaze' | 'mistveil_soup' | 'tench_pie' | 'stormwhisker_stew' | 'gar_steak' | 'koi_glaze' | 'northlight_supper'
  // MI-15 HEARTH SUPPER (18 Dec): six winter supper dishes from crops that exist.
  | 'hearth_porridge' | 'root_hash' | 'winter_roots_bake' | 'spiced_plum_pudding' | 'pepper_pot' | 'ember_hearth_pie'
  // LEARNING RECIPES (SAVE 74): twelve dishes with their own way to be learned (recipePages.json).
  | 'salt_crust_potatoes' | 'kelp_barley_broth' | 'minted_mash' | 'bone_broth' | 'salt_baked_dace' | 'miners_pasty' | 'honey_cakes' | 'smoked_trout'
  | 'puddocks_stew' | 'full_garden_pie' | 'lantern_feast' | 'long_table_roast'
  // THE KITCHEN CHAIN (SAVE 75): two loaves from the oven and the kroket.
  | 'bread' | 'sukerbole' | 'kroket'
  | SlotFoodId;
/** TC 7 free-slot dishes (slotRecipes.ts expands template x family member into `<template>_<member>`). */
export type SlotFoodId = `${'root_pot' | 'root_roast'}_${CropId}` | `fruit_glaze_${CropId}` | `fish_pie_${FishId}`;
/** The lakeside (section 10d, step 9f): fish (fish.json) and the things fished up (also fish.json), and what trees give besides wood. */
export type FishId =
  | 'mudfin' | 'reed_minnow' | 'pebble_perch' | 'silver_dace' | 'pond_loach'
  | 'lantern_carp' | 'stripe_pike' | 'moss_catfish' | 'copper_trout'
  | 'moonscale_eel' | 'glass_sturgeon' | 'old_king_barbel'
  // WA4: the place / weather / night fish (fish.json `only`)
  | 'dune_goby' | 'sandglass_carp' | 'bark_chub' | 'fernback_trout' | 'grotto_blindfish' | 'flint_bass'
  | 'icebell_minnow' | 'frostfin_char' | 'drizzle_darter' | 'glowgill'
  // MI-12 NEW WATERS: the midday, dusk and dawn fish and a prize per water (all `only`)
  | 'sunspot_bream' | 'ember_shiner' | 'mistveil_roach' | 'clover_tench' | 'stormwhisker' | 'lodestone_gar' | 'mirage_koi' | 'northlight_char'
  // 30 Dec THE FUNNY TWELVE: eight ultra rare, four legendary
  | 'pincushion_puffer' | 'bootfish' | 'pearl_angler' | 'bumble_angelfish' | 'veil_ghostfish' | 'dragonfin' | 'knightfin' | 'squire_swordfish'
  | 'cask_carp' | 'big_tipper' | 'rainbow_wrasse' | 'nightsky_betta';
export type ThingId = 'old_boot' | 'driftwood' | 'shell' | 'glass_bottle' | 'pearl' | 'sunken_crown'
  // MI-12 flotsam
  | 'cork_float' | 'rusty_key' | 'message_bottle' | 'seaglass_heart';
/** THE FISHMONGER'S BAIT (SAVE 87, fishBaits.json). */
export type ShopBaitId = 'bait_crumbs' | 'bait_grub' | 'bait_shrimp';
/** RARE FINDS OF THE WATER (SAVE 88, fishFinds.ts): the scale the fishmonger trades for, and the one treasure. */
export type FishFindId = 'merrow_scale' | 'drowned_star';
/** How many fish of one kind in the bag are small, large and huge; the rest of the stack is medium (fishMarket.ts). */
export interface FishSizeCount {
  small: number;
  large: number;
  huge: number;
}
export type TreeDropId = 'resin' | 'amber' | 'golden_acorn';
/**
 * Every stackable good: the dungeon materials plus the farm's seeds, crops and food (step 9b). They
 * all live in Player.materials, stack in the bag's Materials tab and go through the ledger.
 */
/** The tavern's drinks (step 9t, shared/data/drinks.json): brewed in a barrel, served by the mug. */
/** The drinks drinks.json brews (fresh). */
export type BaseDrinkId = 'root_ale' | 'carrot_cider' | 'pumpkin_stout' | 'glowcap_tonic'
  | 'sweetmead' | 'nettle_wine' | 'briar_beer' | 'frost_cider' | 'ember_stout' | 'moonmilk_porter' | 'pinewarm_cider'
  // MI-8 FIELD AND CASK
  | 'barley_bitter' | 'harvest_porter' | 'plum_wine' | 'emberroot_toddy'
  // LEARNING RECIPES (SAVE 74)
  | 'hedgerow_ale' | 'riverbank_cordial' | 'tidewater_sour' | 'lampblack_ale' | 'golden_hive_ale' | 'bramble_hop' | 'gravelight_stout' | 'kings_mead';
/** How far a drink has ripened in a cask (step K2): fresh is the plain drink. */
export type DrinkTier = 'aged' | 'vintage' | 'reserve';
/** A drink item: the plain drink, or its aged / vintage tier (`root_ale_aged`, built from drinks.json by materials.ts). */
export type DrinkId = BaseDrinkId | `${BaseDrinkId}_${DrinkTier}`;
export type MaterialId = BaseMaterialId | BugId | BlockId | SeedId | CropId | FoodId | FishId | ThingId | ShopBaitId | FishFindId | TreeDropId | DrinkId;
/** What kind of stackable good it is. */
export type MaterialGroup = 'block' | 'material' | 'seed' | 'crop' | 'food' | 'fish' | 'thing' | 'drink';

export interface MaterialType {
  id: MaterialId;
  name: string;
  baseValue: number;
  /** Old placeholder colour (palette index); the icon below is what items show since BG2. */
  color: number;
  /** The item's square icon (step BG2). */
  icon: Icon;
  rank: Rank;
  group: MaterialGroup;
  /** ROOM DROPS: true = this item can never be dropped on the ground (untradeable). Set for nothing yet. */
  noDrop?: boolean;
}

/** One thing: a unit of a material, or one furniture item (a drawn item in the hand, a hop, an icon). */
export type LootRef =
  | { kind: 'material'; id: MaterialId; qty: number }
  | { kind: 'furniture'; uid: number; typeId: string };

export type Reaction = 'big_smile' | 'smile' | 'shrug' | 'frown';

export interface Wallet {
  gold: number;
  /** The second currency (step BG5 starts it; BG4 adds the other sources). Never traded, never sold. */
  gems: number;
}

export type LedgerReason =
  | 'start'
  | 'sale'
  | 'catalog'
  | 'room_upgrade'
  | 'restore'
  | 'dungeon_key'
  | 'dungeon_bank'
  | 'blacksmith'
  | 'potion'
  | 'craft'
  | 'shelf'
  | 'shop_closed'
  | 'style'
  | 'seeds'
  | 'plant'
  | 'harvest'
  | 'splice'
  | 'cook'
  | 'lunch_box'
  | 'smelt'
  | 'forge'
  | 'mine_bank'
  | 'book_reward'
  | 'quest'
  | 'chop'
  | 'fish'
  // THE FISHMONGER (29 Dec): fish sold for gems, and shop bait bought.
  | 'fish_sale'
  /** Merrow scales (or the Drowned Star) traded at the fishmonger (fishTrade.ts). */
  | 'fish_trade'
  | 'bait'
  // Blocks (step BG5): a block put in a cell, a block broken (it comes back, maybe a seed and gems).
  | 'block_place'
  | 'block_break'
  | 'block_return'
  // Inn doors (step MB-2): things that stood on a door spot go back to the bag.
  | 'door_spot'
  // The tavern (step 9t): brewing, an order taken out of the bag (and put back when the guest
  // leaves unserved), the coins collected from a table, the furniture an old save gets.
  | 'brew'
  | 'tavern_order'
  // Casks (step K2): fresh mugs into a cask on a keg rack, and the ripened mugs out.
  | 'cask_fill'
  | 'cask_collect'
  // F4 CELLAR RATS: a mug nibbled out of a cask on a night (a note only, no materials).
  | 'rats'
  | 'tavern'
  | 'tavern_gift'
  // CEL-4: gold paid for a new room (the cellar).
  | 'build'
  // Taps (step T1): mugs moved from the bag onto a tap and back (nothing is found or lost).
  | 'tap'
  // WG8: a caught fish released into a realm pond and taken back out (nothing is found, lost or paid).
  | 'stock'
  // 3e FOOD STASH: plates moved from the bag into a stash slot (the serving hatch) and back (nothing is found or lost).
  | 'stash'
  // Packs (step BG8): a pack opened for gems; a spare piece of clothing sold for gold.
  | 'pack'
  | 'spare_sale'
  // The trader at the bar (step S2): surplus things sold for gold, only when the player taps.
  | 'sell'
  // MG-1: gold paid to take the skill points back after the free respecs.
  | 'respec'
  // ECON-1: gems paid for rare trade gold (one way; off behind GOLD_BUY_ENABLED).
  | 'buy_gold'
  // EI-R1: a hat earned by a deed (hats.ts grantEarnedHats: a rare fish, skeletons, the Bone King, the sunken crown, mine visits).
  | 'deed'
  // ECON-1: the SAVE 45 migration turned old gold (and old gems x4) into gems.
  | 'econ_migrate'
  // ROOM DROPS (30 Nov): a ground drop taken into the bag (by the magnet, or back to the bag when its life ends), and a player's own drop out of the bag.
  | 'pickup'
  | 'drop'
  // GUIDE V2: a tutorial gem gift or the starter seeds of a player who skipped the forced steps.
  | 'guide'
  // K1 slice 4: a renown rank's gift item (renown.ts claimRank).
  | 'renown'
  // K1 slice 5: a commission handed in at the board (things out of the bag, gems in; commissions.ts).
  | 'commission'
  // F1: a prize won at the Tavern claw (claw.ts).
  | 'claw'
  // TRADE WINDOW (trade.ts applyTrade): one entry per side of a finished trade (what left the bag and what came in).
  | 'trade'
  // GOLD AS FURNITURE (goldFurni.ts): wallet gold minted into coin pieces or pieces melted back (both ways, no fee, nothing found).
  | 'exchange'
  // EV3-1 MIDWINTER LIGHTS: a bough from a felled realm tree, the event's limited rewards (events/midwinter.ts).
  | 'event'
  // LW3 DAILY WILD FINDS (realm/dailyFinds.ts): a find dug up (a note, plus the decor piece when it gives one; its items pop as drops).
  | 'wild_find'
  // RT2 TODAY'S CRYPT (dungeon/dailyRun.ts claimDailyShards): the crypt shards of a day's first clear.
  | 'daily_crypt'
  // JOYS D5 (ducks.ts): a handful of grain out of the bag for the park ducks (nothing comes back).
  | 'feed'
  // L2c CARNIVAL (carnivalGames.ts): a ticket spent at a game booth, a win token earned, a token turned into a prize.
  | 'carnival'
  // TP1 TROPHIES (trophies.ts claimTrophy): a full set's trophy piece taken in the Book (one furniture item, no gems or gold, no xp).
  | 'trophy'
  // LEVEL GIFTS (levelGifts.ts): the gift of one level (things only, never gems or gold), note 'level:<n>'.
  | 'level_gift'
  // RG2 REGULARS (regularsStory.ts): a regular's keepsake at the end of their story (one bound furniture piece, no gems or gold, no xp).
  | 'keepsake'
  // C5 SHOWCASE (showcase.ts): one thing moved from the bag onto a curio shelf and back (nothing is found, lost or paid).
  | 'display'
  // L20 GIFTS (net/gift.ts): one common thing out of the giver's bag (and back if it could not be delivered), and into the receiver's bag.
  | 'gift'
  // L2e S3 THE BIG CATCH (bigCatch.ts): the keepsake of the first landing of the Old One a player took part in (no gems, no gold).
  | 'big_catch'
  // OWN WORLDS (worlds.ts): the lock placed in a wild world (it stays there), and what stood in a replaced wild world back in the bag (nothing found, no xp).
  | 'world_lock'
  | 'world_return'
  // LEARNING RECIPES (recipes.ts): a recipe page bought from Morwen (gems only).
  | 'recipe'
  // THE DOG (dog.ts): adopted for gems at the castle square, and the small common things it digs up.
  | 'dog'
  | 'debug';

/**
 * SAVE 95 CLOSED FINDS: one pouch or chest from the mine, the crypt or the water, closed in the bag. What it is (source, tier) and its luck (`roll`)
 * are fixed the moment it was found, so loading a save again never changes what comes out.
 */
export interface ClosedFind {
  /** Unique in the save (GameState.nextUid), never used again: one find is opened once. */
  id: number;
  source: SurpriseSourceId | PlainChestId;
  tier: SurpriseTier;
  /** The seed of its contents (a whole number, 32 bits). */
  roll: number;
  /** The player's first one of its mode: fixed contents. */
  first?: true;
  /** One floor roll more (the mine chest; a crypt run with every chest open; a plain chest of a 'Gilded chests' day). */
  extra?: true;
  /** A plain chest (plainChests.ts): what is in it, rolled when it was taken. 'gold' and 'gems' are paid as gems. */
  loot?: { item: string; qty: number }[];
  /** A plain chest of a glowing floor: a glowcap spore for sure. */
  spore?: true;
}

export interface LedgerEntry {
  id: number;
  at: number;
  playerId: number;
  reason: LedgerReason;
  goldDelta: number;
  /** Gems added (negative = spent); absent = 0. */
  gemsDelta?: number;
  materials?: Partial<Record<MaterialId, number>>;
  /** Furniture added (new or back from a shop slot). */
  furnitureUids?: number[];
  /** Clothing copies gained (positive; the first unlocks the piece, the rest are spares) or spares sold (negative), by id (step BG8). */
  clothing?: Record<string, number>;
  /** Furniture taken out (put on a shop slot). */
  removedUids?: number[];
  /** SAVE 95: closed pouches and chests put in the bag / opened, by their id. */
  findsIn?: number[];
  findsOut?: number[];
  note?: string;
}

/** The one hand holds the tool of a slot (every forge slot but the armor). */
export type HandSlot = 'weapon' | 'pickaxe' | 'net' | 'axe' | 'shovel' | 'hoe' | 'rod' | 'bucket';
/** What you can dress for (kits, and the clothing bonuses of package 3). */
export type WearActivity = 'fishing' | 'mining' | 'fighting' | 'chopping' | 'farming' | 'tavern';
/** The look fields that hold a worn piece of clothing. */
export type WornFields = 'top' | 'bottoms' | 'hat' | 'outer' | 'back' | 'hand' | 'face' | 'shoesStyle';
export interface Equipped {
  /** The SLOT in the hand, not the piece: an upgrade stays in the hand. Null = the fist. */
  hand: HandSlot | null;
  /** WEAPONS IN THE HAND: which weapon the slot 'weapon' is (weapons.ts wieldedWeapon). Missing = the sword of the ladder. */
  weapon?: WeaponId;
  /** Armor on: its protection counts. */
  armor: boolean;
  /** Armor drawn over the clothes. */
  showArmor: boolean;
  /** Keep my look: what you put on works, the doll stays as it is. */
  keepLook: boolean;
  /** The pieces that work while keepLook is on (empty while it is off). */
  power: Partial<Record<WornFields, string>>;
  /** The clothes last worn for an activity (the 'Wear my fishing clothes' button). */
  kits: Partial<Record<WearActivity, Partial<Record<WornFields, string>>>>;
}

/** Gear made at the forge (section 10c, shared/data/forge.json). Player.gear holds at most one
 *  piece per slot (weapon, armor, pickaxe): an upgrade replaces the piece before it.
 *  Old saves can still own watering_can. */
export type GearId = 'basic_sword' | 'basic_pickaxe' | 'basic_axe' | 'basic_rod' | 'basic_net' | 'copper_sword' | 'iron_sword' | 'mithril_sword' | 'leather_armor' | 'iron_armor' | 'mithril_armor' | 'copper_pickaxe' | 'iron_pickaxe' | 'steel_pickaxe' | 'copper_axe' | 'iron_axe' | 'steel_axe' | 'copper_shovel' | 'iron_shovel' | 'steel_shovel' | 'wide_hoe' | 'copper_reel_rod' | 'mithril_rod' | 'merrow_rod' | 'star_rod' | 'bucket' | 'watering_can' | RodUpgradeId | PickUpgradeId | WeaponId;
/** WEAPONS IN THE HAND (shared/data/weapons.json, weapons.ts): kept in Player.gear beside the sword ladder; Equipped.weapon says which one you hold. */
export type WeaponId = 'tavern_sword' | 'woodland_axe' | 'oak_cudgel' | 'boar_spear' | 'harbour_cutlass' | 'bearded_axe' | 'flanged_mace' | 'winged_spear' | 'thorn_mace' | 'gravemoon_axe';
/** F-A rod fittings (shared/data/rodUpgrades.json, rodUpgrades.ts): kept in Player.gear next to the rod they fit. */
export type RodUpgradeId = 'rodup_copper_keen' | 'rodup_copper_wide' | 'rodup_mithril_keen' | 'rodup_mithril_steady';
/** M-C pick fittings (shared/data/pickUpgrades.json, pickUpgrades.ts): kept in Player.gear; they fit a pickaxe tier and every better one. */
export type PickUpgradeId = 'pickup_pry_wedge' | 'pickup_geode_chisel' | 'pickup_beat_grip';

/** The best catch of one fish species (Player.fishRecords). */
export interface FishRecord {
  cm: number;
  g: number;
  at: number;
}

/** L20 GIFTS: one giftable thing (a material, or a furniture TYPE: the receiver gets a new piece of it). */
/** `fishSize`: a fish that is not medium (missing = medium, also every gift from before 30 Dec). It travels with the gift. */
export type GiftItem = { kind: 'material'; id: MaterialId; fishSize?: keyof FishSizeCount } | { kind: 'furniture'; typeId: string };
/** A gift taken out of the bag, waiting for the server's answer (key = the once-only send key). */
export interface GiftOut {
  key: string;
  /** The receiver's public name. */
  to: string;
  item: GiftItem;
  at: number;
  /** Earlier SAVE 89 gifts stored the size here instead of on the item. */
  fishSizes?: FishSizeCount;
}
/** L2e S3 THE BIG CATCH, the save side (bigCatch.ts). `solo` = today's meter and event without the server (a BigCatchDay, plain data). */
export interface PlayerBigCatch {
  solo?: {
    day: number;
    fish: number;
    lastFishAt: number;
    start: number | null;
    bar: number;
    barAt: number;
    landedAt: number | null;
    reelers: Record<string, { pulls: number; at: number }>;
  };
  /** UTC days whose keepsake claim was taken (at most BIG_CATCH_CLAIMED_KEEP, newest last). */
  claimed: number[];
  /** Landings of the Old One this player took part in (the card line). */
  landed: number;
}
export interface PlayerGifts {
  claimed: number[];
  out: GiftOut[];
}

/** The adopted dog: its name, and when it last dug something up. */
export interface PlayerDog { name: string; day: number; digs: number; at: number }
export interface Player {
  id: number;
  name: string;
  /** The name of the player's Inn (MB-1, save 24): max DISPLAY_NAME_MAX letters, digits and spaces; shown in the info panel. */
  innName: string;
  level: number;
  xp: number;
  wallet: Wallet;
  /** Only materials the player has (missing = 0). */
  materials: Partial<Record<MaterialId, number>>;
  /** Unlocked styles as 'floor:<id>' and 'wall:<id>' (styleKey). */
  unlockedStyles: string[];
  gear: GearId[];
  /** SAVE 72 (equipped.ts): what the player holds and wears beside the clothes in `look`. */
  equipped: Equipped;
  potions: number;
  /**
   * EI-R1 WARDROBE (SAVE 55): how many copies of each piece of clothing the player holds, the WORN copy included (missing = 0;
   * owned = 1 or more, spares = count - 1). Every change goes through the ledger (addClothing / removeClothing). Replaces the
   * old unlockedClothing list and clothingSpares counts (wardrobe.ts).
   */
  wardrobe: Record<string, number>;
  hotelRoomId: number;
  shopRoomId: number;
  /** CEL-1: the cellar room (missing = not built yet; see docs/PLAN-CELLAR.md). The kitchen is a walled area of the tavern since SAVE 37. */
  cellarRoomId?: number;
  /** The farm (step 9b). */
  farmRoomId: number;
  /** The lakeside (step 9f). */
  lakesideRoomId: number;
  /** The biggest catch of each fish in cm (step 9f; the Book shows it). */
  biggest: Record<string, number>;
  /** FISH RECORDS (SAVE 47): the best catch of each fish species (cm, grams by fishWeightG, when). Display only: never changes a payout. */
  fishRecords?: Record<string, FishRecord>;
  /** THE FISHMONGER (SAVE 87): the sizes of the fish in the bag, by kind. Missing = all medium. Read it with fishMarket.ts fishStock. */
  fishSizes?: Record<string, FishSizeCount>;
  /** How many mine visits were started (step 9c; mithril rocks from visit MITHRIL_FROM_VISIT on). */
  mineVisits: number;
  /** MINE LIFT (SAVE 53): the deepest mine depth ever reached (1 = none yet); the lift starts a visit at 4 or 7 once reached. */
  mineDeepest: number;
  /**
   * The collection book (step 9e): everything the player ever found, by id (a material id, a
   * furniture type id, or 'enemy:<kind>' for enemies met; count = found in total / kills).
   * Kept right by the ledger function (applyChange) and by the kills of a finished run.
   */
  seen: SeenMap;
  /** When the Book was last opened (entries first seen after it show "New!"). */
  bookOpenedAt: number;
  /** Book rewards already taken, as '<tab>:<percent>'. */
  bookRewards: string[];
  /** Splice recipes found (step BG7): the pair keys of recipes whose result was harvested (splice.ts pairKey). */
  splicesFound: string[];
  /** How many packs of each kind were opened (step BG8; for quests later). */
  packsOpened: Record<string, number>;
  /** MG-1 (save 38): skill ranks bought by node id and respecs used. Missing = nothing bought. Unspent points are derived (shared/src/skills.ts). */
  // SK-1 (save 43): tree 2 = the v2 graph; freeReset = one free full respec from the 42 -> 43 migration (does not count toward respecs).
  skills?: { ranks: Record<string, number>; respecs: number; tree?: 2; freeReset?: boolean };
  /** The adopted cat (step 9g-2, save 28): null until the pet basket is used. Only the name is saved; the cat's place is not. */
  pet: { name: string } | null;
  /** THE DOG (SAVE 79, dog.ts): null until you adopt it at the castle square. day / digs = the UTC day of its last find and how many that day. */
  dog: PlayerDog | null;
  /** LEARNING RECIPES (SAVE 74, recipeKnown.ts): the recipe ids this player can make. An older save keeps every recipe there was. */
  recipes: string[];
  /** The pages on the table of a renown step until one is taken (recipes.ts chooseRecipe). Missing = none. */
  recipeOffer?: { step: number; pages: string[] };
  /** Pages learned since the last card (recipes.ts seeRecipeNews). Missing = none. */
  recipeNews?: string[];
  /** SH7 (optional, no SAVE bump): recipe ids found by a right set on the Workshop bench (bench.ts). Missing = none. */
  benchFound?: string[];
  /** GP3-3 (optional, no SAVE bump): failed bench tries per recipe id they came closest to; at BENCH_SILHOUETTE_TRIES its silhouette shows. Missing = none. */
  benchMisses?: Record<string, number>;
  /** RT2 TODAY'S CRYPT (optional, no SAVE bump; dungeon/dailyRun.ts): the last UTC day whose shards were earned, and the daily clears so far. Missing = none. */
  dailyCrypt?: { day: number; clears: number };
  /** L20 GIFTS (optional, no SAVE bump; net/gift.ts): server gift ids already put in this bag (exactly once per save) and gifts taken out of the
   *  bag but not yet confirmed by the server (sent again until the server answers, refunded if it refuses). Missing = none. */
  gifts?: PlayerGifts;
  /** SAVE 95 CLOSED FINDS (closedFinds.ts): the pouches and chests in the bag, not opened yet, oldest first. Missing = none. */
  closedFinds?: ClosedFind[];
  /** L2e S3 THE BIG CATCH (optional, no SAVE bump; bigCatch.ts): the solo meter of today (not signed in), the event days whose keepsake
   *  was claimed, and how many landings of the Old One this player took part in. Missing = none. */
  bigCatch?: PlayerBigCatch;
  /**
   * STAGED DISCOVERY (optional, no SAVE bump; staging.ts): true = this save started with staged discovery (createNewPlayer sets it), so places
   * and side features open one at a time. Missing = an older save: everything stays open.
   */
  staged?: boolean;
  /** TOOLS 21 DEC (optional, no SAVE bump; toolNeed.ts): true = this save started after the tools release (createNewPlayer sets it), so it never
   *  gets the old-save tool grant. Missing = an older save. */
  toolsInPlay?: boolean;
  /** F5-10 OLD-HAND START: set when a new staged save chose 'skip the guide, open what I had' (staged then false); only such a save may turn staging back on (Settings). Optional, no SAVE bump. */
  oldHand?: boolean;
  /** L2c THE PET THAT FOLLOWS YOU (companion.ts): the pet (COMPANION_PET_IDS) walking with you; it stays a bag item.
   *  Missing = nobody out. Optional, no SAVE bump. */
  companion?: string;
  /** RB11 SHOW THE TREASURE (treasure.ts): the one treasure (jewel, Sevenfold, legendary block) named on the player card while it is held.
   *  Missing = none. Optional, no SAVE bump (the server reads it when it builds the card: net/profile.ts). */
  treasure?: string;
}

export interface SeenEntry {
  count: number;
  firstSeenAt: number;
}
export type SeenMap = Record<string, SeenEntry>;

// ---------- Dungeon (section 10) ----------
// The dungeon types live in dungeon/run.ts; gear in gear.ts, recipes in crafting.ts, loot tables in
// dungeon/loot.ts.
