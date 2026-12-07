// SEED FAMILIES (owner 7 Dec: "food seeds and block seeds are mixed together"): every seed belongs to ONE family by what it grows, and
// lists that show seeds (the bag's Seeds tab, the seed pouch, stall lists) show the families as separate groups in this fixed order:
//   food     the crop seeds (crops.json; their icon is a burlap sack)
//   block    the block seeds (blocks.json seedId; a single seed charm)
//   splice   the seeds only splicing makes that grow furniture, clothes, drinks or materials (spliceSeeds.json)
//   sapling  the land's tree saplings (trees.json)
// Pure; derived from the data, nothing stored.
import { BLOCK_TYPES } from './blockTypes.ts';
import { CROP_TYPES } from './materials.ts';
import { treeKindOfSapling } from './treeData.ts';

export type SeedFamily = 'food' | 'block' | 'splice' | 'sapling';
export const SEED_FAMILIES: readonly SeedFamily[] = ['food', 'block', 'splice', 'sapling'];
export const SEED_FAMILY_LABEL: Readonly<Record<SeedFamily, string>> = {
  food: 'Food seeds',
  block: 'Block seeds',
  splice: 'Spliced seeds',
  sapling: 'Saplings',
};

let cropSeeds: Set<string> | null = null;
let blockSeeds: Set<string> | null = null;

/** The family of a seed id (an unknown id counts as a spliced seed). */
export function seedFamily(id: string): SeedFamily {
  cropSeeds ??= new Set(CROP_TYPES.map((c) => c.seed as string));
  blockSeeds ??= new Set(BLOCK_TYPES.flatMap((b) => (b.seedId ? [b.seedId as string] : [])));
  if (cropSeeds.has(id)) return 'food';
  if (blockSeeds.has(id)) return 'block';
  if (treeKindOfSapling(id) !== null) return 'sapling';
  return 'splice';
}

/** Sorts a list by seed family (stable: the order inside a family stays as it was). `idOf` gives each item's seed id. */
export function sortBySeedFamily<T>(items: readonly T[], idOf: (t: T) => string): T[] {
  return items
    .map((t, i) => ({ t, i, f: SEED_FAMILIES.indexOf(seedFamily(idOf(t))) }))
    .sort((a, b) => a.f - b.f || a.i - b.i)
    .map((x) => x.t);
}

/** The list split into its families, in family order, empty families left out (each group keeps the list's order). */
export function groupBySeedFamily<T>(items: readonly T[], idOf: (t: T) => string): { family: SeedFamily; label: string; items: T[] }[] {
  return SEED_FAMILIES.map((family) => ({ family, label: SEED_FAMILY_LABEL[family], items: items.filter((t) => seedFamily(idOf(t)) === family) })).filter(
    (g) => g.items.length > 0,
  );
}
