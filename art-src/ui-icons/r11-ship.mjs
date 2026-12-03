// R11 SHIP (artist 3 Dec): puts the R11 item icons live in client/src/assets/sprites/icons (old PNGs first to art-src/ui-icons/old/r11/, once).
//  1. NEW: PixelLab sheets art-src/pixellab/icons-r11/s1..s5.png (sliced with tools/pixellab-icon-slice.mjs GAP=1 into out/ and out5/,
//     too-tall ones fitted by r11-trim.mjs into trim/), lifted into the family by r11-lift.mjs.
//  2. LIFT: the older painterly item PNGs (ICONS-1/2) that the 3D game never showed, lifted the same way.
//  3. BLOCKS: r11-blocks.mjs draws the 35 block cubes itself (run it separately).
// node art-src/ui-icons/r11-ship.mjs     (repo root). Then add the ids to client/src/three/core/familyIcons.ts (R11 block).
import fs from 'fs';
import { lift } from './r11-lift.mjs';
import { readPx, writePx } from './outline.mjs';

const IT = 'client/src/assets/sprites/icons', OLD = 'art-src/ui-icons/old/r11', SRC = 'art-src/pixellab/icons-r11';
const from = (dir, ids) => ids.split(/\s+/).filter(Boolean).map((id) => [id, `${SRC}/${dir}/${id}.png`]);
export const NEW = [
  // s1: clothes (the five modern ones redrawn medieval + the ten with no picture) and the 15 claw prizes
  ...from('out', `t_shirt long_sleeve hoodie smock striped_shirt kirtle doublet overalls baggy patched striped_hose pigtails bowl fluffy side_swept
    claw_plush_mouse claw_plush_frog claw_mini_mug claw_toy_blocks claw_pennant claw_sticker_star claw_plush_cat claw_mini_keg claw_toy_knight
    claw_barrel_banner claw_sticker_moon claw_plush_dragon claw_gold_tankard claw_toy_castle claw_plush_owl`),
  // s2 + s3 + s4: furniture with no picture
  ...from('out', `bar keg_rack scarecrow straw_bale farm_barrel waiting_bench barrel_table tankard_rack writing_desk bard_stool stair_runner brass_post
    brass_wall_lantern step_block plank_stool plank_bench plank_table stone_fireplace glass_lamp brick_oven thatch_rug clay_jug stone_planter
    lantern_post glass_cabinet brick_pillar hearth_stool trestle_bench candle_stand banner_stand candelabra hunters_table cushion_bench
    renown_tally_board renown_copper_still renown_gilded_cask coin_bronze coin_silver coin_gold gold_ingot gold_stack vault_chest visitors_book
    wall_torch kings_banner anchor fishing_net mounted_fish skull_lamp slime_jar skull_trophy fish_tank shell_lamp vine_bench honey_table
    glazed_table sugarglass_vase twin_lanterns bonbon_shelf`),
  // s5: the redos of pieces cut by the sheet edge or over 32 px, the tap stand and three bigger ingots
  ...from('out5', `bone_chair mimic_chest gilded_chair gumdrop_lamp lollipop_lamp cask_table coin_bag wine_rack table_for_two swirl_rug jelly_settle
    driftwood_bench tap_stand lord_chair feast_table claw_rainbow_pennant coffin_table gumball_chair feast_long_table feast_long_bench
    renown_swing_sign sweetheart_settle grand_jelly_throne copper_bar iron_bar mithril_bar`),
  // fitted to 32 px by dropping repeated rows (no scaling)
  ...from('trim', 'claw_cabinet bone_throne sunken_throne ember_lamp heartwood_throne rug_runner'),
];
const NEW_IDS = new Set(NEW.map(([id]) => id));
// older PNGs lifted in place (everything in the icons folder that is neither family art yet nor replaced above)
export const LIFT = `amber ancient_skull antler_mount anvil apron banner bar_stool barrel bat_wing bat_wing_fan bed beet belt bench berry bob bone bone_dust
  bookshelf braids breeches brewing_barrel brown_cap buzz carrot chair chest_hinge cloak coal coat_rack cook_cap copper_ore copper_trout crate
  crown_braid crown_shard crystal curly dartboard desk diamond dice_cup display_case driftwood echo_fang ember_robe feather_cap fisher_hat flower_crown
  gilded_lock glass_bottle glass_sturgeon glowcap gold_crown gold_nugget golden_acorn grave_ring greedy_heart hanging_lantern health_potion honey_root
  hood_coif iron_brazier iron_chandelier iron_ore jerkin keg_stack key kilt king_seal kings_heart knight_helm lamp lantern_carp leek long long_table
  menu_board mimic_tongue miner_lamp_cap mithril_ore mohawk moon_membrane moonscale_eel moonweave moss_catfish mudfin mug_shelf music_box night_pearl
  old_boot old_king_barbel pantry pearl pearl_chandelier pebble_perch pepper pet_basket plant pond_loach ponytail potted_flowers prep_table pumpkin
  reed_minnow register resin round_table royal_bone royal_jelly rug rusty_buckle serving_hatch shelf shell shop_rug short shorts sign silver_dace sink
  skirt skull_cap slime_crown slime_gel sofa spice_bundle spiky stall_table sticky_core stove straw_hat stripe_pike sunken_crown sunken_crown_hat
  sunmelon tabard table tavern_keeper_hat throne_piece top_knot trestle_table trousers tunic vest wall_clock wall_mirror wayfarer_cloak weapon_rack
  window_curtains wood wool_cap`.split(/\s+/).filter(Boolean);

const isMain = process.argv[1] && process.argv[1].endsWith('r11-ship.mjs');
if (isMain) {
  fs.mkdirSync(OLD, { recursive: true });
  const backup = (id) => { const f = `${IT}/${id}.png`, o = `${OLD}/${id}.png`; if (fs.existsSync(f) && !fs.existsSync(o)) fs.copyFileSync(f, o); };
  for (const [id, src] of NEW) { backup(id); writePx(`${IT}/${id}.png`, lift(readPx(src))); }
  for (const id of LIFT) {
    if (NEW_IDS.has(id)) throw new Error(`${id} is both NEW and LIFT`);
    backup(id);
    writePx(`${IT}/${id}.png`, lift(readPx(`${OLD}/${id}.png`)));
  }
  console.log(`new ${NEW.length}, lifted ${LIFT.length}`);
}
