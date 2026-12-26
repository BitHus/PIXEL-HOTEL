// ICON CHARMS R1: what the dev bake page (fx/iconBake.ts) renders and where e2e/tools/icon-bake.mjs puts it (paths under client/src/assets).
// Pure data (tested). Groups:
//   tool  = ui/icons/<name>.png, 64 px (pixelIcon names: the hotbar punch disc 'pickaxe', the workshop slot icons) + the forged
//           tier items sprites/icons/<id>.png, 32 px (bag, workshop rows, tooltips, Book);
//   ore   = sprites/icons/<id>.png, 32 px: ONE rock / ingot shape, one hue per metal, same size class;
//   tab   = ui/tabs/<icon name>.png, 64 px: the panel TAB rows only (panelShell tabBar), so Menu tiles and HUD discs keep their art;
//   skill = ui/skills/<icon id>.png, 64 px: the 7 branch emblems (skill tabs), the hearth and the 92 node icons, one hue per branch
//           + ONE accent per node (SKILL ICONS R2: every node its own shape, fx/skillCharms3d.ts).
import { BRANCH_RAMPS, C, METALS, type Ramp } from './iconCharms3d.ts';
import { drinkShapeId } from './drinkCharms3d.ts';
import { FISH_CHARMS, fishShapeId } from './fishCharms3d.ts';
import { CLOTHING, FOOD_TYPES, MATERIAL_TYPES, SURPRISE_TIERS, type SurpriseCarrier } from '@pixel-hotel/shared';

export interface BakeItem {
  /** Path under client/src/assets, e.g. 'ui/icons/pickaxe.png'. */
  readonly out: string;
  readonly shape: string;
  readonly ramp: Ramp;
  readonly size: number;
  readonly group: 'tool' | 'ore' | 'tab' | 'skill' | 'drink' | 'material' | 'furniture' | 'site' | 'action' | 'fish' | 'crop' | 'seed' | 'dish' | 'object' | 'seedpod' | 'misc' | 'clothes';
  /** furniture / site: the furniture TYPE id whose world model is baked (shape is then 'model'). */
  readonly model?: string;
  /** crop: the crop id whose HARVESTED model is baked (blocks/cropModels3d.ts cropProduce); seed: the seed id of a seed sack (fx/seedSackCharm3d.ts). */
  readonly crop?: string;
  readonly seed?: string;
  /** ICON AUDIT 4 DEC: a whole model from fx/objectCharms3d.ts objectModel (e.g. 'dish:<food id>'). */
  readonly obj?: string;
}
const NO_RAMP: Ramp = { d: C.walnut, m: C.oak, l: C.sand };

const R = (d: string, m: string, l: string): Ramp => ({ d, m, l });

// ---- tools: the generic pictures are iron, the forged tiers carry their metal ----
const TOOL_UI: readonly [string, string, Ramp][] = [
  ['pickaxe', 'pickaxe', METALS.iron!], ['axe', 'axe', METALS.steel!], ['sword', 'sword', METALS.steel!], ['hammer', 'hammer', METALS.iron!],
  ['rod', 'rod', METALS.copper!], ['shovel', 'shovel', METALS.steel!],
];
// Starter equipment stays distinct from the first copper upgrade.
const STARTER = R(C.walnut, C.tan, C.cream);
const TOOL_ITEMS: readonly [string, string, Ramp][] = [
  ['starter_pickaxe', 'pickaxe_starter', STARTER], ['starter_axe', 'axe_starter', STARTER],
  ['starter_sword', 'sword_starter', STARTER], ['starter_rod', 'rod_starter', STARTER],
  ['copper_pickaxe', 'pickaxe_copper', METALS.copper!], ['iron_pickaxe', 'pickaxe_iron', METALS.iron!], ['steel_pickaxe', 'pickaxe_steel', METALS.steel!],
  ['copper_axe', 'axe_copper', METALS.copper!], ['iron_axe', 'axe_iron', METALS.iron!], ['steel_axe', 'axe_steel', METALS.steel!],
  ['copper_shovel', 'shovel_copper', METALS.copper!], ['iron_shovel', 'shovel_iron', METALS.iron!], ['steel_shovel', 'shovel_steel', METALS.steel!],
  ['copper_sword', 'sword_copper', METALS.copper!], ['iron_sword', 'sword_iron', METALS.iron!], ['mithril_sword', 'sword_mithril', METALS.mithril!],
  ['copper_reel_rod', 'rod_copper', METALS.copper!], ['mithril_rod', 'rod_mithril', METALS.mithril!],
  ['bucket', 'bucket', METALS.iron!], ['bucket_full', 'bucket_full', METALS.iron!],
  ['watering_can', 'watering_can', METALS.copper!], // FV7
];
// MATERIAL ICON FAMILY R10: ores are ONE rock (d = the rock, m / l = the metal, a = ONE accent lump), so copper (orange + a verdigris
// lump), iron (silver on a dusk rock) and mithril (sky on a night rock) differ by more than a hue; coal = a dark heap with one ember.
const ORES: readonly [string, string, Ramp][] = [
  ['copper_ore', 'mt_ore', { d: C.slate, m: C.clay, l: C.sand, a: C.lime }], ['iron_ore', 'mt_ore', { d: C.slate, m: C.silver, l: C.white, a: C.rust }],
  ['mithril_ore', 'mt_ore', { d: C.dusk, m: C.sky, l: C.cyan }],
  ['coal', 'mt_coal', { d: C.dusk, m: C.slate, l: C.white, a: C.orange }], ['gold_nugget', 'mt_nugget', { ...METALS.gold!, a: C.white }],
  ['copper_bar', 'ingot', METALS.copper!], ['iron_bar', 'ingot', METALS.iron!], ['mithril_bar', 'ingot', METALS.mithril!], ['gold_ingot', 'ingot', METALS.gold!],
];
/** MATERIAL ICON FAMILY R10: the loose materials (fx/materialCharms3d.ts): 3 tones of one ramp + ONE accent each. */
export const MATERIAL_CHARMS: Readonly<Record<string, readonly [string, Ramp]>> = {
  wood: ['mt_wood', { d: C.walnut, m: C.oak, l: C.sand, a: C.green }],
  cloth: ['mt_cloth', { d: C.plum, m: C.orchid, l: C.rose, a: C.sand }],
  throne_piece: ['mt_throne_piece', { d: C.plum, m: C.orchid, l: C.rose, a: C.amber }],
  slime_crown: ['mt_slime_crown', { d: C.forest, m: C.green, l: C.lime, a: C.amber }],
  // ICONS R12: the crops / loot still on old spiky pixel icons, as charms in the same family.
  turnip: ['mt_turnip', { d: C.plum, m: C.orchid, l: C.cream, a: C.green }],
  potato: ['mt_potato', { d: C.walnut, m: C.sand, l: C.cream, a: C.lime }],
  slime_gel: ['mt_slime_gel', { d: C.forest, m: C.green, l: C.lime, a: C.white }],
};
/** LOOT CHARMS R1 (icon audit 4 Dec, docs/ICON-AUDIT-4DEC.md; fx/lootCharms3d.ts): the pixel-art monster drops, valuables, dyes and the
 *  dungeon key / gold / health potion move into the baked family (owner: the gem and drink charms are the benchmark). Same rules as
 *  MATERIAL_CHARMS (3 tones of one ramp + ONE accent); 32 px, sprites/icons/<id>.png, baked with --set=material. */
export const LOOT_CHARMS: Readonly<Record<string, readonly [string, Ramp]>> = {
  bone: ['lt_bone', { d: C.tan, m: C.cream, l: C.white, a: C.sand }],
  royal_bone: ['lt_royal_bone', { d: C.tan, m: C.cream, l: C.white, a: C.amber }],
  bone_dust: ['lt_bone_dust', { d: C.tan, m: C.cream, l: C.white, a: C.sand }],
  sticky_core: ['lt_sticky_core', { d: C.forest, m: C.green, l: C.lime, a: C.butter }],
  royal_jelly: ['lt_royal_jelly', { d: C.orange, m: C.amber, l: C.butter, a: C.oak }],
  bat_wing: ['lt_bat_wing', { d: C.plum, m: C.wine, l: C.rose, a: C.cream }],
  echo_fang: ['lt_echo_fang', { d: C.tan, m: C.cream, l: C.white, a: C.sky }],
  moon_membrane: ['lt_moon_membrane', { d: C.plum, m: C.silver, l: C.white, a: C.orchid }],
  night_pearl: ['lt_night_pearl', { d: C.steel, m: C.navy, l: C.sky, a: C.cyan }],
  rusty_buckle: ['lt_rusty_buckle', { d: C.walnut, m: C.rust, l: C.clay, a: C.oak }],
  grave_ring: ['lt_grave_ring', { d: C.steel, m: C.silver, l: C.white, a: C.lime }],
  ancient_skull: ['lt_ancient_skull', { d: C.ink, m: C.cream, l: C.white, a: C.green }],
  chest_hinge: ['lt_chest_hinge', { d: C.slate, m: C.steel, l: C.silver, a: C.rust }],
  mimic_tongue: ['lt_mimic_tongue', { d: C.wine, m: C.red, l: C.rose, a: C.cream }],
  gilded_lock: ['lt_gilded_lock', { d: C.clay, m: C.amber, l: C.butter, a: C.ink }],
  greedy_heart: ['lt_greedy_heart', { d: C.wine, m: C.red, l: C.rose, a: C.amber }],
  kings_heart: ['lt_kings_heart', { d: C.wine, m: C.red, l: C.rose, a: C.butter }],
  king_seal: ['lt_king_seal', { d: C.wine, m: C.red, l: C.rose, a: C.amber }],
  crown_shard: ['lt_crown_shard', { d: C.clay, m: C.amber, l: C.butter, a: C.red }],
  crystal: ['lt_crystal', { d: C.navy, m: C.sky, l: C.cyan, a: C.white }],
  diamond: ['lt_diamond', { d: C.steel, m: C.silver, l: C.white, a: C.cyan }],
  resin: ['lt_resin', { d: C.rust, m: C.orange, l: C.amber, a: C.butter }],
  amber: ['lt_amber', { d: C.clay, m: C.amber, l: C.butter, a: C.ink }],
  golden_acorn: ['lt_golden_acorn', { d: C.clay, m: C.amber, l: C.butter, a: C.walnut }],
  key: ['lt_key', { d: C.clay, m: C.amber, l: C.butter, a: C.red }],
  gold: ['lt_gold', { d: C.clay, m: C.amber, l: C.butter, a: C.white }],
  health_potion: ['lt_potion', { d: C.wine, m: C.red, l: C.rose, a: C.oak }],
  red_dye: ['lt_dye', { d: C.wine, m: C.red, l: C.rose, a: C.oak }],
  orange_dye: ['lt_dye', { d: C.rust, m: C.orange, l: C.amber, a: C.walnut }],
  yellow_dye: ['lt_dye', { d: C.amber, m: C.butter, l: C.white, a: C.oak }],
  green_dye: ['lt_dye', { d: C.forest, m: C.green, l: C.lime, a: C.oak }],
  blue_dye: ['lt_dye', { d: C.navy, m: C.sky, l: C.cyan, a: C.oak }],
  purple_dye: ['lt_dye', { d: C.plum, m: C.orchid, l: C.rose, a: C.oak }],
  white_dye: ['lt_dye', { d: C.steel, m: C.silver, l: C.white, a: C.oak }],
  black_dye: ['lt_dye', { d: C.black, m: C.dusk, l: C.steel, a: C.oak }],
  // VERIFY 20 DEC: the Sevenfold's two settings and the dowsing lantern had plain code icons (bake --set=material --only=setting / dowsing)
  sunward_setting: ['lt_sun_setting', { d: C.clay, m: C.amber, l: C.butter, a: C.red }],
  moonward_setting: ['lt_moon_setting', { d: C.slate, m: C.silver, l: C.white, a: C.sky }],
  dowsing_lantern: ['lt_dowse_lantern', { d: C.walnut, m: C.oak, l: C.sand, a: C.cyan }],
  // LEARNING RECIPES R4 (24 Dec, fx/recipeCharms3d.ts): the five gathered ingredients (bake --set=material --ids=...)
  hop_cone: ['rc_hop', { d: C.forest, m: C.green, l: C.lime, a: C.butter }],
  river_mint: ['rc_mint', { d: C.forest, m: C.lime, l: C.butter, a: C.orchid }],
  sea_kelp: ['rc_kelp', { d: C.forest, m: C.green, l: C.lime, a: C.clay }],
  cave_salt: ['rc_salt', { d: C.slate, m: C.silver, l: C.white, a: C.peach }],
  wild_honey: ['rc_honey', { d: C.clay, m: C.amber, l: C.butter, a: C.walnut }],
};
/** ICON AUDIT KEEPSAKE CHARMS R3 (fx/keepsakeCharms3d.ts): the last pixel / CODE bag things outside clothes: the 3 forged armors,
 *  the carnival ticket + prize token, the 3 pets, the 6 water things and the Midwinter ticket / stamp / pine bough. Same rules as
 *  LOOT_CHARMS (3 tones of one ramp + ONE accent); 32 px, sprites/icons/<id>.png, baked with --set=misc. */
export const KEEPSAKE_CHARMS: Readonly<Record<string, readonly [string, Ramp]>> = {
  leather_armor: ['ks_armor_leather', { d: C.walnut, m: C.oak, l: C.sand, a: C.amber }],
  iron_armor: ['ks_armor_iron', { d: C.slate, m: C.steel, l: C.silver, a: C.amber }],
  mithril_armor: ['ks_armor_mithril', { d: C.navy, m: C.sky, l: C.cyan, a: C.amber }],
  carnival_ticket: ['ks_ticket_carnival', { d: C.rust, m: C.orange, l: C.butter, a: C.red }],
  carnival_token: ['ks_token', { d: C.clay, m: C.amber, l: C.butter, a: C.red }],
  pet_ember_mouse: ['ks_mouse', { d: C.rust, m: C.orange, l: C.amber, a: C.butter }],
  pet_lantern_moth: ['ks_moth', { d: C.clay, m: C.amber, l: C.butter, a: C.white }],
  pet_pocket_dragon: ['ks_dragon', { d: C.forest, m: C.green, l: C.lime, a: C.amber }],
  old_boot: ['ks_boot', { d: C.walnut, m: C.oak, l: C.sand, a: C.green }],
  driftwood: ['ks_driftwood', { d: C.walnut, m: C.tan, l: C.cream, a: C.green }],
  shell: ['ks_shell', { d: C.clay, m: C.peach, l: C.cream, a: C.rose }],
  glass_bottle: ['ks_bottle', { d: C.forest, m: C.green, l: C.lime, a: C.cream }],
  pearl: ['ks_pearl', { d: C.plum, m: C.orchid, l: C.rose, a: C.white }],
  sunken_crown: ['ks_crown', { d: C.clay, m: C.amber, l: C.butter, a: C.green }],
  midwinter_ticket: ['ks_ticket_midwinter', { d: C.wine, m: C.red, l: C.rose, a: C.white }],
  midwinter_stamp_2026: ['ks_stamp', { d: C.wine, m: C.red, l: C.rose, a: C.white }],
  pine_bough: ['ks_bough', { d: C.forest, m: C.green, l: C.lime, a: C.red }],
  old_one_scale: ['ks_old_scale', { d: C.navy, m: C.sky, l: C.cyan, a: C.silver }],
  // DB-3 (15 Dec): the D7 toy blocks' bag pictures show the thing (door, ball, fire), not a patterned cube (bake --set=misc --only=<id>)
  toy_door: ['ks_toy_door', { d: C.walnut, m: C.oak, l: C.sand, a: C.amber }],
  kick_ball: ['ks_kick_ball', { d: C.wine, m: C.red, l: C.rose, a: C.white }],
  campfire_block: ['ks_campfire', { d: C.walnut, m: C.oak, l: C.sand, a: C.orange }],
  // MI-12 Flotsam
  cork_float: ['ks_cork_float', { d: C.oak, m: C.sand, l: C.cream, a: C.red }],
  rusty_key: ['ks_rusty_key', { d: C.walnut, m: C.rust, l: C.clay, a: C.orange }],
  message_bottle: ['ks_message_bottle', { d: C.forest, m: C.green, l: C.lime, a: C.cream }],
  seaglass_heart: ['ks_seaglass_heart', { d: C.sky, m: C.cyan, l: C.white, a: C.lime }],
};
/** ICON AUDIT GARMENT CHARMS R4 (fx/garmentCharms3d.ts): every top, bottoms, hat and outer piece = the doll's own worn piece without
 *  the body. Hair ids are not here (no hair in 3D: they keep their old picture, owner OPEN). */
export const CLOTHES_ICONS: readonly string[] = CLOTHING.filter((c) => c.slot !== 'hair').map((c) => c.id);
/** THE KITCHEN CHAIN: real pixel icons (art-src/ui-icons/kitchen-24dec/build.py), 32 px in sprites/icons and 64 px for the station's screen; the bake must not write over them.
 *  wheat_seed and grain_mill are baked like the other sacks and furniture beside them in the stalls (24 Dec); the mill's 64 px picture stays pixels. */
export const CHAIN_PIXEL_ICONS: readonly string[] = ['wheat', 'flour', 'sugar', 'dough', 'raw_kroket', 'bread', 'sukerbole', 'kroket'];
/** ICON AUDIT 4 DEC DISH CHARMS R1: every food id (food.json + the free-slot dishes): 32 px pixel pictures; the 3D carry models stay in fx/dishCharms3d.ts. */
export const DISH_ICONS: readonly string[] = FOOD_TYPES.map((f) => f.id);
/** FV4 CROP ICONS: the bag / Book picture of a crop = its harvested 3D model (the farm's ripe model as an item, the ground drop) baked
 *  on the furniture rig. turnip and potato keep their R12 MATERIAL_CHARMS. 32 px, sprites/icons/<id>.png. */
/** Crops, ores and bars that are strict pixel pictures since 24 Dec (art-src/ui-icons/raw-24dec/build.py): the 3D bake leaves them alone. */
export const PIXEL_RAW: ReadonlySet<string> = new Set(['turnip', 'potato', 'carrot', 'pumpkin', 'glowcap', 'beet', 'leek', 'onion', 'pepper', 'berry', 'cabbage', 'barley', 'brown_cap', 'sunmelon', 'honey_root', 'parsnip', 'butter_squash', 'hedge_plum', 'emberroot',
  'copper_ore', 'iron_ore', 'silver_ore', 'gold_ore', 'cobalt_ore', 'mithril_ore', 'copper_bar', 'iron_bar', 'silver_bar', 'gold_bar', 'cobalt_bar', 'mithril_bar']);
export const CROP_ICONS: readonly string[] = ['carrot', 'beet', 'onion', 'leek', 'pepper', 'berry', 'pumpkin', 'sunmelon', 'honey_root', 'brown_cap', 'glowcap',
  'barley', 'cabbage', 'parsnip', 'butter_squash', 'hedge_plum', 'emberroot'];
/** SEED SACKS: every crop seed = the same tied cloth sack with one whole crop big in front (drawn pixels, art-src/ui-icons/seeds-25dec/build.py; crops.json seed ids). */
export const SEED_SACKS: readonly string[] = [
  'turnip_seed', 'potato_seed', 'carrot_seed', 'beet_seed', 'onion_seed', 'leek_seed', 'pepper_seed', 'berry_seed', 'pumpkin_seed',
  'sunmelon_seed', 'honey_root_seed', 'brown_cap_seed', 'glowcap_spore',
  'barley_seed', 'cabbage_seed', 'parsnip_seed', 'butter_squash_seed', 'hedge_plum_seed', 'emberroot_seed', 'wheat_seed',
];
/** ICON AUDIT 4 DEC SEED POD CHARMS R1 (fx/seedPodCharms3d.ts): every seed item that is not an FV4 crop seed sack (block, splice, saplings). */
export const SEED_POD_ICONS: readonly string[] = MATERIAL_TYPES.filter((m) => m.group === 'seed' && !SEED_SACKS.includes(m.id)).map((m) => m.id);
/** MATERIAL ICON FAMILY R10 + Book clash list: furniture bag / Book pictures baked from the REAL world model (models.ts furnitureModel),
 *  same rig, so a chair in the bag is the chair in the room (playbook rule 2). Type ids; out = sprites/icons/<id>.png, 32 px. */
// ICONS R11 (4 Dec): every furniture type whose world model reads at 32 px (sheet docs/art-sheets/icons-r11-furniture-*.png). NOT baked
// (FURNITURE_KEEP_OLD): the world model is a stand-in or loses the piece at icon size, so the old picture stays until the model gets its own look.
export const FURNITURE_ICONS: readonly string[] = [
  'chair', 'sofa', 'table', 'lamp', 'rug', 'plant', 'bookshelf', 'barrel', 'crate', 'bench', 'desk', 'bed', 'counter', 'counter_ext',
  'bar', 'stall_table', 'shelf', 'display_case', 'sign', 'banner', 'shop_rug', 'wall_torch', 'slime_jar', 'bat_wing_fan', 'mimic_chest',
  'fish_tank', 'mounted_fish', 'fishing_net', 'driftwood_bench', 'pearl_chandelier', 'bar_stool', 'round_table', 'long_table', 'mug_shelf',
  'menu_board', 'keg_rack', 'brewing_barrel', 'gilded_chair', 'honey_table', 'ember_lamp', 'register', 'prep_table', 'pantry', 'sink',
  'serving_hatch', 'straw_bale', 'farm_barrel', 'jelly_settle', 'glazed_table', 'swirl_rug', 'sugarglass_vase', 'bonbon_shelf',
  'sweetheart_settle', 'plank_stool', 'plank_bench', 'plank_table', 'stone_fireplace', 'brick_oven', 'thatch_rug', 'clay_jug',
  'stone_planter', 'glass_cabinet', 'brick_pillar', 'claw_cabinet', 'claw_plush_mouse', 'claw_plush_frog', 'claw_mini_mug',
  'claw_toy_blocks', 'claw_pennant', 'claw_sticker_star', 'claw_plush_cat', 'claw_mini_keg', 'claw_toy_knight', 'claw_barrel_banner',
  'claw_sticker_moon', 'claw_plush_dragon', 'claw_toy_castle', 'claw_plush_owl', 'claw_rainbow_pennant', 'midwinter_lantern_string',
  'midwinter_candle_stand', 'midwinter_pine_sprigs', 'midwinter_snowberry_pot', 'feast_long_table', 'feast_long_bench', 'vault_chest',
  'trestle_table', 'keg_stack', 'iron_chandelier', 'weapon_rack', 'anvil', 'renown_tally_board', 'renown_copper_still',
  'renown_gilded_cask', 'hearth_stool', 'cask_table', 'trestle_bench', 'rug_runner', 'candle_stand', 'candelabra', 'wine_rack',
  'cushion_bench', 'lord_chair', 'feast_table', 'iron_brazier', 'wall_clock', 'wall_mirror', 'music_box', 'bard_stool', 'step_block',
  'waiting_bench', 'barrel_table', 'hanging_lantern', 'dartboard', 'antler_mount', 'window_curtains', 'potted_flowers', 'visitors_book',
  // ICONS R12 (4 Dec): the 42 R11 keep-old pieces, after their world models got the identifying prop (cat in the basket, pips, quill,
  // antlers, coffin lid, skull faces, rope, snow, flake, ...; docs/ART-FURNITURE-3D.md round 6).
  'anchor', 'bone_chair', 'bone_throne', 'coin_bronze', 'coin_silver', 'coin_gold', 'coin_bag', 'claw_gold_tankard', 'coat_rack',
  'coffin_table', 'gold_stack', 'grand_jelly_throne', 'gumball_chair', 'lantern_post', 'midwinter_lantern_post',
  'skull_trophy', 'skull_lamp', 'sunken_throne', 'tap_stand', 'twin_lanterns', 'table_for_two', 'renown_swing_sign', 'scarecrow',
  'brass_post', 'kings_banner', 'midwinter_banner', 'brass_wall_lantern', 'glass_lamp', 'heartwood_throne', 'stair_runner', 'pet_basket',
  'dice_cup', 'spice_bundle', 'writing_desk', 'hunters_table', 'shell_lamp', 'gumdrop_lamp', 'vine_bench', 'tankard_rack', 'stove',
  'banner_stand', 'lollipop_lamp',
  // TP3 + TP5 trophies (models/trophies.ts): bag / Book picture = the world piece (bake: --set=furniture --only=trophy_)
  'trophy_fish', 'trophy_flotsam', 'trophy_crops', 'trophy_ores', 'trophy_brews', 'trophy_cellar', 'trophy_dishes', 'trophy_blocks',
  'trophy_land_fish', 'trophy_forester', 'trophy_dyes', 'trophy_enemies', 'trophy_spoils', 'trophy_carpenter', 'trophy_market', 'trophy_claw',
  'trophy_splice_recipes', 'trophy_splice_seeds', 'trophy_hats', 'trophy_wardrobe', 'trophy_landmarks', 'trophy_lanterns',
  'trophy_barrel_bronze', 'trophy_barrel_silver', 'trophy_barrel_gold',
  // TW0 market decor set (models/shopCraft.ts; bake: --set=furniture --only=market_)
  'market_stall', 'market_price_easel', 'market_crate_stack', 'market_scales', 'market_banner_pole', 'market_lantern_sign',
  'market_trade_sign', 'market_barrel_seat', 'food_counter',
  // C5 showcase pieces (models/showcase.ts; bake: --set=furniture --only=curio_shelf / best_catch_plaque)
  'curio_shelf', 'best_catch_plaque', 'jewel_plinth',
  // RG2 regulars' keepsakes (models/keepsakes.ts; bake: --set=furniture --only=keepsake_)
  'keepsake_flour_barrel', 'keepsake_washing_basket', 'keepsake_lucky_net', 'keepsake_work_lamp', 'keepsake_mine_lantern', 'keepsake_herb_posy',
  // D10 the four places' regulars' keepsakes (models/keepsakes.ts; baked 15 Dec: --set=furniture --ids=<the 4>)
  'keepsake_canary_cage', 'keepsake_bottle_boat', 'keepsake_dice_cup', 'keepsake_boot_planter',
  // RF rare finds (models/rareFinds.ts; bake: --set=furniture --ids=<the 12>)
  'moonveil_screen', 'nightpearl_orrery', 'ringbearer_hand', 'ancestor_shrine', 'gilded_vault_door', 'greedy_guts',
  'royal_bone_harp', 'kings_heart_jar', 'jewel_window', 'prospector_pan', 'diamond_prism', 'golden_oak',
  // MI-1 Snug Bedchamber (models/bedchamber.ts; bake: --set=furniture --ids=<the 12>)
  'straw_pallet', 'nightstand', 'night_candle', 'linen_press', 'washstand', 'patchwork_rug', 'blanket_chest',
  'rocking_chair', 'folding_screen', 'warming_pan', 'box_bed', 'starcanopy_bed',
  // MI-5 Miner's Lodge (models/minerLodge.ts; bake: --set=furniture --ids=<the 12>)
  'minecart_bench', 'pit_prop_shelf', 'pick_rack', 'coal_scuttle', 'ore_cart', 'pot_belly_stove',
  'deep_lamp', 'split_geode', 'canary_cage', 'winch', 'ore_sampler', 'mithril_lantern',
  // MI-7 Fisher's Rest (models/fishersRest.ts; bake: --set=furniture --ids=<the 12>)
  'rod_rack', 'rope_stool', 'buoy_lamp', 'beacon_bottle', 'boot_planter', 'bait_barrel', 'smoke_rack',
  'shell_chime', 'boat_shelf', 'net_hammock', 'ship_in_bottle', 'tide_clock', 'pearl_table',
  // MI-14 Bard's Corner
  'stage_boards', 'song_stand', 'footlights', 'hand_drum', 'lute_stand', 'whistle_rack', 'stage_curtain', 'hurdy_gurdy', 'applause_bell',
  // MI-11 Garden and Barn (models/gardenBarn.ts; bake: --set=furniture --ids=<the 12>)
  'wheelbarrow', 'rain_barrel', 'crop_crates', 'hay_cart', 'picket_fence', 'bird_bath', 'tool_rack', 'bee_skep', 'sundial', 'garden_well',
  'pumpkin_scarecrow', 'rose_arch',
  // MI-9 Claw second shelf (models/clawShelf2.ts) + MI-13 pressed blooms and wild curios (models/bloomsCurios.ts)
  'claw_plush_slime', 'claw_plush_duck', 'claw_toy_barrow', 'claw_sticker_sun', 'claw_paper_lantern', 'claw_plush_bat', 'claw_plush_skeleton',
  'claw_toy_windmill', 'claw_fair_bunting', 'claw_plush_bone_king', 'claw_toy_tavern', 'claw_barrelby',
  'pressed_turnip', 'pressed_potato', 'pressed_carrot', 'pressed_pumpkin', 'pressed_glowcap', 'pressed_beet', 'pressed_leek', 'pressed_onion',
  'pressed_pepper', 'pressed_berry', 'pressed_brown_cap', 'pressed_sunmelon', 'pressed_honey_root', 'pressed_barley', 'pressed_cabbage', 'pressed_parsnip', 'pressed_butter_squash', 'pressed_hedge_plum', 'pressed_emberroot', 'pressed_wheat',
  'curio_bird_nest', 'curio_feather_jar', 'curio_spiral_shell', 'curio_pebble_stack', 'curio_lucky_horseshoe', 'curio_acorn_garland', 'curio_amber_bug',
  'curio_fox_skull',
  // MI-15 Hearth Supper (models/hearthSupper.ts; bake: --set=furniture --ids=<the 8>)
  'log_basket', 'spice_rack', 'herb_swag', 'cheese_board', 'pewter_rack', 'copper_kettle', 'mulling_cauldron', 'ember_punch_bowl',
  'grain_mill',
];
/** ICONS R11 kept 43 pieces on their old picture; ICONS R12 moved all of them to FURNITURE_ICONS (gold_ingot is an ORES charm, not a
 *  furniture bake). A piece whose world model loses its identity at 32 px goes back here, with the reason in a comment. */
export const FURNITURE_KEEP_OLD: readonly string[] = [];
/** TP5: share of a model's visible height cut off the BOTTOM of its icon (the fit then frames the rest): a trophy's wide plinth
 *  took half the picture, so the topper is the read; the plinth's top and name plate still show. */
export const ICON_CROP_BOTTOM = (id: string): number => (id.startsWith('trophy_') ? 0.3 : id === 'market_banner_pole' ? 0.4 : 0); // TW0: the pole's tub + bare shaft; the streamer and token are the read
/** ICONS R12: own bake turn (rotation y, radians) for a model whose identifying face is not its +z front at the stand turn (-0.12):
 *  0.45 = the +z face nearly square to the camera (yaw 45 deg - 0.33: anchor, coins, scarecrow arms); -0.45 = the +x face (swing sign board). */
export const ICON_TURN: Readonly<Record<string, number>> = {
  anchor: 0.45, scarecrow: 0.45, coin_bronze: 0.45, coin_silver: 0.45, coin_gold: 0.45, renown_swing_sign: -0.45, bone_throne: 0.3,
  skull_lamp: 0.45, skull_trophy: 0.45, market_trade_sign: 0.45, market_price_easel: 0.3, market_stall: 0.3, claw_cabinet: 0.3, box_bed: 0.5, // MI-1: its open front (the bed inside) is the read, not the closed side
  register: 0.4, shelf: 0.42, pantry: 0.42, wine_rack: 0.42, linen_press: 0.42, display_case: 0.4, // 24 Dec: the front is the read at 32 px
};
/** ICON AUDIT R5: a furniture icon built by fx/objectCharms3d.ts instead of the bare world model (the model stays as it is): the
 *  Best-Catch Plaque's model is empty (the room mounts the record fish live), so its picture mounts a fish (fx/showcaseCharm3d.ts). */
export const ICON_OBJ: Readonly<Record<string, string>> = { best_catch_plaque: 'plaque:best_catch_plaque' };
/** The orders-strip seat badges (bar = a stool, table = a table; skin.css .orders-where), baked from the world models. */
// ICONS R11: the table badge = the chunky square plank piece (thick top, 4 legs): at 16-18 px the long 'table' model was a thin sliver.
export const WHERE_BADGES: Readonly<Record<string, string>> = { bar: 'bar_stool', table: 'plank_stool' };
/** FAVICON F6: the site mark = the world barrel's body (models/chunky.ts fatBarrel, dusk hoops, brass spigot; iconBake 'barrel_mark');
 *  sizes for the tab (16 / 32 / 48) and the apple touch icon (180). */
export const FAVICON_MODEL = 'barrel_mark';
export const FAVICON_SIZES = [16, 32, 48, 180] as const;

/** ICONS R11: the two-thumbs ACTION disc picture per meaning (crypt/fightButtons3d.css [data-act]): attack = ui/icons/sword.png, dig =
 *  ui/icons/pickaxe.png (both TOOL_UI), use = an open treasure chest, down = a ladder in a hole; ui/icons/<name>.png, 64 px, natural colours. */
export const ACTION_ICONS: Readonly<Record<string, readonly [string, Ramp]>> = {
  act_use: ['sk_chest', { d: C.walnut, m: C.oak, l: C.sand, a: C.butter }],
  act_down: ['sk_ladderhole', { d: C.ink, m: C.slate, l: C.silver, a: C.sand }],
};

/** Tab row pictures by pixelIcon name: one dominant hue each, so neighbours differ (catalog, Book, workshop, quests, bag, bar menu). */
export const TAB_CHARMS: Readonly<Record<string, readonly [string, Ramp]>> = {
  chair: ['chair', R(C.walnut, C.oak, C.red)],
  food: ['bread', R(C.walnut, C.sand, C.cream)],
  house: ['house', R(C.rust, C.walnut, C.cream)],
  bricks: ['bricks', R(C.rust, C.clay, C.tan)],
  sprout: ['sprout', R(C.walnut, C.green, C.lime)],
  hat: ['hat', R(C.navy, C.sky, C.cream)],
  packs: ['gift', R(C.plum, C.orchid, C.amber)],
  glass: ['magnifier', R(C.walnut, C.amber, C.butter)],
  wood: ['logs', R(C.walnut, C.oak, C.sand)],
  fish: ['fish', R(C.navy, C.sky, C.silver)],
  sword: ['sword', METALS.steel!],
  hammer: ['hammer', METALS.iron!],
  heart: ['heart', R(C.wine, C.red, C.rose)],
  pot: ['cauldron', R(C.slate, C.orchid, C.rose)],
  potion: ['potion', R(C.wine, C.red, C.rose)],
  workshop: ['anvil', R(C.slate, C.steel, C.silver)],
  coin: ['coin', R(C.clay, C.amber, C.butter)],
  quest: ['scroll', R(C.wine, C.oak, C.cream)],
  worlds: ['globe', R(C.walnut, C.sky, C.lime)],
  journal: ['book', R(C.wine, C.red, C.cream)],
};

/** The emblem of each skill branch (the Skills tab row) and the node charms, by node icon id (shared/data/skills.json). */
export const BRANCH_EMBLEM: Readonly<Record<string, string>> = {
  tavern: 'mug', kitchen: 'cauldron', farm: 'sprout', fishing: 'fish', mining: 'pickaxe', dungeon: 'sword', home: 'house',
};
/** SKILL ICONS R2: node icon id -> [its OWN shape (fx/skillCharms3d.ts; no two skill icons share one), its ONE accent colour]. */
export const NODE_CHARM: Readonly<Record<string, readonly [string, string]>> = {
  hearth: ['sk_hearth', C.butter],
  // tavern (amber): speed, tray, pour timing, seats, patience, kegs, pour, welcome, tips, crowd, calm, legend
  quick_feet: ['sk_wingshoe', C.white], steady_hands: ['sk_tray', C.silver], keen_eye: ['sk_stopwatch', C.lime], roomy_tavern: ['sk_settle', C.red],
  patient_guests: ['sk_hourglass', C.orange], wide_kegs: ['sk_keg', C.steel], smooth_pour: ['sk_pitcher', C.sky], warm_welcome: ['sk_door', C.butter],
  regulars_gem: ['sk_tipjar', C.cyan], bustling_hall: ['sk_crowd', C.red], quiet_corner: ['sk_candle', C.orange], tavern_legend: ['sk_crown', C.red],
  // kitchen (red)
  quick_simmer: ['sk_saucepan', C.orange], brew_sense: ['sk_hopcone', C.green], big_batch: ['sk_heapbowl', C.orange], hearty_food: ['sk_ham', C.oak],
  extra_mug: ['sk_mugs2', C.amber], thrifty_cook: ['sk_jar', C.green], taste_sense: ['sk_ladle', C.amber], cellar_racks: ['sk_winerack', C.green],
  patient_cellar: ['sk_cheese', C.butter], twin_barrel: ['sk_twinbarrel', C.steel], hot_stove: ['sk_stove', C.orange], master_kitchen: ['sk_chefhat', C.amber],
  // farm (green)
  green_thumb: ['sk_wateringcan', C.sky], seed_keeper: ['sk_seedpacket', C.orange], strong_fist: ['sk_fist', C.peach], bountiful: ['sk_sheaf', C.butter],
  quick_splice: ['sk_splice', C.amber], long_arms: ['sk_rake', C.steel], lucky_sprout: ['sk_clover', C.butter], seed_lore: ['sk_leafbook', C.amber],
  big_garden: ['sk_picketfence', C.red], orchard_keeper: ['sk_appletree', C.red], wild_splicer: ['sk_flower', C.orchid], harvest_moon: ['sk_moonfield', C.butter],
  // fishing (sky)
  patient: ['sk_bobber', C.red], wide_box: ['sk_tacklebox', C.amber], reel_master: ['sk_reel', C.amber], long_line: ['sk_longline', C.red],
  bait_saver: ['sk_baitcan', C.rose], calm_hands: ['sk_hand', C.peach], sharp_eye: ['sk_eye', C.butter], trophy_hunter: ['sk_trophy', C.amber],
  deep_cast: ['sk_reeds', C.green], calm_waters: ['sk_waves', C.white], big_game: ['sk_whaletail', C.white], double_hook: ['sk_twinhooks', C.red],
  // mining (steel)
  strong_arm: ['sk_pickstrike', C.amber], lantern: ['sk_lantern', C.butter], ore_sense: ['sk_oresense', C.clay], careful_step: ['sk_hobboot', C.oak],
  sure_footing: ['sk_bell', C.amber], double_strike: ['sk_sledge', C.butter], prospector: ['sk_goldpan', C.butter], pack_mule: ['sk_minecart', C.clay],
  gem_eye: ['sk_loupe', C.cyan], blaster: ['sk_bomb', C.orange], gem_cutter: ['sk_gemcut', C.cyan], deep_delver: ['sk_ladderhole', C.oak],
  // dungeon (orchid)
  thick_skin: ['sk_breastplate', C.amber], satchel: ['sk_satchel', C.amber], sharp_edge: ['sk_dagger', C.silver], quick_strike: ['sk_bolt', C.butter],
  light_feet: ['sk_feather', C.white], second_wind: ['sk_flask', C.red], last_stand: ['sk_skull', C.red], parry: ['sk_swords2', C.amber],
  treasure_sense: ['sk_chest', C.butter], brawler: ['sk_mace', C.steel], guardian: ['sk_helm', C.red], bone_breaker: ['sk_brokenbone', C.amber],
  // home (oak)
  house_pride: ['sk_rosette', C.red], pack_lunch: ['sk_basket', C.red], cat_friend: ['sk_cat', C.rose], decorator: ['sk_frame', C.sky],
  deep_pockets: ['sk_backpack', C.green], wanderer_feet: ['sk_bindle', C.sand], quest_hand: ['sk_scroll', C.red], long_nap: ['sk_nightcap', C.sky],
  book_worm: ['sk_glasses', C.sky], homebody: ['sk_armchair', C.red], wanderer: ['sk_compassrose', C.red], renowned_host: ['sk_parcel', C.red],
  // bridges (cream)
  fresh_tap: ['sk_tap', C.amber], kitchen_garden: ['sk_herbpot', C.green], worm_digger: ['sk_trowel', C.rose], steady_grip: ['sk_ropecoil', C.clay],
  delver: ['sk_torch', C.orange], war_stories: ['sk_banner', C.red], hearth_home: ['sk_fireplace', C.orange],
};

/** DRINK ICONS R9: drink id -> [vessel, mark (fx/drinkCharms3d.ts), ramp: d the drink's deeper bottom tone (goblet: its surface; flask: cork
 *  and foot), m THE DRINK (the body), l the glass rim band, a the foam]. Vessel by family: ale / beer / stout / porter = glass mug (porter moved
 *  from the flask, critic round 2), cider = a wooden mug, 24 Dec, wine / mead = goblet, the bottled tonic = flask. ONE mark per drink. */
export const DRINK_CHARMS: Readonly<Record<string, readonly [string, string, Ramp]>> = {
  root_ale: ['glass', 'none', { d: C.orange, m: C.amber, l: C.butter, a: C.white }],
  briar_beer: ['glass', 'berry', { d: C.wine, m: C.rust, l: C.clay, a: C.white }],
  pumpkin_stout: ['glass', 'pumpkin', { d: C.walnut, m: C.walnut, l: C.oak, a: C.cream }],
  ember_stout: ['glass', 'ember', { d: C.wine, m: C.wine, l: C.orange, a: C.cream }],
  moonmilk_porter: ['glass', 'moon', { d: C.plum, m: C.plum, l: C.orchid, a: C.cream }],
  carrot_cider: ['pint', 'carrot', { d: C.rust, m: C.orange, l: C.amber, a: C.white }],
  frost_cider: ['pint', 'frost', { d: C.navy, m: C.sky, l: C.cyan, a: C.white }],
  pinewarm_cider: ['pint', 'pine', { d: C.rust, m: C.clay, l: C.sand, a: C.cream }],
  sweetmead: ['goblet', 'none', { d: C.orange, m: C.amber, l: C.butter }],
  nettle_wine: ['goblet', 'leaf', { d: C.forest, m: C.green, l: C.lime }],
  glowcap_tonic: ['flask', 'none', { d: C.walnut, m: C.cyan, l: C.white }],
  // MI-8 FIELD AND CASK
  barley_bitter: ['glass', 'grain', { d: C.clay, m: C.amber, l: C.butter, a: C.white }],
  harvest_porter: ['glass', 'squash', { d: C.ink, m: C.walnut, l: C.oak, a: C.cream }],
  plum_wine: ['goblet', 'plum', { d: C.plum, m: C.wine, l: C.rose }],
  emberroot_toddy: ['pint', 'ember_root', { d: C.wine, m: C.red, l: C.orange, a: C.butter }],
  // LEARNING RECIPES R4 (24 Dec): two commons, four rare, two ultra rare (the only glowing head and the only drinking horn)
  hedgerow_ale: ['glass', 'hop', { d: C.green, m: C.lime, l: C.butter, a: C.white }],
  riverbank_cordial: ['pint', 'mint', { d: C.lime, m: C.butter, l: C.white, a: C.white }],
  tidewater_sour: ['glass', 'kelp', { d: C.navy, m: C.sky, l: C.cyan, a: C.white }],
  lampblack_ale: ['glass', 'coal', { d: C.night, m: C.dusk, l: C.orange, a: C.sand }],
  golden_hive_ale: ['glass', 'comb', { d: C.amber, m: C.butter, l: C.white, a: C.cream }],
  bramble_hop: ['pint', 'bramble', { d: C.plum, m: C.orchid, l: C.rose, a: C.white }],
  gravelight_stout: ['glass', 'gravecap', { d: C.black, m: C.night, l: C.cyan, a: C.cyan }],
  kings_mead: ['horn', 'royal', { d: C.orange, m: C.amber, l: C.butter }],
};
/** Every drink has the plain icon and the three cask tiers (<id>_aged | _vintage | _reserve). */
export const DRINK_ICON_TIERS = ['fresh', 'aged', 'vintage', 'reserve'] as const;
/** The sheet-first variants of the beer (dev only: three-icons.html?set=beer; written to art-src, never shipped). */
export function beerVariants(): BakeItem[] {
  const ramp = DRINK_CHARMS.root_ale![2];
  return ['dr_glass', 'dr_glass_aged', 'dr_glass_reserve'].map((shape) => ({ out: `variants/beer_${shape}.png`, shape, ramp, size: 32, group: 'drink' as const }));
}

/** ICONS R11 review (dev only: three-icons.html?set=furnall, art-src only): every furniture type baked from its world model, for the old/new sheet. */
export function furnitureReview(ids: readonly string[]): BakeItem[] {
  return ids.map((id) => ({ out: `review/${id}.png`, shape: 'model', model: id, ramp: NO_RAMP, size: 32, group: 'furniture' as const }));
}

const SURPRISE_CARRIERS: readonly SurpriseCarrier[] = ['pouch', 'chest', 'geode'];
/** SURPRISE LADDER V0 (dev only: three-icons.html?set=surpriseopen, art-src only): the twelve carriers open, for the sheet. */
export function surpriseOpenReview(): BakeItem[] {
  return SURPRISE_CARRIERS.flatMap((c) => SURPRISE_TIERS.map((t) => ({ out: `review/surprise_${c}_${t}_open.png`, shape: 'obj', obj: `surprise:${c}:${t}:open`, ramp: NO_RAMP, size: 96, group: 'object' as const })));
}

/** Tools are drawn with a ramp of their own; as a skill charm the WHOLE tool takes the branch ramp (no oak handle). */
export function bakeList(nodeBranch: Readonly<Record<string, string>>): BakeItem[] {
  const out: BakeItem[] = [];
  // HUD ICONS R15: the pickaxe is also the hotbar punch disc, baked at 128 px with the HUD set (fx/hudCharms3d.ts HUD_SIZE)
  for (const [name, shape, ramp] of TOOL_UI) out.push({ out: `ui/icons/${name}.png`, shape, ramp, size: name === 'pickaxe' ? 128 : 64, group: 'tool' });
  for (const [id, shape, ramp] of TOOL_ITEMS) out.push({ out: `sprites/icons/${id}.png`, shape, ramp, size: 32, group: 'tool' });
  for (const [id, shape, ramp] of ORES) if (!PIXEL_RAW.has(id)) out.push({ out: `sprites/icons/${id}.png`, shape, ramp, size: 32, group: 'ore' });
  for (const [name, [shape, ramp]] of Object.entries(TAB_CHARMS)) out.push({ out: `ui/tabs/${name}.png`, shape, ramp, size: 64, group: 'tab' });
  for (const [b, shape] of Object.entries(BRANCH_EMBLEM)) out.push({ out: `ui/skills/branch_${b}.png`, shape, ramp: BRANCH_RAMPS[b]!, size: 64, group: 'skill' });
  for (const [id, [shape, a]] of Object.entries(NODE_CHARM)) {
    const branch = nodeBranch[id] ?? 'bridge';
    out.push({ out: `ui/skills/${id}.png`, shape, ramp: { ...(BRANCH_RAMPS[branch] ?? BRANCH_RAMPS.bridge!), a }, size: 64, group: 'skill' });
  }
  // The drinks are pixel icons since 24 Dec (art-src/ui-icons/drinks-24dec/build.py): DRINK_CHARMS stays the carry model's list, never baked over them.
  for (const [id, [shape, ramp]] of Object.entries(MATERIAL_CHARMS)) if (!PIXEL_RAW.has(id)) out.push({ out: `sprites/icons/${id}.png`, shape, ramp, size: 32, group: 'material' });
  for (const [id, [shape, ramp]] of Object.entries(LOOT_CHARMS)) out.push({ out: `sprites/icons/${id}.png`, shape, ramp, size: 32, group: 'material' });
  for (const [id, [shape, ramp]] of Object.entries(KEEPSAKE_CHARMS)) out.push({ out: `sprites/icons/${id}.png`, shape, ramp, size: 32, group: 'misc' });
  // FISH ICONS R1 (fx/fishCharms3d.ts): the 12 catch fish, one silhouette each, same parts as the 3D catch show
  for (const [id, ramp] of Object.entries(FISH_CHARMS)) out.push({ out: `sprites/icons/${id}.png`, shape: fishShapeId(id), ramp, size: 32, group: 'fish' });
  for (const id of CROP_ICONS) if (!PIXEL_RAW.has(id)) out.push({ out: `sprites/icons/${id}.png`, shape: 'crop', crop: id, ramp: NO_RAMP, size: 32, group: 'crop' });
  // Food seed sacks and saplings are drawn pixel pictures since 25 Dec (art-src/ui-icons/seeds-25dec/build.py): the bake must not write over them.
  // Dishes are pixel pictures since 24 Dec (art-src/ui-icons/dishes-24dec/build.py): the bake must not write over them.
  for (const id of CLOTHES_ICONS) out.push({ out: `sprites/icons/${id}.png`, shape: 'obj', obj: `wear:${id}`, ramp: NO_RAMP, size: 32, group: 'clothes' });
  for (const id of SEED_POD_ICONS) if (!id.endsWith('_sapling')) out.push({ out: `sprites/icons/${id}.png`, shape: 'obj', obj: `seed:${id}`, ramp: NO_RAMP, size: 32, group: 'seedpod' });
  for (const id of FURNITURE_ICONS) out.push({ out: `sprites/icons/${id}.png`, shape: 'model', model: id, ramp: NO_RAMP, size: 32, group: 'furniture', ...(ICON_OBJ[id] ? { obj: ICON_OBJ[id] } : {}) });
  for (const [where, id] of Object.entries(WHERE_BADGES)) out.push({ out: `ui/icons/where_${where}.png`, shape: 'model', model: id, ramp: NO_RAMP, size: 32, group: 'furniture' });
  for (const [name, [shape, ramp]] of Object.entries(ACTION_ICONS)) out.push({ out: `ui/icons/${name}.png`, shape, ramp, size: 64, group: 'action' });
  // SURPRISE LADDER V0: pouch, chest and geode in four tiers, 96 px (pixelIcon 'surprise_<carrier>_<tier>')
  for (const c of SURPRISE_CARRIERS) for (const t of SURPRISE_TIERS) out.push({ out: `ui/icons/surprise_${c}_${t}.png`, shape: 'obj', obj: `surprise:${c}:${t}`, ramp: NO_RAMP, size: 96, group: 'object' });
  for (const s of FAVICON_SIZES) {
    out.push({ out: s === 180 ? 'favicon/apple-touch-icon.png' : `favicon/favicon-${s}.png`, shape: 'model', model: FAVICON_MODEL, ramp: NO_RAMP, size: s, group: 'site' });
  }
  return out;
}
