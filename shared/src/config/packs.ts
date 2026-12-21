// ---------- Packs bought with gems (step BG8; BLOCKS-PLAN 3.8; fairness rules in CLAUDE.md section 13) ----------
/**
 * What each pack costs (gems) and how many things it gives (rolls). STARTER numbers: BG9 tunes them (the first Common
 * Clothes Pack should be about an hour of play). The contents and the rank odds are in shared/data/packs.json.
 */
export const PACKS = {
  /** Shown as "Common Blocks pack" / "Common Seeds pack" since R21-PACK-1; the ids stay (saves count them in packsOpened). */
  random_blocks: { gemPrice: 320, rolls: 5 },
  basic_seeds: { gemPrice: 240, rolls: 5 },
  /** R21-PACK-1: never a common roll; three times the common pack's price, like the clothes packs. */
  rare_blocks: { gemPrice: 960, rolls: 3 },
  rare_seeds: { gemPrice: 720, rolls: 3 },
  common_clothes: { gemPrice: 600, rolls: 3 },
  rare_clothes: { gemPrice: 1800, rolls: 3 },
} as const;
/** Client only: the pack's pop animation (shake, then burst) lasts this long, ms. */
export const PACK_POP_MS = 700;
/**
 * The balance targets of the block world (step BG9; the owner confirmed them). shared/src/balance.test.ts fails when a number
 * drifts away from them. Hours are of MIXED play (equal time in every open activity).
 */
export const BALANCE_TARGETS = {
  /** The first (cheapest) pack is affordable within this many minutes of a new game (the first-run quest gems count). */
  firstPackMaxMin: 45,
  /** R21-PACK-1: a Rare Blocks or Rare Seeds pack is a goal for later, not a first pack: at most this many hours of mixed play for a new player. */
  rareMaterialPackMaxHours: 2,
  /** A Common Clothes Pack is about this many hours (1 -> 1.1 on 30 Nov: room blocks pay no gems now) of mixed play for a level 3 player. */
  commonClothesHours: 1.1,
  /** A Rare Clothes Pack is about this many hours (3 -> 3.5 on 30 Nov: room blocks pay no gems now) of mixed play for a level 3 player. */
  rareClothesHours: 3.5,
  /** No single gem DROP source is more than this share (0.4 -> 0.5 on 30 Nov: with blocks paying nothing, crop harvests are the biggest drop source, 45% at level 8) of the gem drops of a mixed hour. */
  maxSourceShare: 0.5,
  /** ECON-1 (one wallet, owner 30 Nov): no single source (guests, crypt, blocks, ...) is more than this share of the whole wallet's mixed hour; the approved proposal has the guests at 40% for a new player. */
  maxWalletSourceShare: 0.5,
  /** A seed ratio (seeds from one planted block seed) stays under this: seeds never make themselves forever. */
  maxSeedRatio: 0.85,
  /** LR1 (owner 9 Dec): room breaks pay gems again, but stay a MINOR source: at most this share of the whole wallet's mixed hour. */
  maxBreakGemShare: 0.06,
  /** K2 (owner 30 Nov): BASIC TERRAIN block seeds (blocks.json basic) multiply: harvest only (no block punched) returns at least this many seeds per seed planted ... */
  minBasicSeedReturn: 1.1,
  /** ... and the full lineage (every block punched until gone) at most this many. Splicing never multiplies (two seeds in, one out). */
  maxBasicSeedRatio: 1.5,
  /**
   * ECON-1: a catalog block bought with gems, placed and punched until it is gone gives back at most this share of its price in gems (was minGoldPerGem 30
   * gold per gem = 0.033; the approved x4 drops at the same prices make it 0.125; under 1 keeps the loop closed, 0.2 keeps a margin).
   */
  maxBoughtBlockGemReturn: 0.2,
  /** Playing a pack's contents (punching its blocks, planting its seeds) gives back at most this share of its gem price (planting takes cell time too). */
  maxPackGemReturn: 0.5,
  /** Gold (step S3, rebounded 18 Nov when the trader went): the two gold sources (tavern guests, dungeon run gold) are each between these shares of the gold of a mixed hour (about 77% guests / 23% dungeon now). The cap 85 -> 88% on 30 Nov (owner, OWNER-DECISIONS Q2: the K1 house bonus; maxWalletSourceShare still looks at all money). */
  minGoldShare: 0.15,
  maxGoldShare: 0.88,
  /** The same cap for a tavern with the best kitchen (two prep tables next to the stove, step T1): free dishes lift the guests' share a little (77% to 80% now); 88% is the limit since 30 Nov (was 85; owner Q2, the K1 house bonus). */
  maxGoldShareBestKitchen: 0.88,
  /** A new game earns about this much gold at the tavern in its first 30 minutes and in its first hour (a perfect-play expectation: the player visits the barrel every 10 minutes). */
  firstHalfHourGold: { min: 150, max: 280 },
  firstHourGold: { min: 300, max: 500 },
} as const;
/** The id a gem gain has in a gains list (gems are a currency, not an item). */
export const GEMS_GAIN_ID = 'gems';
/** The gain id of gold taken from a tavern table (step 9t); other gold is not a gain (the wallet shows it). */
export const GOLD_GAIN_ID = 'gold';
/** Popups above the avatar's head (step BG3 B): how long one stays, and how many show at once. */
export const POPUP_MS = 1200;
export const POPUP_MAX = 5;
/** The crack pictures of a block that is being punched: 0 = whole, then up to this many minus one. */
export const BLOCK_CRACK_STAGES = 4;
/** Blocks are bought one at a time or in a pack of this many (Catalog > Blocks). */
export const BLOCK_PACK = 10;
