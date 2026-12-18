// REALM START YIELD (B1 S2, the realm's balance gate; docs/PLAN-REALM-B1.md 4 + decision e): what digging out the WHOLE start land gives at
// the expected drop rates (REALM_BLOCK_DROPS by the block a terrain kind breaks as), how long it takes at the punch cooldown, and the gems it pays
// (REALM_TERRAIN_GEMS per terrain break: 0 in B1). balanceRealm.test.ts holds the gems under one hour of mixed play (balance.ts
// mixedGemsPerHour('new')), so a later terrain gem source cannot outpay play. Pure (the terrain is seeded).
import { REALM_BLOCK_DROPS, BLOCK_DROPS, BLOCK_HIT_COOLDOWN_MS } from './config.ts';
import { REALM_GEN, REALM_H, REALM_TERRAIN_GEMS } from './config/realm.ts';
import { getBlockType } from './blockTypes.ts';
import { getMaterialType } from './materials.ts';
import { startSizeOf } from './realm/codec.ts';
import { basePaletteOf, footprintOf, realmWindow } from './realm/grid.ts';
import { isTerrainKind, realmBlockId, realmHardness } from './realm/kinds.ts';
import { baseCell } from './realm/terrain.ts';
import { sweepLength } from './sweep.ts';
import { hitsForKind, lineTierOf, type ToolTiers } from './toolClass.ts';
import { world2 } from './realm/gen2/world.ts';
import { REALM_TREE_GEMS } from './config/realmTrees.ts';
import { AVG_TREE_WOOD, chopSecondsPerTree } from './balanceWorld.ts';
import { getFurnitureType } from './furniture.ts';
import { FORAGE_KINDS } from './realm/forage.ts';
import { FIND_DECOR, FIND_KINDS } from './realm/dailyFinds.ts';
import { getWildFindDef, WILD_FIND_DEFS, WILD_RING } from './wildFindTypes.ts';
import { LANDMARKS } from './realm/landmarks.ts';
import type { MaterialId } from './types.ts';
import { xpFor } from './xp.ts';

export interface RealmYield {
  /** Breakable terrain cells in the start window (y 1 up; bedrock and lava never break). */
  cells: number;
  /** Minutes of punching at BLOCK_HIT_COOLDOWN_MS per hit (hardness hits per block). */
  minutes: number;
  /** Expected gems (terrain breaks x REALM_TERRAIN_GEMS). */
  gems: number;
  /** Expected items (blocks and seeds). */
  items: Record<string, number>;
  /** The items at their baseValue (nothing sells; a measure for later trading). */
  itemValue: number;
}

/**
 * The expected yield of digging out the whole start land of a realm with this seed. GP3-5: `tier` (the forged pickaxe) and the Sweep
 * setting change only the SWINGS (WG10: or a ToolKit, the best tool per block family) (toolHardness hits per block, a line of sweepLength blocks per swing); the items per block never change.
 */
export function realmStartYield(seed: number, size?: number, gen: number = REALM_GEN, tier: ToolTiers = 'hand', sweepOn = true): RealmYield {
  return yieldOf(gen, seed, realmWindow(size ?? startSizeOf(gen), footprintOf(gen)), tier, sweepOn);
}

function yieldOf(gen: number, seed: number, win: { x0: number; z0: number; x1: number; z1: number }, tier: ToolTiers = 'hand', sweepOn = true): RealmYield {
  const line = sweepLength(lineTierOf(tier), sweepOn);
  const palette = basePaletteOf(gen);
  const items: Record<string, number> = {};
  let cells = 0;
  let hits = 0;
  let gems = 0;
  for (let z = win.z0; z < win.z1; z++)
    for (let x = win.x0; x < win.x1; x++)
      for (let y = 1; y < REALM_H; y++) {
        const kind = palette[baseCell(gen, seed, x, y, z)] ?? 'air';
        const id = realmBlockId(kind);
        if (!id || !isTerrainKind(kind)) continue;
        const type = getBlockType(id);
        const t = REALM_BLOCK_DROPS[type.rank];
        cells++;
        hits += hitsForKind(realmHardness(kind) ?? type.hardness, kind, tier) / line; // W-B8: per-kind hardness; WG10: a ToolKit by family
        gems += REALM_TERRAIN_GEMS;
        items[id] = (items[id] ?? 0) + t.block;
        if (type.seedId) items[type.seedId] = (items[type.seedId] ?? 0) + t.seed;
        for (const d of type.drops) items[d.item] = (items[d.item] ?? 0) + d.chance;
      }
  const itemValue = Object.entries(items).reduce((v, [id, n]) => v + n * getMaterialType(id as never).baseValue, 0);
  return { cells, minutes: (hits * BLOCK_HIT_COOLDOWN_MS) / 60_000, gems, items, itemValue };
}

export interface WorldYield extends RealmYield {
  /** The dig part alone: the whole claim dug out (the wilds are never dug, plots.ts inWilds). */
  dig: RealmYield;
  /** Wild trees on the island, each felled once (wood at AVG_TREE_WOOD, steady chop time). */
  trees: number;
  /** Item value per minute of the whole job (dig + fells). */
  valuePerMinute: number;
}

/**
 * GEN 2 START GATE (docs/PLAN-WORLD-GAMEPLAY.md 9 gate 1): everything a NEW gen 2 island gives once: the whole CLAIM dug out (the wilds are
 * never dug) plus every wild tree felled once. balanceRealm.test.ts holds: 0 gems, a long job (hours of punching), and an item value per
 * minute no richer than the gen 1 start land the game ships today (the island is bigger, never richer per minute of play).
 */
export function worldStartYield(seed: number): WorldYield {
  const w = world2(seed);
  const c = w.claim;
  const dig = yieldOf(2, seed, { x0: c.x0, z0: c.z0, x1: c.x0 + c.w, z1: c.z0 + c.d });
  const trees = w.trees.length;
  const items = { ...dig.items, wood: (dig.items.wood ?? 0) + trees * AVG_TREE_WOOD };
  const minutes = dig.minutes + (trees * chopSecondsPerTree(1)) / 60;
  const itemValue = dig.itemValue + trees * AVG_TREE_WOOD * getMaterialType('wood').baseValue;
  const gems = dig.gems + trees * REALM_TREE_GEMS;
  return { cells: dig.cells, minutes, gems, items, itemValue, dig, trees, valuePerMinute: itemValue / minutes };
}

/**
 * WG12 LANDMARKS (one-offs, never a faucet): what finding EVERY landmark on the list pays, at most, in one realm. Gems and gold are 0 by
 * construction (discoverLandmarks only grants xp and the listed existing decor pieces); balanceRealm.test.ts also checks it on real worlds.
 */
export function landmarkOneOffs(): { gems: number; gold: number; xp: number; giftValue: number; gifts: string[] } {
  const gifts = LANDMARKS.map((d) => d.gift).filter((g): g is string => g !== null);
  return { gems: 0, gold: 0, xp: LANDMARKS.filter((d) => d.xp !== false).length * xpFor({ t: 'landmark' }), giftValue: gifts.reduce((n, g) => n + getFurnitureType(g).baseValue, 0), gifts };
}

/**
 * G6 WILD PATCHES (value per hour, never a faucet of gems): the most the forage spots can give in one hour when a player picks every spot
 * the moment it regrows, at the dearest patch kind on every spot (the season rotation only spreads kinds, so this is the worst case).
 * Items are bag crops at baseValue; gems and gold are 0 by construction (pickForage pays only the crop). balanceRealm.test.ts holds it
 * under half of a mixed hour (the same bar as the other realm one-offs).
 */
/**
 * LW3 DAILY WILD FINDS (value per UTC day, never a faucet of gems): the most one day's finds can give, at the dearest bundle on every find
 * plus the dearest decor piece (a day can hold the every-Nth decor find). Gems and gold are 0 by construction (claimDailyFind writes only
 * items and a decor piece). balanceRealm.test.ts holds it at or under 10 minutes of mixed play (plan 4, OWNER OPEN).
 */
export function dailyFindsValuePerDay(perDay: number): { itemValue: number; gems: number; gold: number } {
  const bundleValue = (b: Record<string, number>): number => Object.entries(b).reduce((v, [id, n]) => v + n * getMaterialType(id as MaterialId).baseValue, 0);
  const best = Math.max(...FIND_KINDS.flatMap((k) => k.bundles.map(bundleValue)));
  const decor = Math.max(0, ...FIND_DECOR.map((id) => getFurnitureType(id).baseValue));
  return { itemValue: perDay * best + decor, gems: 0, gold: 0 };
}

/**
 * BIG-LAND-4 WILD FINDS (value per hour, never a faucet of gems): every spot taken the moment it grows back, all in the dearest BIOME
 * (its weighted mean find: baseValue + the extra item x its chance; the seed fixes each spot's kind by these weights), plus the ring's
 * gift every hour (the ring asks once a UTC day: this is the worst case x 24). takeWildFind pays items only. The one gem path is indirect: a find placed in a ROOM and broken again rolls the LR1 break table
 * (config BLOCK_DROPS); `roomGems` is that expected gem value per hour when every find of the hour is broken in a room.
 */
export function wildFindsValuePerHour(spots: number, regrowMs: number): { itemValue: number; gems: number; gold: number; roomGems: number } {
  const value = (f: (typeof WILD_FIND_DEFS)[number]): number => f.baseValue + (f.extra ? f.extra.chance * getMaterialType(f.extra.item as MaterialId).baseValue : 0);
  const grown = WILD_FIND_DEFS.filter((f) => f.weight > 0);
  const mean = (biome: string): number => {
    const list = grown.filter((f) => f.biome === biome);
    return list.reduce((v, f) => v + f.weight * value(f), 0) / list.reduce((w, f) => w + f.weight, 0);
  };
  const best = Math.max(...[...new Set(grown.map((f) => f.biome))].map(mean));
  const perHour = (spots * 3_600_000) / regrowMs;
  const gift = value(getWildFindDef(WILD_RING.gift));
  const gemOf = (rank: keyof typeof BLOCK_DROPS): number => BLOCK_DROPS[rank].gem * ((BLOCK_DROPS[rank].gemMin + BLOCK_DROPS[rank].gemMax) / 2);
  const worstGem = Math.max(...grown.map((f) => gemOf(f.rank)));
  return { itemValue: perHour * best + gift, gems: 0, gold: 0, roomGems: (perHour + 1) * worstGem };
}

export function forageValuePerHour(spots: number, regrowMs: number): { itemValue: number; gems: number; gold: number } {
  const best = Math.max(...FORAGE_KINDS.map((k) => k.qty * getMaterialType(k.item as MaterialId).baseValue));
  return { itemValue: (spots * best * 3_600_000) / regrowMs, gems: 0, gold: 0 };
}
