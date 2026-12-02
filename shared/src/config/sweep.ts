// GP3-5 TOOL SWEEPS (docs/RESEARCH-GAMEPLAY-3DEC.md GP3-5, docs/RESEARCH-NEXT-BUILDS-3DEC.md Q3; NOTES TOOL SWEEPS): the forged pickaxe
// changes the SHAPE of a punch on realm and room blocks: copper breaks one block with fewer hits, iron a line of 2 (the hit cell + the one
// behind it in the swing direction), steel a line of 3. No 3 x 3. Drops stay per block, plants are never swept. OWNER OPEN numbers.

/** The tool tier a punch swings with ('hand' = no forged pickaxe). */
export type SweepTier = 'hand' | 'copper' | 'iron' | 'steel';

/** Kill switch: false = every tier punches one block (the hit factor stays). */
export const SWEEP_ENABLED = true;

/** The forged pickaxe -> its tier (gear ids, shared/data/forge.json). */
export const SWEEP_TIER_OF_PICKAXE: Readonly<Record<string, SweepTier>> = {
  copper_pickaxe: 'copper',
  iron_pickaxe: 'iron',
  steel_pickaxe: 'steel',
};

/** Blocks in the line one swing hits (the hit cell first, then the cells behind it in the swing direction). OWNER OPEN. */
export const SWEEP_LINE: Readonly<Record<SweepTier, number>> = { hand: 1, copper: 1, iron: 2, steel: 3 };

/** Hits a block needs = ceil(hardness x this) (at least 1). Copper and up: -25%. OWNER OPEN. */
export const SWEEP_HIT_FACTOR: Readonly<Record<SweepTier, number>> = { hand: 1, copper: 0.75, iron: 0.75, steel: 0.75 };
