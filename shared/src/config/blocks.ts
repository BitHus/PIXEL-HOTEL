import { TAP_MAX_MS } from './clientInput.ts';

// ---------- Blocks, punching and gems (step BG5) ----------
/** A block can be placed or punched this many cells from the avatar (centre to centre, in cells). */
export const BLOCK_REACH = 3;
/** ST1: the most blocks stacked on one cell of a room (bottom first; a stack blocks walking like one block). */
export const BLOCK_STACK_MAX = 3;
/**
 * W4 (docs/PLAN-WORLD-BLEND.md): may NEW blocks and block seeds go into rooms (hotel, tavern, farm)? true = today. One-world mode
 * passes false at runtime (BlockContext.roomBlocks, from the device's world-mode pref): they answer 'not_here' ("Blocks go on your land").
 * Blocks already in a room stay (and can be broken) until the promote step P moves them out.
 */
export const ROOM_BLOCKS_ENABLED = true;
/** ST1: how many px each stacked block is drawn higher than the one under it (rendering only). */
export const BLOCK_STACK_RISE_PX = 14;
/** ST3: an avatar steps up or down at most this many block levels between two neighbour cells (a stack of 1, 2, 3 is a stair; a taller step is a wall). */
export const NAV_STEP_MAX = 1;
/** ST3: the drawn lift of an avatar eases to the level it stands on with this time constant (ms; rendering only). */
export const LEVEL_LIFT_TAU_MS = 70;
/** W-B7 DC16 UNDO LINE: the last hold-line (or single place) of blocks can be taken back until this long after its LAST block (ms). */
export const BLOCK_UNDO_MS = 6000;
/** W-B7: the most cells one undo line remembers (the same as the hold-line ghost cap). */
export const BLOCK_UNDO_MAX_CELLS = 40;
/** One punch per tap, at most every this many ms. */
export const BLOCK_HIT_COOLDOWN_MS = 250;
/** W-B5 DC12 INSTANT FEEL: hits that wait (client only) while the swing or the cooldown runs; the API still refuses what the rule refuses. */
export const HIT_QUEUE_MAX = 2;
/**
 * W-B8 HARDNESS PER KIND (shared/src/blockHardness.ts): realm terrain kinds that break AS another block (realm/kinds.ts TERRAIN_ALIAS) may be
 * harder than that block, never softer (gate: blockHardness.test.ts), so a look of its own can never dig faster than the block it drops.
 * Kinds not listed use their block's blocks.json hardness. OWNER OPEN numbers. WG10 follow-up (3 Dec): basic soil (dirt, grass, sand, tilled, moss) is 2 by hand, 1 with any shovel.
 */
export const TERRAIN_HARDNESS: Readonly<Record<string, number>> = { grass: 2, 't:sand': 2, 't:tilled': 2, 't:moss': 2, 't:path': 2, 't:heath': 2, 't:cobble': 5 };
/** A half-broken block heals (its hits reset) when it was not hit for this long. */
export const BLOCK_HEAL_MS = 6000;
/**
 * LR1 BREAK TABLE (owner 9 Dec, docs/PLAN-LEGENDARY-SPLICE.md 8; replaces "room blocks pay no gems"): what a block broken in a ROOM drops, by
 * the block's rank. Every part is its OWN roll (Growtopia style), so a break gives nothing, gems, a seed, the block, or any mix; nothing and
 * gems are the usual outcomes, nothing is ever guaranteed. block = chance the block itself comes back, seed = chance of its seed, gem = chance
 * of gems and gemMin..gemMax = how many REAL gems (no GEM_DROP_MULT: these are the final amounts). The gem chances are LOW on purpose: the
 * ECON-1 wallet gate (466 / 570 / 785 gems a mixed hour, +-15%) had almost no room at the new stage, so breaking stays a minor source
 * (about 2-3% of the wallet hour) and GEMS.harvest went back from 0.30 to 0.25 (its raise only paid for the block gems taken away 30 Nov). Precious blocks (ultra rare, legendary)
 * almost never come back: a legendary block returns only as a seed (1 in 10). The seed chance of common blocks is capped by the K2 gate
 * (basic lineage <= maxBasicSeedRatio). Numbers chosen by the coder within the gates (owner 9 Dec: "you may choose them all").
 */
export const BLOCK_DROPS = {
  common: { block: 0.14, seed: 0.11, gem: 0.06, gemMin: 1, gemMax: 1 },
  rare: { block: 0.14, seed: 0.08, gem: 0.08, gemMin: 2, gemMax: 4 },
  ultra_rare: { block: 0.07, seed: 0.06, gem: 0.1, gemMin: 6, gemMax: 10 },
  legendary: { block: 0, seed: 0.1, gem: 0.33, gemMin: 20, gemMax: 30 },
} as const;
/**
 * The REALM (B1) keeps its own break table (the table rooms used before LR1): terrain digging is not part of the LR1 change and pays no gems
 * (realm/punch.ts, REALM_TERRAIN_GEMS). gem / gemMin / gemMax are not used there.
 */
export const REALM_BLOCK_DROPS = {
  common: { block: 0.6, seed: 0.05, gem: 0, gemMin: 0, gemMax: 0 },
  rare: { block: 0.5, seed: 0.08, gem: 0, gemMin: 0, gemMax: 0 },
  ultra_rare: { block: 0.45, seed: 0.08, gem: 0, gemMin: 0, gemMax: 0 },
  legendary: { block: 0.4, seed: 0.06, gem: 0, gemMin: 0, gemMax: 0 },
} as const;
/**
 * SPLICE TREE S1 (docs/PLAN-SPLICE-TREE.md 3): a broken WILD terrain kind may also pop ONE base seed of the tree, on its own roll after the
 * table above (the kind keeps its old block drop). One roll at REALM_BLOCK_DROPS.common.seed (0.05); stone splits it between chalk and flint.
 * Never gems. The seeds are basic (they multiply) and in the Block Seeds Pack too.
 */
export const REALM_TERRAIN_SEEDS: Readonly<Record<string, readonly { seed: string; chance: number }[]>> = {
  't:stone': [{ seed: 'chalk_seed', chance: 0.025 }, { seed: 'flint_seed', chance: 0.025 }],
  't:sand': [{ seed: 'sand_seed', chance: 0.05 }],
  // SPLICE TREE S2: wild dirt hides bog oak (sunk wood), wild clay pockets give kaolin (the tiles / carved / weathered agents start there)
  't:dirt': [{ seed: 'bog_oak_seed', chance: 0.05 }],
  't:clay': [{ seed: 'kaolin_seed', chance: 0.05 }],
  // SPLICE TREE S3: the wild grass top hides the three dye plants (madder red, weld yellow, woad blue); the other colours are mixed by splicing
  grass: [{ seed: 'madder_seed', chance: 0.02 }, { seed: 'weld_seed', chance: 0.015 }, { seed: 'woad_seed', chance: 0.015 }],
  // SPLICE TREE S4: wild granite (gen 2 seams and boulders) hides slate, the base of the three form seeds (tread, ledge, stake)
  't:granite': [{ seed: 'slate_seed', chance: 0.05 }],
};
/**
 * SPLICE TREE S5 (docs/PLAN-SPLICE-TREE.md 2.2 WORKS, 2.3 SCARCITY): the three SCARCE agents come only from WILD stone or granite, each in
 * its own place, on the SAME one roll as REALM_TERRAIN_SEEDS (their chances follow the table's, so no other roll moves): RIME (rare) on rock
 * open to the sky (air right above it), CINDER (ultra rare) on rock beside lava, GILT (ultra rare) in the deep vein (y <= maxY). They never
 * multiply and no pack holds them, so every rimed, ember or gilded block costs one found seed. Never gems. Numbers OWNER OPEN.
 */
export const REALM_AGENT_FINDS: readonly { seed: string; kinds: readonly string[]; where: 'sky' | 'lava' | 'deep'; chance: number; maxY?: number }[] = [
  { seed: 'rime_seed', kinds: ['t:stone', 't:granite'], where: 'sky', chance: 0.012 },
  { seed: 'cinder_seed', kinds: ['t:stone', 't:granite'], where: 'lava', chance: 0.02 },
  { seed: 'gilt_seed', kinds: ['t:stone', 't:granite'], where: 'deep', chance: 0.006, maxY: 2 },
];
/**
 * CINDER 19 Dec: 'beside lava' for the cinder find = a lava cell in a column at most this many cells away (sideways, square) at the rock's
 * height or higher, or one below it. Gen 2: the rock under the vent, in a 5 x 5 square (about 130 to 230 wild rocks per island, mean 147,
 * never refilled), so one island holds about 3 live cinder ever at the 2% chance (2.79 measured, `npm run simulate:jewels`). OWNER OPEN.
 */
export const REALM_CINDER_REACH = 2;
/** Seeds the wild land hands out that no pack holds (a wild granite boulder gives one: realm/punch.ts; S5: the three scarce agents). The balance gate counts them as starters. */
export const WILD_SEEDS = ['granite_seed', 'rime_seed', 'cinder_seed', 'gilt_seed'] as const;
/** LR1: PRECIOUS blocks (these ranks) have no safe pick-up once placed: breaking is the only way back (owner 9 Dec, the old diamond rooms). */
export const PRECIOUS_RANKS = ['ultra_rare', 'legendary'] as const;
/**
 * LR1 ONE-TIME PROTECTION for old saves: a precious block placed BEFORE this time (ms UTC; its BlockCell.hitAt, which is the place time
 * until the first hit) may still be picked up whole, until it is hit once. 10 Dec 2026 00:00 UTC. OWNER OPEN.
 */
export const PRECIOUS_PICKUP_BEFORE_MS = Date.UTC(2026, 11, 10);
/** LR1 (client feel): a precious block is only punched by a LONG press: the first hit lands after holding this long (ms; a short tap never breaks it). */
export const PRECIOUS_HOLD_MS = 700;
/** Gem pieces on the ground: a drop is split into the biggest pieces first. Each value has its own colour (palette name). */
export const GEM_TIERS = [
  { value: 10, colors: ['red', 'rose'] },
  { value: 5, colors: ['cyan', 'sky'] },
  { value: 1, colors: ['green', 'lime'] },
] as const;
/**
 * Where gems come from (step BG4): the chance of a drop and its size (min to max, both included) before the rank
 * bonus. Small on purpose; BG9 tunes them. The rank of the thing that dropped it multiplies the amount (GEM_RANK_MULT).
 */
export const GEMS = {
  block: { chance: 0.15, min: 1, max: 2 },
  /** Harvesting a grown CROP, drink, furniture or clothes plant (step BG6; a block-seed harvest pays no gems since 30 Nov). 0.25 -> 0.30 (30 Nov, room blocks paid nothing) -> 0.25 (LR1 9 Dec: room breaks pay gems again). */
  harvest: { chance: 0.25, min: 1, max: 2 },
  /** A harvested spliced plant (the result's rank). */
  splice: { chance: 0.3, min: 1, max: 2 },
  /** A dungeon chest (wooden = common, golden = rare). */
  chest: { chance: 0.8, min: 1, max: 2 },
  /** A kill (the enemy's rank: ENEMY_GEM_RANK). */
  kill: { chance: 0.35, min: 1, max: 1 },
  /** A woken mimic (it also opens its golden chest's loot). */
  mimic: { chance: 0.9, min: 1, max: 2 },
  /** The Bone King always drops. */
  boss: { chance: 1, min: 2, max: 3 },
  /**
   * A broken mine rock (the rock's rank: ROCK_GEM_RANK). 0.6 -> 0.2 (27 Dec): the chance dated from 40 rocks an hour, the caves give 700 to 900.
   * The pile keeps its size, so a hit stays worth seeing. A steel pickaxe hour pays 65 to 70% of a real tavern hour (balance.ts MINE_HOUR, gate: mineIncome.test.ts).
   */
  rock: { chance: 0.2, min: 1, max: 1 },
  /** A felled tree (the rank the tree rolled for its extra drop). */
  chop: { chance: 0.45, min: 1, max: 1 },
  /** A fish or fished-up thing (its own rank). 0.6 -> 0.58 (F4 22 Dec): common reels are shorter, a mixed hour pays the same.
   *  0.58 -> 0.18 (29 Dec): the fishmonger pays for the fish itself now (config/fishMarket.ts); the splash of gems at the catch is the extra. */
  fish: { chance: 0.18, min: 1, max: 2 },
  /** A finished first-run quest (a hint): always. */
  quest: { chance: 1, min: 2, max: 2 },
  /** A Book reward (the tier's rank: BOOK_GEM_RANK). */
  book: { chance: 1, min: 2, max: 3 },
  /**
   * The tip a happy tavern guest leaves with the coins (step S3). `chance` is the BASE chance for a common drink or dish; the rank of what they
   * ordered multiplies the chance (TAVERN_GEM_CHANCE_MULT), the amount stays min to max. Aged and vintage drinks (K2) will use the higher ranks.
   */
  tavern: { chance: 0.05, min: 1, max: 1 },
} as const;
/** The chance of the tavern gem tip is GEMS.tavern.chance times this, by the rank of the drink or dish ordered (never over 1). */
export const TAVERN_GEM_CHANCE_MULT = { common: 1, rare: 2.5, ultra_rare: 5, legendary: 10 } as const;
/** The rank an enemy counts as for its gems (a mimic and the boss have their own sources). */
export const ENEMY_GEM_RANK = { slime: 'common', bat: 'common', skeleton: 'rare', bone_king: 'ultra_rare', twin_ooze: 'common', ooze_bit: 'common', ash_bowman: 'rare', laser_sentinel: 'rare', wickling: 'common', tomb_ram: 'rare', lid_warden: 'rare', bell_keeper: 'rare', pebble_mite: 'common', rock_worm: 'common', glint_beetle: 'common', bite_book: 'common', ink_spirit: 'rare' } as const;
/** The rank a mine rock counts as for its gems. */
export const ROCK_GEM_RANK = { copper: 'common', iron: 'rare', mithril: 'ultra_rare' } as const;
/** The rank of a Book tier (25 / 50 / 75 / 100 %) for its gems. */
export const BOOK_GEM_RANK = { 25: 'common', 50: 'rare', 75: 'ultra_rare', 100: 'legendary' } as const;
/** A gem pickup on the dungeon floor is collected when the avatar is this close (px), or walks onto it. */
export const GEM_PICKUP_REACH = 28;
/** ECON-1 (owner 30 Nov): every gem DROP (blocks, harvest, splice, fish, tree, mine, chests, kills, tavern gem tip, quest and Book gems) is this many times the amounts above; the ONE place it is applied is shared/src/gems.ts. */
export const GEM_DROP_MULT = 4;
/** The gem amount is multiplied by this per rank of the thing that dropped it. */
export const GEM_RANK_MULT = { common: 1, rare: 2, ultra_rare: 4, legendary: 8 } as const;
// ---------- Hold to repeat (step BG5b) ----------
/** A press on empty floor with a block selected becomes a "place" hold after this many ms of not moving (a short tap places one). */
export const HOLD_PLACE_START_MS = TAP_MAX_MS;
/** While a place hold runs, one block is placed at most every this many ms (a drag along cells makes a line). */
export const HOLD_PLACE_MS = 150;
