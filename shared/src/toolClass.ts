// WG10 TOOLS + BLOCK FAMILIES (docs/PLAN-WORLD-GAMEPLAY.md 2; NOTES WG10 TOOLS + FAMILIES). Every block has a FAMILY (blocks.json
// `family`): soil, wood, stone, glass, metal. The RIGHT tool class breaks a block of its family in fewer hits (the tier's SWEEP_HIT_FACTOR,
// toolHardness); the wrong one changes nothing; the fist always works. Only the tool IN THE HAND counts (owner 26 Dec, kitInHand): nothing is picked by itself. One block per swing (owner 3 Dec), no drop multiplier: items per block never change. Pure.
import { getBlockType, isBlockId, type BlockFamily } from './blockTypes.ts';
import { HAND_REQUIRED } from './config/tools.ts';
import { AXE_TIER_OF_AXE, SHOVEL_HIT_FACTOR, SHOVEL_TIER_OF_SHOVEL, SWEEP_HIT_FACTOR, SWEEP_TIER_OF_PICKAXE, type SweepTier } from './config/sweep.ts';
import { ownedAxe, ownedPickaxe, ownedShovel, type ShovelType } from './gear.ts';
import { realmBlockId } from './realm/kinds.ts';
import { toolHardness } from './sweep.ts';
import type { GearId } from './types.ts';

/** The tool classes a block punch can swing (the fist is 'hand' in every class). */
export type ToolClass = 'pickaxe' | 'axe' | 'shovel';

/** The tier the player owns in every tool class. */
export type ToolKit = Readonly<Record<ToolClass, SweepTier>>;

/** What a hit rule takes: one tier for every block (the old GP3-5 pickaxe tier, balance tables) or the owned kit (picked per family). */
export type ToolTiers = SweepTier | ToolKit;

/** The tool class that breaks a family faster; null = glass: ANY tool helps (the best owned one). */
export const FAMILY_TOOL: Readonly<Record<BlockFamily, ToolClass | null>> = { soil: 'shovel', wood: 'axe', stone: 'pickaxe', metal: 'pickaxe', glass: null };

/** No tools at all (a new player). */
export const HAND_KIT: ToolKit = { pickaxe: 'hand', axe: 'hand', shovel: 'hand' };

/** The tiers of the player's forged pickaxe, axe and shovel ('hand' = none). */
export function toolKitOf(gear: readonly GearId[]): ToolKit {
  const p = ownedPickaxe(gear);
  const a = ownedAxe(gear);
  const s = ownedShovel(gear);
  return {
    pickaxe: (p && SWEEP_TIER_OF_PICKAXE[p.id]) || 'hand',
    axe: (a && AXE_TIER_OF_AXE[a.id]) || 'hand',
    shovel: (s && SHOVEL_TIER_OF_SHOVEL[s.id]) || 'hand',
  };
}

/** What the hand brings to a block hit: the kit with only the held class in it; a bare hand, a rod or a block in the hand = the fist. */
export function kitInHand(kit: ToolKit, hand: string | null, enabled: boolean = HAND_REQUIRED): ToolKit {
  if (!enabled) return kit;
  const at = (c: ToolClass): SweepTier => (hand === c ? kit[c] : 'hand');
  return { pickaxe: at('pickaxe'), axe: at('axe'), shovel: at('shovel') };
}

/** The family of a block id or a realm kind ("t:stone", "grass", "oak_stairs@2"); null = no block (air, bedrock, lava, unknown). */
export function kindFamily(kind: string): BlockFamily | null {
  const id = isBlockId(kind) ? kind : realmBlockId(kind);
  return id ? getBlockType(id).family : null;
}

/** The hit factor of a tool class at a tier (WG10: the shovel has its own table, the pickaxe and axe use SWEEP_HIT_FACTOR). */
export function toolFactor(tool: ToolClass | null, tier: SweepTier): number {
  return tool === 'shovel' ? SHOVEL_HIT_FACTOR[tier] : SWEEP_HIT_FACTOR[tier];
}

/** The best owned tool for a family: its class (null = the fist), tier and hit factor. Glass takes the owned tool with the lowest factor. */
export function bestToolFor(family: BlockFamily, kit: ToolKit): { tool: ToolClass | null; tier: SweepTier; factor: number } {
  const cls = FAMILY_TOOL[family];
  const classes: readonly ToolClass[] = cls ? [cls] : ['pickaxe', 'axe', 'shovel'];
  let best: { tool: ToolClass | null; tier: SweepTier; factor: number } = { tool: null, tier: 'hand', factor: 1 };
  for (const c of classes) {
    if (kit[c] === 'hand') continue;
    const f = toolFactor(c, kit[c]);
    if (f < best.factor) best = { tool: c, tier: kit[c], factor: f };
  }
  return best;
}

/** Hits a block of this hardness and family needs: one tier = SWEEP_HIT_FACTOR on every block (old callers, balance tables); a kit = the family's best tool. At least 1. */
export function hitsWith(hardness: number, family: BlockFamily | null | undefined, tools: ToolTiers | undefined): number {
  if (tools === undefined) return toolHardness(hardness, 'hand');
  if (typeof tools === 'string') return toolHardness(hardness, tools);
  const f = family ? bestToolFor(family, tools).factor : 1;
  return Math.max(1, Math.ceil(hardness * f - 1e-9));
}

/** Hits for a block id or realm kind of this (already quick-break adjusted) hardness (see hitsWith). */
export function hitsForKind(hardness: number, kind: string, tools: ToolTiers | undefined): number {
  return hitsWith(hardness, typeof tools === 'object' ? kindFamily(kind) : null, tools);
}

/** The tier that sets a sweep LINE (the old pickaxe rule; SWEEP_ENABLED is off, so every line is 1). */
export function lineTierOf(tools: ToolTiers | undefined): SweepTier {
  if (tools === undefined) return 'hand';
  return typeof tools === 'string' ? tools : tools.pickaxe;
}

/** Number of planting targets a shovel can line up. Each target still needs one seed and a separate press. */
export const FOOD_BED = {
  hand: { width: 3, rows: 1 },
  copper: { width: 5, rows: 1 },
  iron: { width: 7, rows: 1 },
  steel: { width: 7, rows: 2 },
} as const satisfies Record<SweepTier, { width: number; rows: number }>;

/** Workshop text of a shovel (it counts while it is in the hand). */
export function shovelEffect(s: ShovelType): string {
  const tier = SHOVEL_TIER_OF_SHOVEL[s.id] ?? 'hand';
  const less = Math.round((1 - SHOVEL_HIT_FACTOR[tier]) * 100);
  const { width, rows } = FOOD_BED[tier];
  const extent = rows === 2 ? 'two rows of ' + width : 'a row of ' + width;
  return `In your hand it digs soil in ${less}% fewer hits. Start in the middle and tap Plant for each crop, up to ${extent}.`;
}
