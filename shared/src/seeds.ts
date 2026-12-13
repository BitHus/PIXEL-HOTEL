// What a seed is (steps BG6 and BG7): what it grows, its rank and its grow time. Block seeds grow their block, crop
// seeds their crop, splice seeds (spliceData.ts) a drink, furniture, clothes or a rarer good. Pure.

import { SEED_GROW_MS } from './config.ts';
import { BLOCK_TYPES, isBlockId } from './blockTypes.ts';
import { CROP_TYPES, MATERIAL_TYPES, cropOfSeed, getMaterialType, materialGroup } from './materials.ts';
import { SPLICE_SEEDS, type SeedGrows, type SpliceSeedType } from './spliceData.ts';
import { treeKindOfSapling } from './treeData.ts';
import type { MaterialId, Rank, SeedId } from './types.ts';

const SPLICE_BY_ID = new Map<string, SpliceSeedType>(SPLICE_SEEDS.map((s) => [s.id, s]));

export function spliceSeedType(seed: string): SpliceSeedType | undefined {
  return SPLICE_BY_ID.get(seed);
}

/** What a seed grows when planted (a block or crop seed: the block or crop). */
export function seedGrows(seed: SeedId): SeedGrows {
  const s = SPLICE_BY_ID.get(seed);
  if (s) return s.grows;
  if (treeKindOfSapling(seed)) return { kind: 'material', id: 'wood' }; // WG1: a sapling grows a tree entity (realm/trees.ts); its product is wood
  const block = seed.endsWith('_seed') ? seed.slice(0, -'_seed'.length) : null;
  if (block !== null && isBlockId(block)) return { kind: 'material', id: block };
  return { kind: 'material', id: cropOfSeed(seed).id };
}

/** The material a seed grows; a seed that grows furniture or clothes gives the seed's own id (its icon is the picture). */
export function seedProduct(seed: SeedId): MaterialId {
  const g = seedGrows(seed);
  return g.kind === 'material' ? g.id : seed;
}

/** The rank of a seed: a splice seed has its own, else the rank of what it grows. */
export function seedRank(seed: SeedId): Rank {
  const s = SPLICE_BY_ID.get(seed);
  if (s) return s.rank;
  const tree = treeKindOfSapling(seed);
  return tree ? tree.rank : getMaterialType(seedProduct(seed)).rank;
}

/** How long a fresh plant of this seed takes to be fully grown, ms (config SEED_GROW_MS by rank). */
export function seedGrowMs(seed: SeedId): number {
  const tree = treeKindOfSapling(seed);
  if (tree) return tree.growMs; // WG1: a sapling grows in its tree kind's time
  if (!SPLICE_BY_ID.has(seed)) {
    const block = BLOCK_TYPES.find((b) => b.seedId === seed);
    if (block?.basic && block.growMs) return block.growMs; // W-B8: basic terrain grows in 30-45 s (blocks.json growMs)
  }
  return SEED_GROW_MS[seedRank(seed)];
}

/** True for a seed that grows a food crop (a crop seed, or a splice seed that grows a crop): it needs soil or a soilHost block (step SG4). */
export function isFoodSeed(seed: SeedId): boolean {
  const g = seedGrows(seed);
  return g.kind === 'material' && materialGroup(g.id) === 'crop';
}

/** True for a seed a pack or the catalog can give: every crop seed and block seed that is not spliceOnly (the STARTER seeds). */
export function isStarterSeed(seed: SeedId): boolean {
  if (CROP_TYPES.some((c) => c.seed === seed)) return !CROP_TYPES.find((c) => c.seed === seed)!.spliceOnly;
  const block = BLOCK_TYPES.find((b) => b.seedId === seed);
  return block !== undefined && !block.spliceOnly;
}

/** LR1: true for the seed of a `specialOnly` block (the road's cores and legendaries): only its own recipe in splice.json makes it. */
export function isSpecialOnlySeed(seed: SeedId): boolean {
  if (SPLICE_BY_ID.get(seed)?.specialOnly === true) return true; // MI-1: the Starcanopy bed seed
  if (CROP_TYPES.some((c) => c.seed === seed && c.specialOnly === true)) return true; // MI-8: parsnip, butter squash, hedge plum, emberroot
  return BLOCK_TYPES.some((b) => b.seedId === seed && b.specialOnly === true);
}

/** True if this seed may take part in a splice: not legendary and not marked noSplice. */
export function isSpliceable(seed: SeedId): boolean {
  if (seedRank(seed) === 'legendary') return false;
  if (treeKindOfSapling(seed)) return false; // WG1: saplings stay out of the splice pools until WG11 (tree family)
  const s = SPLICE_BY_ID.get(seed);
  if (s) return s.noSplice !== true;
  const crop = CROP_TYPES.find((c) => c.seed === seed);
  if (crop) return crop.noSplice !== true;
  return BLOCK_TYPES.find((b) => b.seedId === seed)?.noSplice !== true;
}

/** Every seed item of the game, sorted by id (the base of the splice pools and of allRecipes). */
export function allSeedIds(): SeedId[] {
  return MATERIAL_TYPES.filter((m) => m.group === 'seed').map((m) => m.id as SeedId).sort();
}
