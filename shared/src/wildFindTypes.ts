// BIG-LAND-4 SLICE 1 WILD FINDS: the data side (shared/data/wildFinds.json). Every find kind is a BLOCK id: blockTypes.ts appends these
// AFTER the splice tree blocks (so no earlier block moves), never in the catalog, never in a pack, no seed (so no splice pool moves). The
// placing rules (realm/wildFinds.ts) read the biome and weight. Data only, no rules.
import data from '../data/wildFinds.json';
import type { BlockType } from './blockTypes.ts';
import type { MaterialId } from './types.ts';

export type WildBiome = 'meadow' | 'shore' | 'highland' | 'ring';
export const WILD_BIOMES: readonly Exclude<WildBiome, 'ring'>[] = ['meadow', 'shore', 'highland'];

export interface WildFindDef {
  id: string;
  name: string;
  /** One calm line (the Book's card once found). */
  line: string;
  biome: WildBiome;
  /** How often it grows in its biome (0 = only the mushroom ring gives it). */
  weight: number;
  rank: BlockType['rank'];
  hardness: number;
  family: BlockType['family'];
  baseValue: number;
  icon: BlockType['icon'];
  /** An existing item that sometimes comes along when it is taken. */
  extra?: { item: string; chance: number };
}

interface RingData {
  gift: string;
  chance: number;
  line: string;
  quiet: string;
}

const D = data as unknown as { finds: WildFindDef[]; ring: RingData };
export const WILD_FIND_DEFS: readonly WildFindDef[] = D.finds;
export const WILD_RING: Readonly<RingData> = D.ring;

const IDS: ReadonlySet<string> = new Set(D.finds.map((f) => f.id));
/** True for a wild find block id. */
export const isWildFindId = (id: string): boolean => IDS.has(id);
export function getWildFindDef(id: string): WildFindDef {
  const f = D.finds.find((x) => x.id === id);
  if (!f) throw new Error(`unknown wild find ${id}`);
  return f;
}

/** The finds as blocks (bag, building, rooms, the land). */
export const WILD_FIND_BLOCKS: BlockType[] = D.finds.map((f) => ({
  id: f.id as BlockType['id'],
  name: f.name,
  hardness: f.hardness,
  rank: f.rank,
  family: f.family,
  baseValue: f.baseValue,
  inCatalog: false,
  drops: [],
  seedId: null as MaterialId | null,
  placeIn: ['hotel', 'shop', 'farm'],
  icon: f.icon,
  inPack: false,
  inSeedPack: false,
}));
