// GP3-5 TOOL TIERS (docs/RESEARCH-GAMEPLAY-3DEC.md GP3-5; NOTES TOOL SWEEPS). OWNER DECISION 3 Dec: NO tool hits several blocks or cells at
// once. Every tier hits exactly ONE block; a better forged pickaxe is FASTER instead (fewer hits per block, SWEEP_HIT_FACTOR). The old line
// code (sweepLine2/3, sweepHit.ts) stays behind the kill switch SWEEP_ENABLED = false with a line of 1 for every tier; the wide hoe row is
// off (HOE_ENABLED false). Drops stay per block. OWNER OPEN numbers.

/** The tool tier a punch swings with ('hand' = no forged pickaxe). */
export type SweepTier = 'hand' | 'copper' | 'iron' | 'steel';

/** Kill switch for multi-block lines: OFF (owner 3 Dec, single block only). The hit factor always applies. */
export const SWEEP_ENABLED = false;

/** The forged pickaxe -> its tier (gear ids, shared/data/forge.json). */
export const SWEEP_TIER_OF_PICKAXE: Readonly<Record<string, SweepTier>> = {
  copper_pickaxe: 'copper',
  iron_pickaxe: 'iron',
  steel_pickaxe: 'steel',
};

/** Blocks one swing hits: 1 for every tier (owner 3 Dec: no multi-block tools). */
export const SWEEP_LINE: Readonly<Record<SweepTier, number>> = { hand: 1, copper: 1, iron: 1, steel: 1 };

/** Hits a block needs = ceil(hardness x this) (at least 1): copper -25%, iron -40%, steel -50%. OWNER OPEN. */
export const SWEEP_HIT_FACTOR: Readonly<Record<SweepTier, number>> = { hand: 1, copper: 0.75, iron: 0.6, steel: 0.5 };

/** WG10: the forged SHOVEL -> its tier (gear ids, shared/data/forge.json). The shovel speeds the SOIL family (shared/src/toolClass.ts). */
export const SHOVEL_TIER_OF_SHOVEL: Readonly<Record<string, SweepTier>> = {
  copper_shovel: 'copper',
  iron_shovel: 'iron',
  steel_shovel: 'steel',
};

/**
 * WG10 follow-up: the shovel's hits factor on SOIL. Basic soil takes 2 hits by hand (dirt, grass, sand, tilled, moss) and a factor over 0.5
 * can never take a 2-hit block to 1 (ceil), so EVERY shovel halves soil (1 hit); 0.5 = the 2x tap-saving cap. The tiers do not differ on
 * soil yet (OWNER OPEN: a later perk for iron / steel, or retire them).
 */
export const SHOVEL_HIT_FACTOR: Readonly<Record<SweepTier, number>> = { hand: 1, copper: 0.5, iron: 0.5, steel: 0.5 };

// GP3-5 part 2: the AXE tiers and the WIDE HOE. Time saved only: items per tree and per seed never change. OWNER OPEN numbers.

/** The forged axe -> its tier (gear ids, shared/data/forge.json). The steel axe also counts 2 hits per swing (its piece data). */
export const AXE_TIER_OF_AXE: Readonly<Record<string, SweepTier>> = {
  copper_axe: 'copper',
  iron_axe: 'iron',
  steel_axe: 'steel',
};

/** Hits a tree needs per axe tier (hand = TREE_HITS 5). The steel axe keeps 5 but counts 2 per swing: 3 swings, the same as the iron axe's 3 x 1 (nothing chops faster than the steel axe did before). OWNER OPEN. */
export const AXE_TREE_HITS: Readonly<Record<SweepTier, number>> = { hand: 5, copper: 4, iron: 3, steel: 5 };

/** (Off, HOE_ENABLED.) The wide hoe planted a ROW of this many cells (the target cell plus one each side, across the swing) with one tap; every cell takes its own seed. OWNER OPEN. */
export const HOE_ROW = 3;

/** Kill switch for the wide hoe row: OFF (owner 3 Dec, one cell per tap); the hoe is also not forged while off (forge.ts canForge). */
export const HOE_ENABLED = false;
