// ---------- Farm and cooking (section 10b, step 9b) ----------
/** Gold cost to upgrade the farm TO this level (rooms use ROOM_UPGRADE_COST). */
export const FARM_UPGRADE_COST = {
  2: 200,
  3: 600,
} as const;
/** The farm's ground and fence (styles.json, not in the catalog; the farm always uses them). */
export const FARM_FLOOR_STYLE = 'grass';
export const FARM_WALL_STYLE = 'hedge';
/**
 * LEGACY (steps 9b to 9e): the old fixed plots, top-left corners in px, level n had the first
 * LEGACY_FARM_PLOTS_PER_LEVEL[n - 1]. Only the save migration 15 -> 16 reads them (each plot became a soil cell).
 */
export const LEGACY_FARM_PLOTS: readonly { x: number; y: number }[] = [
  ...[64, 128, 192].flatMap((x) => [{ x, y: 64 }, { x, y: 128 }]),
  ...[256, 320, 384].flatMap((x) => [{ x, y: 64 }, { x, y: 128 }]),
  ...[64, 128, 192, 256, 320, 384, 448, 512].map((x) => ({ x, y: 192 })),
];
export const LEGACY_FARM_PLOTS_PER_LEVEL = [6, 12, 20] as const;
/** The soil a new farm starts with (step BG6): a rectangle of cells (col, row, width, height). The player adds or removes soil for free. */
export const FARM_START_SOIL = { c: 2, r: 2, w: 6, h: 2 } as const;
/** The floor style ids of the farm's ground (styles.json): soil takes seeds, grass is the rest. Both are free. */
export const SOIL_STYLE = 'soil';
/**
 * Cooking in the tavern (step K1): how long ONE batch takes on a stove, by the rank of the recipe, ms (real time, also
 * while the game is closed). A recipe in food.json may set its own cookMs (the turnip roast takes 20 s, so the first
 * dish of a new game is ready within 30 s); this is the default for one without. The time is per batch, not per dish.
 */
export const COOK_MS = { common: 60_000, rare: 3 * 60_000, ultra_rare: 5 * 60_000, legendary: 5 * 60_000 } as const;
/** The avatar counts as next to a stove (its footprint centre) within this many px (step K1). */
export const STOVE_REACH_PX = 64;
/** A stove holds one batch at a time: 1 to this many dishes of ONE recipe. More stoves cook more batches in parallel. */
export const STOVE_BATCH_MAX = 4;
/**
 * STIR THE PAN (R22-KITCHEN-3, vault 'Keuken en kelder opnieuw' K3): once per batch, by hand, voluntary. Between STIR_OPEN[0] and STIR_OPEN[1] of
 * the cooking time the player may hold the spoon; letting go with the turn between STIR_GOOD[0] and STIR_GOOD[1] (1 = STIR_TURN_MS of holding)
 * makes the batch ready STIR_SAVES x its whole time sooner. TIME ONLY: never an extra dish, gem or xp. A bad stir costs nothing and may be tried again.
 */
export const STIR_ENABLED = true;
export const STIR_OPEN = [0.25, 0.8] as const;
export const STIR_TURN_MS = 1_400;
export const STIR_GOOD = [0.72, 1] as const;
/** The spoon stops here (a longer hold is simply too long). */
export const STIR_MAX_TURN = 1.25;
export const STIR_SAVES = 0.2;
/**
 * THE CHOPPING GAME (27 Dec, vault 'Level-beloningen' B3): before a dish with a vegetable, mushroom or fish goes on the stove the player cuts it on the
 * prep table: CHOP_CUTS taps. The cleaver sweeps over the next cut, from one side to the other in CHOP_SWEEP_MS; a tap within CHOP_NEAT of the middle
 * (1 = the end of the sweep) is a neat cut. CHOP_NEED neat cuts = this batch cooks CHOP_SAVES shorter. TIME ONLY, a miss costs nothing.
 */
export const CHOP_CUTS = 4;
export const CHOP_SWEEP_MS = 700;
export const CHOP_NEAT = 0.4;
export const CHOP_NEED = 3;
export const CHOP_SAVES = 0.1;
/** SKIP (owner 27 Dec): from this level the pour, the stir and the chopping may each be skipped with one tap; a skip gives the plain result. */
export const SKIP_GAMES_LEVEL = 40;
/**
 * How long a planted seed takes to be fully grown, by the rank of the thing it grows (step BG6). Real time, also
 * while the game is closed. The first harvest of a starter seed (common) is within about 2 minutes.
 */
export const SEED_GROW_MS = { common: 2 * 60_000, rare: 20 * 60_000, ultra_rare: 3 * 3_600_000, legendary: 12 * 3_600_000 } as const;
/**
 * W-B8 BASIC TERRAIN GROWS FAST (GP3 / research Growtopia row 2: "basic terrain 30-45 s"): the ten basic terrain blocks (blocks.json
 * `basic`) carry their own `growMs` in the data, inside these bounds (balance gate in balance.test.ts / balanceFaucets.test.ts). Rule used for
 * the data: 30 s + 3.75 s per hardness step above 1, whole seconds (dirt / rich soil 30, clay / thatch / hay / wicker 34, planks / sandstone 38,
 * stone 41, brick 45). Safe because a block-seed harvest pays NO gems and the seed loop stays bounded (lineage <= 1.5). OWNER OPEN numbers.
 */
export const BASIC_GROW_MS_MIN = 30_000;
export const BASIC_GROW_MS_MAX = 45_000;
/**
 * GP3-7 COMPANION ROWS (shared/src/farmCompanions.ts, data shared/data/companions.json): a crop planted beside (4 neighbours) its fixed partner
 * grows faster: its time LEFT is multiplied by this, ONCE per plant (Plant.companion). No penalty for a bad layout.
 */
export const COMPANION_GROW_MULT = 0.8;
/** The gate (balanceFaucets companionGain): a companion field earns at most this x the value per cell-hour of a plain field (1 / COMPANION_GROW_MULT). */
export const COMPANION_VALUE_GAIN_MAX = 1.25;
/** A harvest gives this many blocks or crops (min to max, both included), by rank. */
export const SEED_YIELD = {
  common: { min: 2, max: 4 },
  rare: { min: 2, max: 3 },
  ultra_rare: { min: 1, max: 2 },
  legendary: { min: 1, max: 1 },
} as const;
/** Splicing (step BG7): the cell grows for the longer of the two grow times plus this, ms. */
export const SPLICE_BONUS_MS = 60_000;
/** A spliced harvest may also give one block or crop of one of the two seeds (chance 0 to 1). */
export const SPLICE_BONUS_CHANCE = 0.25;
/** Chance that a harvest also gives the seed back. */
export const SEED_BACK_CHANCE = 0.3;
/**
 * LR1b (owner 9 Dec, shorter legendary road): a BLOCK SPLICE harvest gives its NEW seed with this chance (plus Seed keeper points, at most
 * SPLICE_BLOCK_SEED_MAX), never sure. Higher than SEED_BACK_CHANCE: a splice costs two seeds, so it can never loop (at most 1 seed out).
 */
export const SPLICE_BLOCK_SEED_CHANCE = 0.4;
export const SPLICE_BLOCK_SEED_MAX = 0.8;
/** Basic terrain blocks (blocks.json `basic: true`): a harvest always gives this many of its own seed back (owner 30 Nov, K2: they multiply). */
export const BASIC_SEED_GUARANTEED = 1;
/** Basic terrain: the chance of ONE extra seed on top of the guaranteed one (Seed keeper adds to it, at most BASIC_SEED_EXTRA_MAX). */
export const BASIC_SEED_EXTRA_CHANCE = 0.1;
export const BASIC_SEED_EXTRA_MAX = 0.5;
/** A plant is in its first stage (sprout) until this share of its time has passed, then the small plant, then fully grown. */
export const PLANT_SPROUT_SHARE = 0.5;
/** The ripe marker above a grown plant bobs this many px every this many ms (client). */
export const RIPE_MARKER_BOB_PX = 2;
export const RIPE_MARKER_BOB_MS = 400;
/** Seeds are bought in packs of 1 or this many (catalog Seeds tab). */
export const SEED_PACK = 5;
/** The lunch box: at most this many food items go into a run (next to the potions). */
export const LUNCH_BOX_MAX = 3;
/** The mine (section 10c, step 9c) opens at this player level; until then its travel card is locked. */
export const MINE_UNLOCK_LEVEL = 3;
/** Chance that an opened dungeon chest also holds one glowcap spore. */
export const GLOWCAP_SPORE_CHANCE = 0.05;
/**
 * Plants (step SG4, owner 16 Nov): a seed goes on a soil cell (food crops) or on any BLOCK cell (every seed; the block stays,
 * the plant sits on its top face) in these room kinds. At most PLANTS_ROOM_CAP plants per room kind (so a hotel or tavern stays usable).
 */
export const PLANT_ROOMS = ['hotel', 'shop', 'farm', 'cellar'] as const;
export const PLANTS_ROOM_CAP = { farm: 80, hotel: 16, shop: 8, cellar: 8 } as const;
/**
 * R21-CELLAR-1a GROWING IN THE DARK: the cellar's fixed LOAM bed cells per cellar level ([col, row], level 1 first; each level keeps the ones
 * before): along the damp west wall and round its front corner (SAVE 77: the 12 x 8 cellar), clear of the stair foot and the start stores (cellarFurnishing.ts). Only DARK crops
 * (crops.json `dark`) grow there; no blocks, no splicing in the cellar.
 */
export const CELLAR_LOAM_CELLS: readonly (readonly (readonly [number, number])[])[] = [
  [[0, 2], [0, 3], [0, 4], [0, 5]],
  [[0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7]],
  [[0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [1, 7], [2, 7]],
];
/** SAVE 92: the same bed in a cellar with the big stair (planV 4): along the front wall. Not on cells 7 and 8: that is the room's door zone, no seed goes there (SAVE 93). */
export const CELLAR_LOAM_FRONT: readonly (readonly (readonly [number, number])[])[] = [4, 6, 8].map((n) => [3, 4, 5, 6, 9, 10, 11, 12].slice(0, n).map((c) => [c, 11] as const));
/** R21-CELLAR-1a: the first visit to a cellar plants these (one ripe, one young) and gives these spores, once per save (cellarSprouts.ts). */
export const CELLAR_FIRST_SPORES = 3;

/** FV5 SEED POUCH: how many seeds the pouch chip shows (the last used you still own, then the most owned). UI only. */
export const SEED_POUCH_SLOTS = 4;
/** Why a seed was refused, in words (reading pace; the client shows them). */
export const PLANT_REFUSALS = {
  no_soil: 'Tap soil or any block to plant a seed.',
  needs_soil: 'Food crops need soil or a dirt block.',
  planted: 'A plant grows on this block. Harvest it first.',
  too_many_plants: 'This room cannot hold more plants.',
  too_dark: 'Too dark for this seed. Mushrooms like it here.',
} as const;
/**
 * The GENERAL SPLICE RULE (step SG1, shared/src/spliceRule.ts): a pure hash of the sorted pair key picks the result. FROZEN once the content ships
 * (SG3): the salt, shared/data/spliceRules.json and the order of the pools decide every general result.
 */
export const SPLICE_SALT = 'pixel-hotel.splice.v1';
/** The highest rank a general splice can make; legendary seeds only come from special recipes (splice.json). */
export const SPLICE_RANK_CAP = 'ultra_rare' as const;
/** Two seeds of the same rank make one rank higher once in this many pairs (a hash of the pair; at most SPLICE_RANK_CAP). */
export const SPLICE_UP_ONE_IN = 8;
/** Gems per cell-minute of a splice harvest stay under this many times the best plain harvest's (SG2 gate, balance.test.ts). */
export const SPLICE_GEM_CAP = 2;
/** GP3-4 SPLICE CLUE LADDER (shared/src/spliceClue.ts): a seed in this many found pairs makes a new mix with it name its CATEGORY. OWNER OPEN. */
export const SPLICE_CLUE_TRIES = 1;
/** GP3-4: a seed in this many found pairs shows the RESULT SILHOUETTE of its mixes (splice dialog, Book recipe cards). OWNER OPEN. */
export const SPLICE_SILHOUETTE_TRIES = 2;

/** TC 7 free-slot recipes: a variant's value = template base + floor(this x (chosen item value - cheapest item of the family)). OWNER OPEN (plan says 0.8: better ingredients pay, but by less than their own extra value). */
export const SLOT_VALUE_SHARE = 0.8;
