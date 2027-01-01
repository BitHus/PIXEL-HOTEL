// 3D ITEM PICTURES (owner: one uniform look; docs/RESEARCH-ART-UNIFORM.md 4.6). The 3D page does NOT load the 2D sprite set: the old painterly item
// PNGs would bring the mixed style back. Only the PNGs listed here, drawn in the approved icon family, are used; every other item keeps its code shape.
// A later art batch adds its ids to BOTH lists below (the PNG is assets/sprites/icons/<id>.png). Nothing is loaded at boot: an <img> shows the URL.
import { BLOCK_TYPES, BUG_TYPES, FISH_TROPHY_TYPES, SHOP_BAITS, HAND_WEAPONS, ITEM_SETS } from '@pixel-hotel/shared';
import { useFamilyIcons } from '../../ui/itemIcon.ts';

/** Item ids whose icons/<id>.png is family art. Today: the gear of art-src/ui-icons/gear.mjs. */
const LISTED: readonly string[] = [
  'starter_sword', 'starter_pickaxe', 'starter_axe', 'starter_rod', 'starter_net',
  // THE CALM MINE (29 Dec): the insects, from the owner's sheet meshy-agent-insecten.png
  ...BUG_TYPES.map((b) => b.id),
  // THE FISHMONGER (29 Dec): his bait (fx/baitCharms3d.ts)
  ...SHOP_BAITS.map((b) => b.id),
  // THE WALL TROPHIES (30 Dec, tools/trophy-icons.py): each fish's own picture on the board of the Mounted fish, gold round it, in its rank's colour
  ...FISH_TROPHY_TYPES.map((t) => t.id),
  'copper_sword', 'iron_sword', 'mithril_sword',
  ...HAND_WEAPONS.map((w) => w.id),
  'leather_armor', 'iron_armor', 'mithril_armor',
  'copper_pickaxe', 'iron_pickaxe', 'steel_pickaxe', 'copper_axe', 'iron_axe', 'steel_axe', 'wide_hoe', 'copper_shovel', 'iron_shovel', 'steel_shovel',
  'copper_reel_rod', 'mithril_rod', 'merrow_rod', 'star_rod', 'merrow_scale', 'drowned_star',
  'potato', 'turnip', 'onion', 'cloth', 'turnip_seed', 'potato_seed', 'carrot_seed', 'pumpkin_seed', 'beet_seed', 'leek_seed', 'onion_seed', 'pepper_seed', 'berry_seed', 'brown_cap_seed', 'sunmelon_seed', 'honey_root_seed', 'glowcap_spore',
  'root_ale', 'roasted_turnip', 'potato_stew', 'carrot_soup',
  // R7b drinks + dishes (art-src/ui-icons/r7-drinks.mjs): the other 9 drinks, the 30 cask tiers (<drink>_aged|vintage|reserve, a wax seal), 15 dishes
  'briar_beer', 'pumpkin_stout', 'ember_stout', 'carrot_cider', 'frost_cider', 'sweetmead', 'nettle_wine', 'glowcap_tonic', 'moonmilk_porter',
  'root_ale_aged', 'root_ale_vintage', 'root_ale_reserve', 'briar_beer_aged', 'briar_beer_vintage', 'briar_beer_reserve', 'pumpkin_stout_aged', 'pumpkin_stout_vintage', 'pumpkin_stout_reserve', 'ember_stout_aged', 'ember_stout_vintage', 'ember_stout_reserve', 'carrot_cider_aged', 'carrot_cider_vintage', 'carrot_cider_reserve', 'frost_cider_aged', 'frost_cider_vintage', 'frost_cider_reserve', 'sweetmead_aged', 'sweetmead_vintage', 'sweetmead_reserve', 'nettle_wine_aged', 'nettle_wine_vintage', 'nettle_wine_reserve', 'glowcap_tonic_aged', 'glowcap_tonic_vintage', 'glowcap_tonic_reserve', 'moonmilk_porter_aged', 'moonmilk_porter_vintage', 'moonmilk_porter_reserve',
  'pumpkin_pie', 'glowcap_broth', 'grilled_perch', 'carp_stew', 'eel_pie', 'pickled_beets', 'beet_stew', 'leek_broth', 'onion_tart', 'pepper_roast', 'berry_pudding', 'cap_skewers', 'hearty_hotpot', 'sunmelon_tart', 'honeyed_roots',
  // R9 (art-src/ui-icons/r9-bucket.mjs): the forged bucket, empty + full of water (hotbar tool slot)
  'bucket', 'bucket_full',
  // FV7 (fx/iconBakeList.ts TOOL_ITEMS, iconCharms3d toolWateringCan): the forged watering can (hotbar tool slot)
  'watering_can',
  // MIDWINTER LIGHTS (art-src/ui-icons/midwinter.mjs)
  'midwinter_lantern_string', 'midwinter_stamp_2026', 'pine_bough', 'pinewarm_cider',
  // L2e S3 the big catch keepsake (fx/keepsakeCharms3d.ts ks_old_scale, KEEPSAKE_CHARMS)
  'old_one_scale',
  // DRINK ICONS R9 (fx/drinkCharms3d.ts bake): the pinewarm cider cask tiers (the other 40 drink ids are listed above)
  'pinewarm_cider_aged', 'pinewarm_cider_vintage', 'pinewarm_cider_reserve',
  // stall ticket + 5 stall pieces (art-src/ui-icons/midwinter-pieces.mjs; the ticket id is also in the R11b list below)
  'midwinter_candle_stand', 'midwinter_pine_sprigs', 'midwinter_snowberry_pot', 'midwinter_banner', 'midwinter_lantern_post',
  // R11 (art-src/ui-icons/r11-blocks.mjs): the 35 blocks as family cubes
  'dirt', 'clay', 'thatch', 'glass', 'planks', 'lantern_block', 'stone', 'brick', 'mossy_stone', 'cinder_block', 'sandstone', 'hay_bale', 'wicker',
  'copper_plate', 'rich_soil', 'marble', 'frost_brick', 'rune_stone', 'amber_block', 'lava_glass', 'quartz', 'obsidian', 'plank_stairs',
  'oak_stairs', 'song_block', 'spring_cushion', 'call_bell', 'red_glass', 'orange_glass', 'yellow_glass', 'green_glass', 'blue_glass',
  'purple_glass', 'white_glass', 'black_glass',
  // R11 (art-src/ui-icons/r11-ship.mjs): new PixelLab icons (clothes, claw prizes, furniture, ingots) + older item PNGs lifted into the family, + the R4 gems/gold
  't_shirt', 'long_sleeve', 'hoodie', 'smock', 'striped_shirt', 'kirtle', 'doublet', 'overalls', 'baggy', 'patched', 'striped_hose', 'pigtails',
  'bowl', 'fluffy', 'side_swept', 'claw_plush_mouse', 'claw_plush_frog', 'claw_mini_mug', 'claw_toy_blocks', 'claw_pennant', 'claw_sticker_star',
  'claw_plush_cat', 'claw_mini_keg', 'claw_toy_knight', 'claw_barrel_banner', 'claw_sticker_moon', 'claw_plush_dragon', 'claw_gold_tankard',
  'claw_toy_castle', 'claw_plush_owl', 'bar', 'keg_rack', 'cellar_cask', 'scarecrow', 'straw_bale', 'farm_barrel', 'waiting_bench', 'barrel_table', 'tankard_rack',
  'writing_desk', 'bard_stool', 'stair_runner', 'brass_post', 'brass_wall_lantern', 'step_block', 'plank_stool', 'plank_bench', 'plank_table',
  'stone_fireplace', 'glass_lamp', 'brick_oven', 'thatch_rug', 'clay_jug', 'stone_planter', 'lantern_post', 'glass_cabinet', 'brick_pillar',
  'hearth_stool', 'trestle_bench', 'candle_stand', 'banner_stand', 'candelabra', 'hunters_table', 'cushion_bench', 'renown_tally_board',
  'renown_copper_still', 'renown_gilded_cask', 'coin_bronze', 'coin_silver', 'coin_gold', 'gold_ingot', 'gold_stack', 'vault_chest', 'visitors_book',
  'wall_torch', 'kings_banner', 'anchor', 'fishing_net', 'mounted_fish', 'skull_lamp', 'slime_jar', 'skull_trophy', 'fish_tank', 'shell_lamp',
  'vine_bench', 'honey_table', 'glazed_table', 'sugarglass_vase', 'twin_lanterns', 'bonbon_shelf', 'bone_chair', 'mimic_chest', 'gilded_chair',
  'gumdrop_lamp', 'lollipop_lamp', 'cask_table', 'coin_bag', 'wine_rack', 'table_for_two', 'swirl_rug', 'jelly_settle', 'driftwood_bench',
  'tap_stand', 'lord_chair', 'feast_table', 'claw_rainbow_pennant', 'coffin_table', 'gumball_chair', 'feast_long_table', 'feast_long_bench',
  'renown_swing_sign', 'sweetheart_settle', 'grand_jelly_throne', 'copper_bar', 'iron_bar', 'silver_bar', 'gold_bar', 'cobalt_bar', 'mithril_bar', 'claw_cabinet', 'bone_throne',
  'sunken_throne', 'ember_lamp', 'heartwood_throne', 'rug_runner', 'amber', 'ancient_skull', 'antler_mount', 'anvil', 'apron', 'banner', 'bar_stool',
  'barrel', 'bat_wing', 'bat_wing_fan', 'bed', 'beet', 'belt', 'bench', 'berry', 'bob', 'bone', 'bone_dust', 'bookshelf', 'braids', 'breeches',
  'brewing_barrel', 'brown_cap', 'buzz', 'carrot', 'chair', 'chest_hinge', 'cloak', 'coal', 'coat_rack', 'cook_cap', 'copper_ore', 'copper_trout',
  'crate', 'crown_braid', 'crown_shard', 'crystal', 'curly', 'dartboard', 'desk', 'diamond', 'dice_cup', 'display_case', 'driftwood', 'echo_fang',
  'ember_robe', 'feather_cap', 'fisher_hat', 'flower_crown', 'gilded_lock', 'glass_bottle', 'glass_sturgeon', 'glowcap', 'gold_crown', 'gold_nugget',
  'golden_acorn', 'grave_ring', 'greedy_heart', 'hanging_lantern', 'health_potion', 'honey_root', 'hood_coif', 'iron_brazier', 'iron_chandelier',
  'iron_ore', 'jerkin', 'keg_stack', 'key', 'kilt', 'king_seal', 'kings_heart', 'knight_helm', 'lamp', 'lantern_carp', 'leek', 'long', 'long_table',
  'menu_board', 'mimic_tongue', 'miner_lamp_cap', 'silver_ore', 'gold_ore', 'cobalt_ore', 'mithril_ore', 'mohawk', 'moon_membrane', 'moonscale_eel', 'moonweave', 'moss_catfish', 'mudfin',
  'mug_shelf', 'music_box', 'night_pearl', 'old_boot', 'old_king_barbel', 'pantry', 'pearl', 'pearl_chandelier', 'pebble_perch', 'pepper',
  'pet_basket', 'plant', 'pond_loach', 'ponytail', 'potted_flowers', 'prep_table', 'pumpkin', 'reed_minnow', 'register', 'resin', 'round_table',
  'royal_bone', 'royal_jelly', 'rug', 'rusty_buckle', 'serving_hatch', 'shelf', 'shell', 'shop_rug', 'short', 'shorts', 'sign', 'silver_dace',
  'sink', 'skirt', 'skull_cap', 'slime_crown', 'slime_gel', 'sofa', 'spice_bundle', 'spiky', 'stall_table', 'sticky_core', 'stove', 'straw_hat',
  'stripe_pike', 'sunken_crown', 'sunken_crown_hat', 'sunmelon', 'tabard', 'table', 'tavern_keeper_hat', 'throne_piece', 'top_knot', 'trestle_table',
  'trousers', 'tunic', 'vest', 'wall_clock', 'wall_mirror', 'wayfarer_cloak', 'weapon_rack', 'window_curtains', 'wood', 'wool_cap', 'gems', 'gold',
  // R11b (art-src/ui-icons/r11b-ship.mjs + r11-seeds.mjs): gem, ticket, the 8 dye vials and the seed family (silhouette = category, pip = rank)
  'gem', 'crypt_shard', 'midwinter_ticket', 'red_dye', 'orange_dye', 'yellow_dye', 'green_dye', 'blue_dye', 'purple_dye', 'white_dye', 'black_dye', 'dirt_seed',
  'clay_seed', 'thatch_seed', 'glass_seed', 'planks_seed', 'lantern_block_seed', 'stone_seed', 'brick_seed', 'mossy_stone_seed', 'cinder_block_seed', 'sandstone_seed', 'hay_bale_seed', 'wicker_seed',
  'copper_plate_seed', 'rich_soil_seed', 'marble_seed', 'frost_brick_seed', 'rune_stone_seed', 'amber_block_seed', 'lava_glass_seed', 'quartz_seed', 'obsidian_seed', 'plank_stairs_seed', 'oak_stairs_seed', 'song_block_seed',
  'spring_cushion_seed', 'call_bell_seed', 'flaxbloom_seed', 'hopvine_seed', 'honeybloom_seed', 'vine_bench_seed', 'mohawk_seed', 'baggy_seed', 'tunic_seed', 'gilded_chair_seed', 'honey_table_seed', 'ember_lamp_seed',
  'amberbud_seed', 'spiritbrew_seed', 'heartwood_throne_seed', 'flower_crown_seed', 'sweetmead_seed', 'nettle_wine_seed', 'briar_beer_seed', 'frost_cider_seed', 'ember_stout_seed', 'moonmilk_porter_seed', 'belt_seed', 'apron_seed',
  'braids_seed', 'tabard_seed', 'cloak_seed', 'kilt_seed', 'wayfarer_cloak_seed', 'moonweave_seed', 'top_knot_seed', 'hearth_stool_seed', 'cask_table_seed', 'trestle_bench_seed', 'rug_runner_seed', 'candle_stand_seed',
  'banner_stand_seed', 'candelabra_seed', 'wine_rack_seed', 'hunters_table_seed', 'cushion_bench_seed', 'coat_rack_seed', 'lord_chair_seed', 'feast_table_seed', 'iron_brazier_seed', 'oak_sapling', 'birch_sapling', 'pine_sapling',
  'willow_sapling', 'rowan_sapling',
  // MORE BLOCKS 10 DEC (e2e/_blk10_bake.mjs: the R13 block bake + the seed pod charms): the 24 new blocks and their seeds
  'roof_tiles', 'cobblestone', 'half_timber', 'birch_planks', 'oak_log', 'hedge_block', 'snow_block', 'slate_roof', 'wood_shingles', 'castle_stone',
  'herringbone', 'lattice', 'moss_block', 'gingerbread', 'woven_rug', 'leaded_window', 'flower_bed', 'toadstool', 'gift_box', 'banner_block',
  'star_lantern', 'firefly_hedge', 'glowshroom', 'aurora_glass',
  'roof_tiles_seed', 'cobblestone_seed', 'half_timber_seed', 'birch_planks_seed', 'oak_log_seed', 'hedge_block_seed', 'snow_block_seed',
  'slate_roof_seed', 'wood_shingles_seed', 'castle_stone_seed', 'herringbone_seed', 'lattice_seed', 'moss_block_seed', 'gingerbread_seed',
  'woven_rug_seed', 'leaded_window_seed', 'flower_bed_seed', 'toadstool_seed', 'gift_box_seed', 'banner_block_seed', 'star_lantern_seed',
  'firefly_hedge_seed', 'glowshroom_seed', 'aurora_glass_seed',
  // LR1 Legendary Road, R13 block renders and their seed pods.
  'sunstone', 'starcore', 'tidestone', 'hearthstar', 'moonwell',
  'sunstone_seed', 'starcore_seed', 'tidestone_seed', 'hearthstar_seed', 'moonwell_seed',
  // JEWEL HEARTS 19 DEC (tester round 3 M5: the bag showed loose code diamonds): the six jewels' baked cube renders (block-icon-bake.mjs)
  'cinderheart', 'tarnwater', 'fernlight', 'honeyknot', 'sunvault', 'stillfrost',
  // RB7 SEVENFOLD (baked by e2e/tools/block-icon-bake.mjs --ids=sevenfold --live, 20 Dec)
  'sevenfold',
  // OWN WORLDS (23 Dec, block-icon-bake.mjs --ids=world_lock --live): the padlock
  'world_lock',
  // VERIFY 20 DEC: the settings and the dowsing lantern as loot charms (iconBakeList LOOT_CHARMS)
  'sunward_setting', 'moonward_setting', 'dowsing_lantern',
  // DB-3 (15 Dec): the D7 toy blocks (keepsake charms: a door, a ball, a campfire) and their seed pods
  'toy_door', 'kick_ball', 'campfire_block', 'toy_door_seed', 'kick_ball_seed', 'campfire_block_seed',
  // D16 block shapes (e2e/tools/block-icon-bake.mjs --ids=..., blockIconBake.ts bakes the shape mesh, 15 Dec; were code placeholders)
  'plank_fence', 'stone_slab', 'window_pane',
  'dock_planks', 'pale_gravel', 'landing_stairs',
  'shell_tile', 'rope_post', 'sea_brick',
  'granite', 'granite_seed',
  'limewash', 'grape_trellis', 'terracotta_edge',
  // MI-10 four outfits (fx/garmentCharms3d.ts, baked from the doll's own pieces, --set=clothes --ids=..., 15 Dec)
  'woodsman_cap', 'check_overshirt', 'rope_sash', 'plumed_beret', 'motley_doublet', 'lute', 'peddler_hat', 'patch_coat', 'coin_purse',
  'peddler_pack', 'leaf_jerkin', 'vine_wrap',
  'sailor_cap', 'last_table_cap', 'last_table_waistcoat',
  // 18 Dec: the Woodsman's hatchet + EI-A3 pieces 20, 22, 24 (--set=clothes --ids=hatchet,pauldrons,fur_mantle,jester_cap)
  'hatchet', 'pauldrons', 'fur_mantle', 'jester_cap',
  // EI-A3 piece 19 (18 Dec): the keg pack, renown rank 2 gift (--set=clothes --ids=keg_pack)
  'keg_pack',
  // ICON AUDIT 4 DEC DISH CHARMS R1 (fx/dishCharms3d.ts): the 27 free-slot dishes (were CODE placeholders)
  'root_pot_turnip', 'root_pot_potato', 'root_pot_carrot', 'root_pot_onion', 'root_pot_beet', 'root_pot_leek', 'root_pot_honey_root',
  'root_roast_turnip', 'root_roast_potato', 'root_roast_carrot', 'root_roast_onion', 'root_roast_beet', 'root_roast_leek', 'root_roast_honey_root',
  'fruit_glaze_pepper', 'fruit_glaze_berry', 'fruit_glaze_pumpkin', 'fruit_glaze_sunmelon',
  'fish_pie_mudfin', 'fish_pie_reed_minnow', 'fish_pie_pebble_perch', 'fish_pie_silver_dace', 'fish_pie_pond_loach', 'fish_pie_lantern_carp',
  'fish_pie_stripe_pike', 'fish_pie_moss_catfish', 'fish_pie_copper_trout',
  // ICON AUDIT KEEPSAKE CHARMS R3 (fx/keepsakeCharms3d.ts): carnival ticket + token and the 3 pets (were CODE discs)
  'carnival_ticket', 'carnival_token', 'pet_ember_mouse', 'pet_lantern_moth', 'pet_pocket_dragon', 'pet_kiwi', 'pet_fox', 'pet_star_ray', 'pet_sky_serpent', 'stone_dragon', 'frog_butler', 'fire_dragon',
  // ICONS R11 (fx/iconBakeList.ts FURNITURE_ICONS): the two counter pieces, now baked from their world models like the other furniture
  'counter', 'counter_ext',
  // WA4 (fx/fishCharms3d.ts bake, --set=fish): the 10 place / weather / night fish
  'dune_goby', 'sandglass_carp', 'bark_chub', 'fernback_trout', 'grotto_blindfish', 'flint_bass', 'icebell_minnow', 'frostfin_char', 'drizzle_darter', 'glowgill',
  // TP3 + TP5 trophies (fx/iconBakeList.ts FURNITURE_ICONS, baked from models/trophies.ts)
  'trophy_fish', 'trophy_flotsam', 'trophy_crops', 'trophy_ores', 'trophy_brews', 'trophy_cellar', 'trophy_dishes', 'trophy_blocks',
  'trophy_land_fish', 'trophy_forester', 'trophy_dyes', 'trophy_enemies', 'trophy_spoils', 'trophy_carpenter', 'trophy_market', 'trophy_claw',
  'trophy_splice_recipes', 'trophy_splice_seeds', 'trophy_hats', 'trophy_wardrobe', 'trophy_landmarks', 'trophy_lanterns',
  'trophy_barrel_bronze', 'trophy_barrel_silver', 'trophy_barrel_gold',
  // TW0 market decor set (fx/iconBakeList.ts FURNITURE_ICONS, baked from models/shopCraft.ts)
  'market_stall', 'market_price_easel', 'market_crate_stack', 'market_scales', 'market_banner_pole', 'market_lantern_sign',
  'market_trade_sign', 'market_barrel_seat', 'food_counter',
  // C5 showcase pieces (fx/iconBakeList.ts FURNITURE_ICONS, baked from models/showcase.ts)
  'curio_shelf', 'best_catch_plaque', 'jewel_plinth', 'bug_jar',
  // RG2 regulars' keepsakes (fx/iconBakeList.ts FURNITURE_ICONS, baked from models/keepsakes.ts)
  'keepsake_flour_barrel', 'keepsake_washing_basket', 'keepsake_lucky_net', 'keepsake_work_lamp', 'keepsake_mine_lantern', 'keepsake_herb_posy',
  // D10 the four places' regulars' keepsakes (fx/iconBakeList.ts FURNITURE_ICONS, baked 15 Dec from models/keepsakes.ts)
  'keepsake_canary_cage', 'keepsake_bottle_boat', 'keepsake_dice_cup', 'keepsake_boot_planter',
  // RF rare finds (fx/iconBakeList.ts FURNITURE_ICONS, baked from models/rareFinds.ts)
  'moonveil_screen', 'nightpearl_orrery', 'ringbearer_hand', 'ancestor_shrine', 'gilded_vault_door', 'greedy_guts',
  'royal_bone_harp', 'kings_heart_jar', 'jewel_window', 'prospector_pan', 'diamond_prism', 'golden_oak',
  // MI-1 Snug Bedchamber (fx/iconBakeList.ts FURNITURE_ICONS, baked from models/bedchamber.ts) + its splice seed (fx/seedPodCharms3d.ts)
  'straw_pallet', 'nightstand', 'night_candle', 'linen_press', 'washstand', 'patchwork_rug', 'blanket_chest',
  'rocking_chair', 'folding_screen', 'warming_pan', 'box_bed', 'starcanopy_bed', 'starcanopy_bed_seed',
  // MI-5 Miner's Lodge (fx/iconBakeList.ts FURNITURE_ICONS, baked from models/minerLodge.ts)
  'minecart_bench', 'pit_prop_shelf', 'pick_rack', 'coal_scuttle', 'ore_cart', 'pot_belly_stove',
  'deep_lamp', 'split_geode', 'canary_cage', 'winch', 'ore_sampler', 'mithril_lantern', 'shard_obelisk',
  // MI-7 Fisher's Rest (fx/iconBakeList.ts FURNITURE_ICONS, baked from models/fishersRest.ts)
  'rod_rack', 'rope_stool', 'buoy_lamp', 'beacon_bottle', 'boot_planter', 'bait_barrel', 'smoke_rack',
  'shell_chime', 'boat_shelf', 'net_hammock', 'ship_in_bottle', 'tide_clock', 'pearl_table',
  // MI-2 Fish Kitchen (fx/dishCharms3d.ts, --set=dish)
  'mudfin_fritters', 'minnow_skewers', 'goby_crisps', 'smoked_dace', 'loach_leek_pot', 'catfish_chowder', 'glowgill_broth',
  'frostfin_on_leeks', 'peppered_pike', 'sturgeon_roast',
  // EI-R2 new clothes (fx/garmentCharms3d.ts, baked from the doll's own pieces, --set=clothes)
  'poncho', 'bell_skirt', 'long_scarf', 'bedroll_pack', 'ruff', 'hand_lantern', 'short_cape', 'pointed_hat', 'orb_staff', 'moth_wings',
  'tankard', 'spectacles', 'clogs', 'pointed_shoes',
  // MI-3 hands, feet and faces (same bake) + the bouquet seed
  'leather_boots', 'rope_sandals', 'riding_boots', 'gilded_slippers', 'eye_patch', 'kerchief_mask', 'monocle', 'half_mask', 'wooden_ladle', 'broom',
  'landing_net', 'bouquet', 'ember_torch', 'bouquet_seed',
  // MI-6 on your back (same bake) + the greenleaf wings seed
  'seed_basket', 'quiver', 'fish_basket', 'ore_hod', 'buckler', 'pilgrim_cape', 'greenleaf_wings', 'dusk_wings', 'greenleaf_wings_seed',
  // MI-8 Field and Cask: crops (--set=crop), seed sacks (--set=seed), drinks + cask tiers (--set=drink), dishes (--set=dish)
  'barley', 'cabbage', 'parsnip', 'butter_squash', 'hedge_plum', 'emberroot',
  'barley_seed', 'cabbage_seed', 'parsnip_seed', 'butter_squash_seed', 'hedge_plum_seed', 'emberroot_seed',
  'barley_bitter', 'harvest_porter', 'plum_wine', 'emberroot_toddy',
  'barley_bitter_aged', 'barley_bitter_vintage', 'barley_bitter_reserve', 'harvest_porter_aged', 'harvest_porter_vintage', 'harvest_porter_reserve',
  'plum_wine_aged', 'plum_wine_vintage', 'plum_wine_reserve', 'emberroot_toddy_aged', 'emberroot_toddy_vintage', 'emberroot_toddy_reserve',
  'barley_broth', 'parsnip_mash', 'stuffed_cabbage', 'squash_bake', 'plum_dumplings', 'emberroot_roast',
  // MI-12b Shore Supper (18 Dec; fx/dishCharms3d.ts, --set=dish --ids=...)
  'sunspot_fry', 'shiner_glaze', 'mistveil_soup', 'tench_pie', 'stormwhisker_stew', 'gar_steak', 'koi_glaze', 'northlight_supper',
  // MI-12 New waters and MI-14 Bard instruments
  'sunspot_bream', 'ember_shiner', 'mistveil_roach', 'clover_tench', 'stormwhisker', 'lodestone_gar', 'mirage_koi', 'northlight_char',
  // 30 Dec the funny twelve (art-src/fish-30dec/icons.py)
  'pincushion_puffer', 'bootfish', 'pearl_angler', 'bumble_angelfish', 'veil_ghostfish', 'dragonfin', 'knightfin', 'squire_swordfish',
  'cask_carp', 'big_tipper', 'rainbow_wrasse', 'nightsky_betta',
  'cork_float', 'rusty_key', 'message_bottle', 'seaglass_heart',
  'stage_boards', 'song_stand', 'footlights', 'hand_drum', 'lute_stand', 'whistle_rack', 'stage_curtain', 'hurdy_gurdy', 'applause_bell',
  'hurdy_gurdy_seed',
  // MI-11 Garden and Barn
  'wheelbarrow', 'rain_barrel', 'crop_crates', 'hay_cart', 'picket_fence', 'bird_bath', 'tool_rack', 'bee_skep', 'sundial', 'garden_well',
  'pumpkin_scarecrow', 'rose_arch',
  // MI-9 Claw second shelf (models/clawShelf2.ts) + MI-13 pressed blooms and wild curios (models/bloomsCurios.ts)
  'claw_plush_slime', 'claw_plush_duck', 'claw_toy_barrow', 'claw_sticker_sun', 'claw_paper_lantern', 'claw_plush_bat', 'claw_plush_skeleton',
  'claw_toy_windmill', 'claw_fair_bunting', 'claw_plush_bone_king', 'claw_toy_tavern', 'claw_barrelby',
  'pressed_turnip', 'pressed_potato', 'pressed_carrot', 'pressed_pumpkin', 'pressed_glowcap', 'pressed_beet', 'pressed_leek', 'pressed_onion',
  'pressed_pepper', 'pressed_berry', 'pressed_brown_cap', 'pressed_sunmelon', 'pressed_honey_root', 'pressed_barley', 'pressed_cabbage', 'pressed_parsnip', 'pressed_butter_squash', 'pressed_hedge_plum', 'pressed_emberroot', 'pressed_wheat',
  // THE KITCHEN CHAIN 24 DEC: pixel icons (art-src/ui-icons/kitchen-24dec)
  'wheat', 'wheat_seed', 'flour', 'sugar', 'dough', 'raw_kroket', 'bread', 'sukerbole', 'kroket', 'grain_mill',
  'curio_bird_nest', 'curio_feather_jar', 'curio_spiral_shell', 'curio_pebble_stack', 'curio_lucky_horseshoe', 'curio_acorn_garland', 'curio_amber_bug',
  'curio_fox_skull',
  // MI-15 Hearth Supper (18 Dec): 8 pieces, 6 dishes, the Hearth Host clothes
  'log_basket', 'spice_rack', 'herb_swag', 'cheese_board', 'pewter_rack', 'copper_kettle', 'mulling_cauldron', 'ember_punch_bowl', 'great_hearth',
  // The item sets (moreItems.ts), every piece of them; bake a new set with npm run model-icons.
  ...ITEM_SETS.flatMap((s) => s.pieces),
  'hearth_porridge', 'root_hash', 'winter_roots_bake', 'spiced_plum_pudding', 'pepper_pot', 'ember_hearth_pie',
  'felt_boots', 'toasting_fork', 'candle_crown', 'ember_shawl',
  // MI-16 faces and footwear (19 Dec, --set=clothes --ids=...): the Master Builder set + pack pieces
  'chewing_straw', 'dust_goggles', 'moon_mask', 'hobnail_boots', 'steel_sabatons', 'starstep_boots', 'mason_apron', 'herald_sash', 'mason_trowel',
  // M-E mine gear (19 Dec, --set=clothes --ids=...): forge-made clothes
  'glowcap_helm', 'padded_mine_coat', 'surefoot_boots',
  // SURPRISE LADDER V6 (22 Dec, --set=clothes --ids=...): the set pieces of Old Mooring, Lodestar and Gravewarden
  'mooring_net', 'oilskin_slicker', 'wader_boots', 'lanternfish_hood', 'pearlscale_mantle',
  'grit_kerchief', 'candle_brim_helm', 'ore_sling_pack', 'geode_pauldrons', 'starseam_lantern',
  'tallow_lantern', 'wardens_cowl', 'ashcloth_wraps', 'hollow_mask', 'vigil_cloak',
  // THE HEARTHKEEPER SET (27 Dec): the gifts of levels 30, 55, 80 and 100
  'hearthkeeper_boots', 'hearthkeeper_shirt', 'hearthkeeper_hat', 'hearthkeeper_mantle',
  // THE RUGGED OUTFITS (29 Dec, SAVE 85): Long Road, Tidewatch, Sellsword, High Feast, Market Day
  'roadworn_jerkin', 'roadworn_trousers', 'roadworn_boots', 'roadworn_cloak', 'tidewatch_net', 'tidewatch_hat', 'tidewatch_coat', 'sellsword_gambeson', 'sellsword_helm', 'sellsword_surcoat',
  'reedbrim_hat', 'pocket_vest', 'eelskin_waders', 'feast_hose', 'feast_boots', 'feast_beret', 'feast_doublet', 'feast_mantle', 'marketday_dress', 'marketday_apron', 'marketday_kerchief',
  // LEARNING RECIPES R4 (24 Dec): five ingredients, eight drinks with their cask tiers, twelve dishes (bake: icon-bake.mjs --ids=...)
  'hop_cone', 'river_mint', 'sea_kelp', 'cave_salt', 'wild_honey', 'hedgerow_ale',
  'riverbank_cordial', 'tidewater_sour', 'lampblack_ale', 'golden_hive_ale', 'bramble_hop', 'gravelight_stout',
  'kings_mead', 'salt_crust_potatoes', 'kelp_barley_broth', 'minted_mash', 'bone_broth', 'salt_baked_dace',
  'miners_pasty', 'honey_cakes', 'smoked_trout', 'puddocks_stew', 'full_garden_pie', 'lantern_feast',
  'long_table_roast', 'hedgerow_ale_aged', 'hedgerow_ale_vintage', 'hedgerow_ale_reserve', 'riverbank_cordial_aged', 'riverbank_cordial_vintage',
  'riverbank_cordial_reserve', 'tidewater_sour_aged', 'tidewater_sour_vintage', 'tidewater_sour_reserve', 'lampblack_ale_aged', 'lampblack_ale_vintage',
  'lampblack_ale_reserve', 'golden_hive_ale_aged', 'golden_hive_ale_vintage', 'golden_hive_ale_reserve', 'bramble_hop_aged', 'bramble_hop_vintage',
  'bramble_hop_reserve', 'gravelight_stout_aged', 'gravelight_stout_vintage', 'gravelight_stout_reserve', 'kings_mead_aged', 'kings_mead_vintage',
  'kings_mead_reserve',
];

/** 24 Dec: EVERY block and its seed, straight from the data (15 wild finds were missing from a hand-kept list and showed a code drawing).
 *  A block without a baked PNG fails familyIcons.test.ts; bake it with e2e/tools/block-icon-bake.mjs --live --ids=<id>. */
export const FAMILY_ITEM_ICONS: readonly string[] = [...new Set<string>([
  ...LISTED,
  ...BLOCK_TYPES.flatMap((b) => (b.seedId ? [b.id, b.seedId] : [b.id])),
])];

// Vite needs a literal pattern: every icon PNG gets a URL (assets only, nothing is fetched at boot); familyIconUrls keeps only the listed ids.
const URLS = import.meta.glob(
  '../../assets/sprites/icons/*.png',
  { eager: true, query: '?url', import: 'default' },
) as Record<string, string>;

/** id -> URL of every listed PNG that exists. */
export function familyIconUrls(): Map<string, string> {
  const out = new Map<string, string>();
  for (const [path, url] of Object.entries(URLS)) {
    const id = path.slice(path.lastIndexOf('/') + 1, -'.png'.length);
    if (FAMILY_ITEM_ICONS.includes(id)) out.set(id, url);
  }
  return out;
}

/** Called once by the 3D boot, before the first panel is built. */
export function installFamilyIcons(): void {
  useFamilyIcons(familyIconUrls());
}
