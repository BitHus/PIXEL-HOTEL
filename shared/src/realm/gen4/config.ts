// GEN 4 NUMBERS (vault 'Eigen werelden en wereldslot'): the wild worlds. PROPOSAL, the manager may change them before the first release;
// afterwards a change here changes the terrain of saved worlds (the golden hash in world.test.ts guards that) and needs a new generator.

export type WorldKind = 'island' | 'valley' | 'marsh' | 'heights' | 'dunes';
/** The five kinds in a FIXED order: the seed picks an index (worldKindOf). Never reorder. */
export const WORLD_KINDS: readonly WorldKind[] = ['island', 'valley', 'marsh', 'heights', 'dunes'];

/** The hidden find lies at least this many columns (straight line) from the arrival cell. */
export const GEN4_FIND_MIN = 30;
/** Detail tries of the check pass. */
export const GEN4_TRIES = 12;
/** Columns of sea along the footprint's edge (every kind is ringed by water, so no land is cut off at the window). */
export const GEN4_SEA = 4;
/** Nothing grows within this many columns of the arrival cell. */
export const GEN4_ARRIVAL_CLEAR = 5;
/** Gems for felling a tree on a wild world: never (a world can be sought again, so its trees may not be a gem source). */
export const GEN4_TREE_GEMS = 0;

/** What the find of each kind gives (one existing COMMON seed the player can already hold without splicing: no balance gate moves), the
 * terrain kind it hides as, and its hint: a patch of `ring` ground that does not belong there with one loose `cap` block on it. */
export const GEN4_FIND: Readonly<Record<WorldKind, { seed: 'chalk_seed' | 'woad_seed' | 'bog_oak_seed' | 'slate_seed' | 'sand_seed'; kind: string; ring: string; cap: string }>> = {
  island: { seed: 'chalk_seed', kind: 't:clay', ring: 't:cobble', cap: 't:stone' },
  valley: { seed: 'woad_seed', kind: 't:clay', ring: 't:heath', cap: 't:stone' },
  marsh: { seed: 'bog_oak_seed', kind: 't:oak_log', ring: 't:clay', cap: 't:oak_log' },
  heights: { seed: 'slate_seed', kind: 't:cobble', ring: 't:moss', cap: 't:stone' },
  dunes: { seed: 'sand_seed', kind: 't:clay', ring: 'grass', cap: 't:cobble' },
};
