// WG1 TREE DATA (docs/PLAN-WORLD-GAMEPLAY.md 3.1): the realm's tree kinds (shared/data/trees.json). Data and types only, no other imports, so
// materials.ts (saplings as seed items) and seeds.ts can read it without a cycle. Rules: shared/src/realm/trees.ts.

import treeData from '../data/trees.json';
import type { Icon } from './icons.ts';
import type { Rank, SaplingId, TreeKindId } from './types.ts';

export interface TreeKind {
  id: TreeKindId;
  name: string;
  /** The rank of the kind and of its sapling. */
  rank: Rank;
  /** True = it grows wild (computed from the land's seed). */
  wild: boolean;
  /** Its share among the wild kinds of a grove. */
  weight: number;
  /** True = wild only within reach of water (gen 1 lands have no natural water: never wild there). */
  nearWater?: boolean;
  /** A planted sapling is a grown tree after this long, ms (sprout, young, grown: REALM_TREE_SPROUT_SHARE). */
  growMs: number;
  /** The sapling item's baseValue. */
  saplingValue: number;
  /** The sapling's icon. */
  icon: Icon;
}

export const TREE_DATA = treeData as TreeKind[];

const BY_ID = new Map<string, TreeKind>(TREE_DATA.map((t) => [t.id, t]));

/** The sapling item of a tree kind. */
export const saplingOf = (kind: TreeKindId): SaplingId => `${kind}_sapling`;

/** The tree kind a sapling grows, or null for anything else. */
export function treeKindOfSapling(id: string): TreeKind | null {
  return id.endsWith('_sapling') ? (BY_ID.get(id.slice(0, -'_sapling'.length)) ?? null) : null;
}

/** True for a sapling item (`<tree>_sapling` of a kind in trees.json). */
export function isSaplingId(id: string): id is SaplingId {
  return treeKindOfSapling(id) !== null;
}

export function getTreeKind(id: string): TreeKind {
  const t = BY_ID.get(id);
  if (!t) throw new Error(`unknown tree kind ${id}`);
  return t;
}

export const isTreeKindId = (id: string): id is TreeKindId => BY_ID.has(id);
