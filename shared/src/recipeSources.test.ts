import { expect, it } from 'vitest';
import forage from '../data/forage.json';
import midwinter from '../data/midwinter.json';
import { sourceOf } from './book.ts';
import { RECIPE_INGREDIENTS } from './recipeKnown.ts';
import { blockDrops } from './blocks.ts';
import { BLOCK_TYPES } from './blockTypes.ts';
import { REALM_AGENT_FINDS, REALM_TERRAIN_SEEDS } from './config/blocks.ts';
import { DAILY_CRYPT_ENABLED, DAILY_CRYPT_SHARDS } from './config/dailyCrypt.ts';
import { MIDWINTER_BOUGHS_PER_TREE, MIDWINTER_ENABLED } from './config/events.ts';
import { GEM_CHANCE, MINE_BANDS_ENABLED, MINE_DEEP_BANDS } from './config/mine.ts';
import { WOODS_HOLLOW_LOOT, WOODS_TREES } from './config/woods.ts';
import { makesItem, RECIPES } from './crafting.ts';
import { CRYPT_SHARD } from './dungeon/dailyRun.ts';
import { LOOT_TABLES } from './dungeon/loot.ts';
import { caveSaltDrop } from './dungeon/mineBands.ts';
import { MINE_BLOCKS } from './dungeon/mineBlocks.ts';
import { CATCH_TYPES } from './fish.ts';
import { FORGE } from './forge.ts';
import { GEAR_PIECES } from './gear.ts';
import { CROP_TYPES, DRINK_TYPES, FOOD_TYPES, isMaterialId } from './materials.ts';
import { packOdds, PACK_TYPES } from './packs.ts';
import { SOUTH_BEACH } from './southBeach.ts';
import { allRecipes } from './spliceRule.ts';
import { STALLS, stallGoods } from './square.ts';
import { STATION_RECIPES } from './stations.ts';
import { WOODS } from './woodsLayout.ts';

// Only actual rewards, catches and goods count. Registering a new material or
// writing a hint for it must never be enough to make this check pass.
function worldSources(): Set<string> {
  const found = new Set<string>();
  for (const { seed, chance } of [...REALM_AGENT_FINDS, ...Object.values(REALM_TERRAIN_SEEDS).flat()]) {
    if (chance > 0) found.add(seed);
  }
  if (DAILY_CRYPT_ENABLED && DAILY_CRYPT_SHARDS > 0) found.add(CRYPT_SHARD);
  if (MIDWINTER_ENABLED && MIDWINTER_BOUGHS_PER_TREE > 0) found.add(midwinter.bough);
  for (const { id, weight } of CATCH_TYPES) if (weight > 0) found.add(id);
  for (const table of LOOT_TABLES) {
    for (const d of table.drops) if (table.rolls > 0 && d.weight > 0 && d.max > 0) found.add(d.item);
  }
  for (const { drop } of MINE_BLOCKS) if (drop && drop.max > 0) found.add(drop.item);
  if (GEM_CHANCE > 0) found.add('gem');
  if (MINE_BANDS_ENABLED) for (const b of MINE_DEEP_BANDS) if (b.chance > 0) found.add(b.block);
  for (let cell = 0; cell < 1000; cell++) {
    const salt = caveSaltDrop('stone', 42, 1, cell);
    if (salt && salt.qty > 0) found.add(salt.item);
  }
  for (const tree of WOODS.trees) {
    const { wood, extras } = WOODS_TREES[tree.kind];
    if (wood.max > 0) found.add('wood');
    for (const [id, chance] of Object.entries(extras)) if (chance > 0) found.add(id);
    if (tree.hollow) for (const [id, qty] of Object.entries(WOODS_HOLLOW_LOOT)) if (qty > 0) found.add(id);
  }
  for (const patch of [...forage.kinds, forage.mint]) if (patch.qty > 0) found.add(patch.item);
  for (const { kind } of SOUTH_BEACH.spots) {
    for (const [id, qty, weight] of SOUTH_BEACH.loot[kind]) if (qty > 0 && weight > 0) found.add(id);
  }
  for (const stall of STALLS) {
    for (const { kind, id } of stallGoods(stall.id)) {
      if (kind === 'seeds' || kind === 'blocks') found.add(id);
      if (kind !== 'packs') continue;
      const pack = PACK_TYPES.find(p => p.id === id)!;
      for (const row of packOdds(pack)) {
        for (const item of row.items) if (row.percent > 0 && item.kind === 'material') found.add(item.id);
      }
    }
  }
  return found;
}

it('gives a gathering hint for each new kitchen ingredient', () => {
  for (const id of RECIPE_INGREDIENTS) expect(sourceOf(id), id).toBeTruthy();
});

it('every recipe ingredient has a source, including slot dishes and all steps of intermediate goods', () => {
  const found = worldSources();
  const recipes = [
    ...FOOD_TYPES.map(r => ({ id: r.id, inputs: r.inputs, makes: r.id })),
    ...DRINK_TYPES.map(r => ({ id: r.id, inputs: r.inputs, makes: r.id })),
    ...STATION_RECIPES.filter(r => !r.dish),
    ...RECIPES.map(r => ({ id: r.id, inputs: r.inputs, makes: makesItem(r) ? r.makes : null })),
    ...FORGE.smelting.map(r => ({ id: r.bar, inputs: { [r.ore]: FORGE.orePerBar }, makes: r.bar })),
    ...GEAR_PIECES.map(r => ({ id: r.id, inputs: r.bars, makes: null })),
  ];

  // Follow production forwards from reachable sources. Cycles without a
  // starting ingredient stay unreachable, even when every item has a recipe.
  let before: number;
  do {
    before = found.size;
    for (const { a, b, result } of allRecipes()) if (found.has(a) && found.has(b)) found.add(result);
    for (const { seed, id } of CROP_TYPES) if (found.has(seed)) found.add(id);
    for (const block of BLOCK_TYPES) {
      if (block.seedId && found.has(block.seedId)) found.add(block.id);
      if (!found.has(block.id)) continue;
      // Independent rolls at their minimum reveal every possible drop, including seeds.
      for (const item of Object.keys(blockDrops(block, () => 0).materials)) found.add(item);
    }
    for (const { inputs, makes } of recipes) {
      if (makes && Object.keys(inputs).every(id => found.has(id))) found.add(makes);
    }
  } while (found.size !== before);

  const missing = recipes.flatMap(r => Object.keys(r.inputs)
    .filter(id => !isMaterialId(id) || !found.has(id))
    .map(id => `${r.id} needs ${id}`));
  expect(missing).toEqual([]);
});
