import { getMaterialType } from './materials.ts';
import { FORGE, smelt, smeltRecipe } from './forge.ts';
import { decodeRealm } from './realm/codec.ts';
import { placeRealmBlock } from './realm/place.ts';
import { findSpawn } from './realm/terrain.ts';
import { realmToyAt } from './realm/toys.ts';
import { describe, expect, it } from 'vitest';
import { canCraft, craft, getRecipe, RECIPES, recipeQty, recipesAt } from './crafting.ts';
import { maxCrafts } from './makeMax.ts';
import { BLOCK_TYPES } from './blockTypes.ts';
import { FURNITURE_TYPES } from './furniture.ts';
import { isMaterialId } from './materials.ts';
import { RANKS } from './ranks.ts';
import { getFurnitureType } from './furniture.ts';
import { isStyleUnlocked } from './economy.ts';
import { createNewPlayer } from './newPlayer.ts';
import { findStyle } from './styles.ts';
import type { GameState } from './gameState.ts';
import type { MaterialId } from './types.ts';
import { BARDS_CORNER_PIECES, BEDCHAMBER_PIECES, FISHERS_REST_PIECES, GARDEN_BARN_PIECES, HEARTH_SUPPER_PIECES, MINER_LODGE_PIECES } from './moreItems.ts';

function withMaterials(m: Partial<Record<MaterialId, number>>): GameState {
  const s = createNewPlayer();
  return { ...s, player: { ...s.player, materials: m } };
}

describe('recipes (section 10)', () => {
  it('has the 7 recipes with the ingredients of section 10, and one trophy per enemy type (step 9e)', () => {
    expect(recipesAt('crafting').map((r) => r.id)).toEqual(['bone_chair', 'skull_lamp', 'coffin_table', 'wall_torch', 'bone_throne', 'crypt_flagstones', 'bone_wall', 'long_bone_wall', 'skull_niche_wall', 'bug_jar', 'slime_jar', 'bat_wing_fan', 'skull_trophy', 'mimic_chest', 'kings_banner', 'shard_lantern', 'shard_reliquary', 'shard_obelisk', 'fish_tank', 'mounted_fish', 'fishing_net', 'shell_lamp', 'driftwood_bench', 'anchor', 'pearl_chandelier', 'sunken_throne', 'lake_pebbles', 'reed_wall', 'spice_bundle', 'antler_mount',
      'jelly_settle', 'gumball_chair', 'gumdrop_lamp', 'glazed_table', 'swirl_rug', 'sugarglass_vase', 'twin_lanterns', 'bonbon_shelf', 'lollipop_lamp', 'sweetheart_settle', 'table_for_two', 'grand_jelly_throne',
      // RF rare finds (rareFinds.ts)
      'moonveil_screen', 'nightpearl_orrery', 'ringbearer_hand', 'ancestor_shrine', 'gilded_vault_door', 'greedy_guts', 'royal_bone_harp', 'kings_heart_jar', 'jewel_window', 'prospector_pan', 'diamond_prism', 'golden_oak', 'best_catch_plaque',
      // MI-4 floors and walls (recipesMinerLodge.json)
      'slate_flags', 'blue_glaze_tiles', 'garden_pavers', 'rush_matting', 'green_wainscot', 'ivy_brick', 'copper_panels', 'night_sky_plaster']);
    expect(getRecipe('coffin_table').inputs).toEqual({ bone: 12, wood: 4, cloth: 2, chest_hinge: 2 });
    expect(getRecipe('bone_throne').inputs).toEqual({ throne_piece: 5 });
    expect(getRecipe('crypt_flagstones')).toMatchObject({ makesKind: 'floor', inputs: { bone: 8, crystal: 2 } });
    expect(getRecipe('bone_wall')).toMatchObject({ makesKind: 'wall', inputs: { bone: 10, cloth: 4 } });
    for (const r of recipesAt('crafting')) {
      if (r.makesKind === 'furniture') expect(getFurnitureType(r.makes).inCatalog).toBe(false);
      else if (r.makesKind !== 'material') expect(findStyle(r.makesKind, r.makes)?.inCatalog).toBe(false);
    }
  });

  it('crafting costs more than the item sells for (not the throne: its pieces only come from the boss)', () => {
    for (const r of RECIPES.filter((x) => x.makesKind === 'furniture' && x.id !== 'bone_throne')) { // also the carpentry pieces
      const cost = Object.entries(r.inputs).reduce((a, [id, n]) => a + getMaterialType(id as MaterialId).baseValue * (n ?? 0), 0);
      expect(cost).toBeGreaterThanOrEqual(getFurnitureType(r.makes).baseValue);
    }
  });

  it('the crypt furniture asks and is worth what its rank says: an ultra rare at least 70, the throne as much as the other thrones', () => {
    for (const id of ['bone_chair', 'skull_lamp', 'coffin_table', 'wall_torch']) {
      expect(getFurnitureType(id).rank, id).toBe('ultra_rare');
      expect(getFurnitureType(id).baseValue, id).toBeGreaterThanOrEqual(70);
    }
    for (const id of ['sunken_throne', 'heartwood_throne', 'grand_jelly_throne']) expect(getFurnitureType('bone_throne').baseValue).toBe(getFurnitureType(id).baseValue);
  });

  it('makes furniture from the materials, through the ledger', () => {
    const s = withMaterials({ bone: 11, wood: 2, rusty_buckle: 2 });
    const next = craft(getRecipe('bone_chair'), s, 5)!;
    expect(next.player.materials).toEqual({ bone: 1 });
    expect(next.items.filter((i) => i.typeId === 'bone_chair' && i.roomId === null)).toHaveLength(1);
    expect(next.ledger.at(-1)).toMatchObject({ reason: 'craft', materials: { bone: -10, wood: -2, rusty_buckle: -2 } });
  });

  it('fails without all ingredients', () => {
    expect(craft(getRecipe('bone_chair'), withMaterials({ bone: 9, wood: 2, rusty_buckle: 2 }), 0)).toBeNull();
    expect(craft(getRecipe('bone_throne'), withMaterials({ throne_piece: 4 }), 0)).toBeNull();
  });

  it('a style recipe unlocks the style forever (once)', () => {
    const next = craft(getRecipe('bone_wall'), withMaterials({ bone: 20, cloth: 8 }), 0)!;
    expect(isStyleUnlocked(next, 'wall', 'bone_wall')).toBe(true);
    expect(next.player.materials).toEqual({ bone: 10, cloth: 4 });
    expect(craft(getRecipe('bone_wall'), next, 0)).toBeNull();
  });
});

describe('carpentry (step M-A, MA-1)', () => {
  const IDS = ['plank_stool', 'plank_bench', 'plank_table', 'stone_fireplace', 'glass_lamp', 'brick_oven', 'thatch_rug', 'clay_jug', 'stone_planter', 'lantern_post', 'glass_cabinet', 'brick_pillar'];
  const cells = (id: string) => { const t = getFurnitureType(id); return [t.w / 32, t.d / 32]; };

  it('has the 12 pieces of PLAN-1B with fixed ids and cell sizes, not in the catalog, one recipe each', () => {
    // MI-1 SNUG BEDCHAMBER adds 4 carpentry pieces of its own (moreItems.test.ts); the PLAN-1B 12 stay as they are.
    const plan1b = recipesAt('carpentry').filter((r) => r.makesKind === 'furniture' && !BEDCHAMBER_PIECES.includes(r.makes) && !MINER_LODGE_PIECES.includes(r.makes) && !FISHERS_REST_PIECES.includes(r.makes) && !BARDS_CORNER_PIECES.includes(r.makes) && !GARDEN_BARN_PIECES.includes(r.makes) && !HEARTH_SUPPER_PIECES.includes(r.makes) && !r.makes.startsWith('pressed_') && r.makes !== 'jewel_plinth'); // RB4: + the jewel plinth (jewelPlinth.test.ts); MI-13: + 19 pressed blooms; MI-5: + 12 lodge pieces; MI-7: + 12 Fisher's Rest pieces; MI-14: + 5 Bard's Corner pieces; MI-11: + 8 Garden and Barn pieces
    expect(plan1b.map((r) => r.id)).toEqual(IDS);
    expect(plan1b.map((r) => r.makes)).toEqual(IDS);
    expect(cells('plank_stool')).toEqual([1, 1]);
    expect(cells('plank_bench')).toEqual([2, 1]);
    expect(cells('plank_table')).toEqual([2, 2]);
    expect(cells('stone_fireplace')).toEqual([2, 1]);
    expect(cells('glass_lamp')).toEqual([1, 1]);
    expect(cells('brick_oven')).toEqual([2, 1]);
    expect(cells('thatch_rug')).toEqual([2, 2]);
    expect(cells('clay_jug')).toEqual([1, 1]);
    expect(cells('stone_planter')).toEqual([1, 1]);
    expect(cells('lantern_post')).toEqual([1, 1]);
    expect(cells('glass_cabinet')).toEqual([1, 2]);
    expect(cells('brick_pillar')).toEqual([1, 1]);
    for (const id of IDS) {
      const t = getFurnitureType(id);
      expect(t.inCatalog, id).toBe(false);
      expect(RANKS, id).toContain(t.rank);
      expect(FURNITURE_TYPES.filter((x) => x.id === id), id).toHaveLength(1);
    }
    expect(getFurnitureType('plank_stool').seats).toHaveLength(1);
    expect(getFurnitureType('plank_bench').seats).toHaveLength(2);
    expect(getFurnitureType('plank_table').surface).toBe(true);
    expect(getFurnitureType('clay_jug').onSurface).toBe(true);
    expect(getFurnitureType('thatch_rug').blocks).toBe(false);
    expect(getFurnitureType('brick_oven').placeIn).toBe('shop');
    for (const id of ['stone_fireplace', 'glass_lamp', 'lantern_post']) expect(getFurnitureType(id).light, id).toBeDefined();
  });

  it('every input exists; most are blocks; no gold; at least one block per recipe', () => {
    const blockIds = new Set<string>(BLOCK_TYPES.map((b) => b.id));
    for (const r of recipesAt('carpentry')) {
      for (const id of Object.keys(r.inputs)) expect(isMaterialId(id), id).toBe(true);
      expect(Object.keys(r.inputs).some((id) => blockIds.has(id)), r.id).toBe(true);
      expect(Object.keys(r.inputs), r.id).not.toContain('gold');
    }
  });

  it('RULE: a piece is worth no more than its ingredients (so crafting never beats the catalog or the trader)', () => {
    for (const r of recipesAt('carpentry')) {
      const cost = Object.entries(r.inputs).reduce((a, [id, n]) => a + getMaterialType(id as MaterialId).baseValue * (n ?? 0), 0);
      const value = r.makesKind === 'material' ? getMaterialType(r.makes as MaterialId).baseValue * recipeQty(r) : getFurnitureType(r.makes).baseValue;
      expect(value, r.id).toBeLessThanOrEqual(cost);
    }
  });

  it('recipes accept BLOCK ids as inputs and spend them through the ledger (blocks live in Player.materials)', () => {
    const r = getRecipe('plank_bench');
    expect(r.inputs).toEqual({ planks: 4, cloth: 1 });
    const s = withMaterials({ planks: 5, cloth: 1 });
    expect(canCraft(r, s)).toBe(true);
    expect(canCraft(r, withMaterials({ planks: 3, cloth: 1 }))).toBe(false);
    const next = craft(r, s, 7)!;
    expect(next.player.materials).toEqual({ planks: 1 });
    expect(next.items.filter((i) => i.typeId === 'plank_bench' && i.roomId === null)).toHaveLength(1);
    expect(next.ledger.at(-1)).toMatchObject({ reason: 'craft', materials: { planks: -4, cloth: -1 } });
    expect(next.player.wallet.gold).toBe(s.player.wallet.gold);
    expect(JSON.stringify(next.player.seen)).toContain('plank_bench');
  });

  it('turns smelted copper into one lantern block that lights the land after reload', () => {
    const r = getRecipe('lantern_block');
    expect(r).toMatchObject({ station: 'carpentry', makes: 'lantern_block', makesKind: 'material', inputs: { copper_bar: 1, glass: 1, coal: 1 } });
    expect(getRecipe('deep_lamp')).toMatchObject({ makes: 'deep_lamp', makesKind: 'furniture' });
    const ore = withMaterials({ copper_ore: FORGE.orePerBar, glass: 1, coal: 1 });
    expect(craft(r, ore, 1)).toBeNull();
    const bars = smelt(ore, 'copper_bar', 2)!;
    const made = craft(r, bars, 3)!;
    expect(made.player.wallet.gems).toBe(ore.player.wallet.gems - smeltRecipe('copper_bar').fee);
    expect(made.player.materials).toEqual({ lantern_block: 1 });
    expect(made.ledger.at(-1)).toMatchObject({ reason: 'craft', materials: { copper_bar: -1, glass: -1, coal: -1, lantern_block: 1 } });
    expect(craft(r, made, 4)).toBeNull();
    const g = decodeRealm(made.realm);
    const { x, y, z } = findSpawn(g);
    const placed = placeRealmBlock(made, g, { x, y: y - 1, z, n: [0, 1, 0] }, r.makes, 5, null);
    if (!placed.ok) throw Error(placed.problem);
    expect(placed.state.player.materials.lantern_block ?? 0).toBe(0);
    expect(realmToyAt(decodeRealm(placed.state.realm), x, y, z)).toBe('lantern');
  });

  it('every carpentry recipe can be crafted from exactly its inputs', () => {
    for (const r of recipesAt('carpentry')) {
      const next = craft(r, withMaterials({ ...r.inputs }), 1);
      expect(next, r.id).not.toBeNull();
      expect(next!.player.materials, r.id).toEqual(r.makesKind === 'material' ? { [r.makes]: recipeQty(r) } : {});
    }
  });
});

describe('SH1 + SH4: the Dye tub (dyes and stained glass)', () => {
  const COLOURS = ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'white', 'black'];
  it('eight dyes from crops (coal for black) and eight stained glass recipes of 4 clear glass + 1 dye -> 4', () => {
    const dye = recipesAt('dye');
    expect(dye.filter((r) => r.makes.endsWith('_dye')).map((r) => r.makes)).toEqual(COLOURS.map((c) => `${c}_dye`));
    expect(dye.filter((r) => r.makes.endsWith('_glass')).map((r) => r.makes)).toEqual(COLOURS.map((c) => `${c}_glass`));
    for (const r of dye) {
      expect(r.makesKind).toBe('material');
      expect(isMaterialId(r.makes), r.id).toBe(true);
      for (const id of Object.keys(r.inputs)) expect(isMaterialId(id), id).toBe(true);
      if (r.makes.endsWith('_dye')) {
        expect(getMaterialType(r.makes as MaterialId).icon.shape).toBe('dye');
        for (const id of Object.keys(r.inputs)) expect(['crop', 'material']).toContain(getMaterialType(id as MaterialId).group);
      } else {
        expect(r.inputs).toEqual({ glass: 4, [r.makes.replace('_glass', '_dye')]: 1 });
        expect(recipeQty(r)).toBe(4);
        expect(getMaterialType(r.makes as MaterialId).group).toBe('block');
      }
    }
    // One dye shape, recoloured: every dye a different main colour.
    expect(new Set(COLOURS.map((c) => getMaterialType(`${c}_dye` as MaterialId).icon.colors[0])).size).toBe(8);
  });

  it('a dye is made through the ledger: 2 beets in, 1 red dye out, in ONE craft entry', () => {
    const next = craft(getRecipe('red_dye'), withMaterials({ beet: 3 }), 10)!;
    expect(next.player.materials.beet).toBe(1);
    expect(next.player.materials.red_dye).toBe(1);
    expect(next.ledger.at(-1)).toMatchObject({ reason: 'craft', materials: { beet: -2, red_dye: 1 } });
  });

  it('stained glass: 4 glass + 1 dye -> 4 blocks; refused without the dye', () => {
    expect(craft(getRecipe('blue_glass'), withMaterials({ glass: 4 }), 1)).toBeNull();
    const next = craft(getRecipe('blue_glass'), withMaterials({ glass: 5, blue_dye: 1 }), 1)!;
    expect(next.player.materials.glass).toBe(1);
    expect(next.player.materials.blue_dye ?? 0).toBe(0);
    expect(next.player.materials.blue_glass).toBe(4);
    expect(next.ledger.at(-1)).toMatchObject({ reason: 'craft', materials: { glass: -4, blue_dye: -1, blue_glass: 4 } });
  });

  it('item recipes are made again and again (Max is not capped at 1 like a style)', () => {
    expect(maxCrafts(getRecipe('green_dye'), { leek: 9 })).toBe(4);
    expect(canCraft(getRecipe('green_dye'), withMaterials({ leek: 2 }))).toBe(true);
  });
});
