// W-B8 HARDNESS PER BLOCK: the one table of "hits to break" for every block id and realm kind, feeding the GP3-5 tool tiers (sweep.ts
// toolHardness) and QUICK BREAK. Block ids read blocks.json `hardness`; realm terrain kinds may have their own (config TERRAIN_HARDNESS,
// never softer than the block they drop as). Pure.
import { BLOCK_TYPES, getBlockType, isBlockId } from './blockTypes.ts';
import { TERRAIN_HARDNESS } from './config/blocks.ts';
import { REALM_QUICK_DIV } from './config/realm.ts';
import { realmBlockId, realmHardness } from './realm/kinds.ts';
import { toolHardness } from './sweep.ts';
import { tierForKind, type ToolTiers } from './toolClass.ts';

/** Every block id -> its hardness (blocks.json). */
export const BLOCK_HARDNESS: Readonly<Record<string, number>> = Object.fromEntries(BLOCK_TYPES.map((b) => [b.id, b.hardness]));

/** Hits by hand for a block id or a realm kind ("t:stone", "grass", "dirt", "oak_stairs@2"); null = never breaks (air, bedrock, lava, unknown). */
export function kindHardness(kind: string): number | null {
  return isBlockId(kind) ? getBlockType(kind).hardness : realmHardness(kind);
}

/** The realm kinds with a hardness of their own (config TERRAIN_HARDNESS) and the block each breaks as. */
export function terrainHardnessRows(): { kind: string; hardness: number; breaksAs: string | null; blockHardness: number | null }[] {
  return Object.entries(TERRAIN_HARDNESS).map(([kind, hardness]) => {
    const breaksAs = realmBlockId(kind);
    return { kind, hardness, breaksAs, blockHardness: breaksAs ? getBlockType(breaksAs).hardness : null };
  });
}

/** Hits to break with QUICK BREAK (ceil(h / REALM_QUICK_DIV)) and then the tool tier (toolHardness; a ToolKit by family), at least 1. Null = never breaks. */
export function hitsToBreak(kind: string, opts: { tier?: ToolTiers; quick?: boolean } = {}): number | null {
  const h = kindHardness(kind);
  if (h === null) return null;
  const base = opts.quick ? Math.max(1, Math.ceil(h / REALM_QUICK_DIV)) : h;
  return toolHardness(base, tierForKind(kind, opts.tier)); // WG10: a ToolKit picks the best tool for the kind's family
}
