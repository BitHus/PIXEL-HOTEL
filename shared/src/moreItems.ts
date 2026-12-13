// MI MORE OF WHAT WE HAVE (docs/PLAN-MORE-ITEMS-10DEC.md): the ids of each content batch, for tests and the client (models, icons,
// looks). Pure data, no rule: every piece and dish runs through the existing rules (catalog / stalls, workshop recipes, splicing, stove).
// MI-1 SNUG BEDCHAMBER: shared/data/furniture/bedchamber.json + recipesBedchamber.json + one special splice (starcanopy_bed_seed).
// MI-2 FISH KITCHEN: ten rows at the end of shared/data/food.json, each cooks a fish that had no dish of its own.

/** MI-1: the 12 bedchamber pieces (4 beds incl. the old 'bed' are lie seats; 3 of them are new). */
export const BEDCHAMBER_PIECES: readonly string[] = [
  'straw_pallet', 'nightstand', 'night_candle', 'linen_press', 'washstand', 'patchwork_rug', 'blanket_chest',
  'rocking_chair', 'folding_screen', 'warming_pan', 'box_bed', 'starcanopy_bed',
];

/** MI-5 MINER'S LODGE: the 12 workshop pieces (shared/data/furniture/minerLodge.json + recipesMinerLodge.json, theme 'mine'). */
export const MINER_LODGE_PIECES: readonly string[] = [
  'minecart_bench', 'pit_prop_shelf', 'pick_rack', 'coal_scuttle',
  'ore_cart', 'pot_belly_stove', 'deep_lamp', 'split_geode', 'canary_cage', 'winch', 'ore_sampler', 'mithril_lantern',
];

/** MI-7 FISHER'S REST: the 12 workshop pieces that eat flotsam (shared/data/furniture/fishersRest.json + recipesFishersRest.json, theme 'lake'). */
export const FISHERS_REST_PIECES: readonly string[] = [
  'rod_rack', 'rope_stool', 'buoy_lamp', 'boot_planter', 'bait_barrel', 'smoke_rack', 'shell_chime',
  'boat_shelf', 'net_hammock', 'ship_in_bottle', 'tide_clock', 'pearl_table',
];

/** MI-4 FLOORS AND WALLS: 6 floors + 6 walls (styles.json); the catalog ones sell at Chip & Chisel, the rest are style recipes. */
export const MI4_FLOORS: readonly string[] = ['basket_oak', 'checker_tiles', 'rush_matting', 'slate_flags', 'blue_glaze_tiles', 'garden_pavers'];
export const MI4_WALLS: readonly string[] = ['plank_batten', 'fieldstone', 'green_wainscot', 'ivy_brick', 'copper_panels', 'night_sky_plaster'];

/** MI-6 ON YOUR BACK: the 8 back pieces (clothing.json; deeds in hats.ts, the wings' special splice in splice.json). */
export const MI6_BACK_PIECES: readonly string[] = [
  'seed_basket', 'quiver', 'fish_basket', 'ore_hod', 'buckler', 'pilgrim_cape', 'greenleaf_wings', 'dusk_wings',
];

/** MI-2: the 10 fish dishes. */
export const FISH_KITCHEN_DISHES: readonly string[] = [
  'mudfin_fritters', 'minnow_skewers', 'goby_crisps', 'smoked_dace', 'loach_leek_pot',
  'catfish_chowder', 'glowgill_broth', 'frostfin_on_leeks', 'peppered_pike', 'sturgeon_roast',
];

/** MI-8 FIELD AND CASK: 6 crops (crops.json; barley and cabbage sell at the Seed Barrow, the other four come from their own special
 *  splice only), 4 drinks (drinks.json) and 6 dishes (food.json) from them. */
export const MI8_CROPS: readonly string[] = ['barley', 'cabbage', 'parsnip', 'butter_squash', 'hedge_plum', 'emberroot'];
export const MI8_DRINKS: readonly string[] = ['barley_bitter', 'harvest_porter', 'plum_wine', 'emberroot_toddy'];
export const MI8_DISHES: readonly string[] = ['barley_broth', 'parsnip_mash', 'stuffed_cabbage', 'squash_bake', 'plum_dumplings', 'emberroot_roast'];
