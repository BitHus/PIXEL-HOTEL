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

/** MI-12b SHORE SUPPER (18 Dec; the plan's 'new fish get dishes in a later round'): one stove dish per MI-12 fish (food.json), each
 *  inside its rank's price, effect and cook-time band; the legendary Northlight char cooks into the dearest ultra rare dish (70). */
export const MI12_DISHES: readonly string[] = [
  'sunspot_fry', 'shiner_glaze', 'mistveil_soup', 'tench_pie', 'stormwhisker_stew', 'gar_steak', 'koi_glaze', 'northlight_supper',
];

/** MI-10 FOUR OUTFITS: the 12 new clothing pieces (clothing.json) of the Woodsman, Wandering Bard, Market Peddler and Greenfinger
 *  sets (clothingSets.json). Commons at the tailor (gems, a sink), rares in the clothes packs' rare row; looks only, no money. */
export const MI10_OUTFIT_PIECES: readonly string[] = [
  'woodsman_cap', 'check_overshirt', 'rope_sash', 'plumed_beret', 'motley_doublet', 'lute',
  'peddler_hat', 'patch_coat', 'coin_purse', 'peddler_pack', 'leaf_jerkin', 'vine_wrap',
  // 18 Dec: the Woodsman's hatchet (a trees-felled deed, like the cap)
  'hatchet',
];

/** EI-A3 pieces 20, 22, 24 (docs/PLAN-EVERYTHING-ITEM.md 5.6; 21 orb staff and 23 spectacles already shipped): Bone King deed, Midwinter stall, claw deed; piece 19 the keg pack (renown rank 2 gift, 18 Dec). */
export const EI_A3_LATE_PIECES: readonly string[] = ['pauldrons', 'fur_mantle', 'jester_cap', 'keg_pack'];

/** MI-12 NEW WATERS: 8 fish (fish.json, all `only`: they bite in the land's water while their hour, weather or water holds, never at the
 *  lakeside, so the base table and its value per cast are untouched) and 4 flotsam things (base table, weight 1 like every thing). */
export const MI12_FISH: readonly string[] = [
  'sunspot_bream', 'ember_shiner', 'mistveil_roach', 'clover_tench', 'stormwhisker', 'lodestone_gar', 'mirage_koi', 'northlight_char',
];
export const MI12_THINGS: readonly string[] = ['cork_float', 'rusty_key', 'message_bottle', 'seaglass_heart'];

/** MI-14 BARD'S CORNER: the 9 stage and music pieces (shared/data/furniture/bardsCorner.json + recipesBardsCorner.json; tunes.json;
 *  the hurdy-gurdy from one special splice). Stage boards at Hook & Kettle, song stand and footlights at the Tinker's Rack (gem sinks). */
export const BARDS_CORNER_PIECES: readonly string[] = [
  'stage_boards', 'song_stand', 'footlights', 'hand_drum', 'lute_stand', 'whistle_rack', 'stage_curtain', 'hurdy_gurdy', 'applause_bell',
];

/** MI-11 GARDEN AND BARN: the 12 garden and yard pieces (shared/data/furniture/gardenBarn.json + recipesGardenBarn.json). Wheelbarrow,
 *  rain barrel, crop crates and hay cart at Plank & Peg (farm_furniture, gem sinks); the other 8 from the workshop. placeIn 'both' (the farm
 *  room takes them too). */
export const GARDEN_BARN_PIECES: readonly string[] = [
  'wheelbarrow', 'rain_barrel', 'crop_crates', 'hay_cart', 'picket_fence', 'bird_bath', 'tool_rack', 'bee_skep', 'sundial', 'garden_well',
  'pumpkin_scarecrow', 'rose_arch',
];

/** MI-9 CLAW PILE, SECOND SHELF: 12 more claw prizes (shared/data/furniture/claw2.json + clawPrizes.json). Won at the tavern claw only (skill
 *  only, free tries + earned tavern tokens; rank first, then the prize: CLAW_PILE_MIX unchanged); Barrelby lies only in the special pile. */
export const CLAW_SHELF2_PIECES: readonly string[] = [
  'claw_plush_slime', 'claw_plush_duck', 'claw_toy_barrow', 'claw_sticker_sun', 'claw_paper_lantern', 'claw_plush_bat', 'claw_plush_skeleton',
  'claw_toy_windmill', 'claw_fair_bunting', 'claw_plush_bone_king', 'claw_toy_tavern', 'claw_barrelby',
];

/** MI-13 PRESSED BLOOMS: one wall frame per crop (`pressed_<crop id>`, shared/data/furniture/bloomsCurios.json), made at the workshop from 1 of
 *  the crop + 1 glass block + 1 wood (recipesBlooms.json). Rank = the crop's rank. */
export const pressedBloomId = (cropId: string): string => `pressed_${cropId}`;

/** MI-13 WILD CURIOS: 8 small decor pieces found only in the daily wild finds on your land (dailyFinds.json decor). */
export const WILD_CURIOS: readonly string[] = [
  'curio_bird_nest', 'curio_feather_jar', 'curio_spiral_shell', 'curio_pebble_stack', 'curio_lucky_horseshoe', 'curio_acorn_garland',
  'curio_amber_bug', 'curio_fox_skull',
];

/** MI-15 HEARTH SUPPER (18 Dec): 8 winter-supper tavern pieces (shared/data/furniture/hearthSupper.json + recipesHearthSupper.json). Log basket
 *  at Plank & Peg, spice rack and herb swag at the Tinker's Rack, cheese board at Hook & Kettle (gem sinks); pewter plate rack, copper kettle,
 *  mulling cauldron and the ultra rare ember punch bowl from the workshop (materials only). Room theme winter_supper (badge Supper Keeper). */
export const HEARTH_SUPPER_PIECES: readonly string[] = [
  'log_basket', 'spice_rack', 'herb_swag', 'cheese_board', 'pewter_rack', 'copper_kettle', 'mulling_cauldron', 'ember_punch_bowl',
];

/** THE OLD BAKEHOUSE (28 Dec, the first item set): 8 pieces for orders of your own baking (shared/data/furniture/bakehouse.json +
 *  recipesBakehouse.json, Workshop: Carpentry). Never for sale. How many you found (Player.seen) opens the extra orders (Recipe.needsSet):
 *  2 = white dye from flour, 4 = the checked bakery wall, the other 7 = the bread oven. One of the ITEM_SETS below. */
export const BAKEHOUSE_PIECES: readonly string[] = [
  'bakehouse_sack', 'bakehouse_peels', 'bakehouse_board', 'bakehouse_loaf', 'bakehouse_chest', 'bakehouse_crock', 'bakehouse_trough', 'bakehouse_oven',
];

/** THE RACK SETS (28 Dec): 24 pieces in three sets of eight (shared/data/furniture/rackSets.json + recipesRackSets.json; client: one file per
 *  set, models/showpieces.ts). Orders at the Workshop, paid with what you bring home: the lodge from woods, lake and crypt, the armoury from
 *  mine and forge, the alchemist from garden, mine and crypt. The last piece of each opens with the other seven. Never for sale, never by chance. */
export const LODGE_PIECES: readonly string[] = ['lodge_mug', 'lodge_trap', 'lodge_quiver', 'lodge_pack', 'lodge_pike', 'lodge_boar', 'lodge_bear', 'lodge_skull'];
export const ARMOURY_PIECES: readonly string[] = ['armoury_shield', 'armoury_sword', 'armoury_mace', 'armoury_axe', 'armoury_crossbow', 'armoury_helm', 'armoury_horn', 'armoury_gargoyle'];
export const ALCHEMY_PIECES: readonly string[] = ['alchemy_mortar', 'alchemy_flask', 'alchemy_book', 'alchemy_candle', 'alchemy_crystal', 'alchemy_raven', 'alchemy_cauldron', 'alchemy_egg'];

/** THE VELVET PARLOUR (28 Dec, owner: "a set with more of that red cushion, or something that looks more expensive"): eight pieces of dark polished
 *  oak, red velvet and gilt beside the plain tavern ones (shared/data/furniture/parlour.json + recipesParlour.json; client models/parlour.ts). Orders at
 *  the Workshop for planks, cloth, red dye and your own bars; the high seat opens with the other seven. Never for sale, never by chance. */
export const PARLOUR_PIECES: readonly string[] = ['parlour_stool', 'parlour_chair', 'parlour_rug', 'parlour_bench', 'parlour_table', 'parlour_settle', 'parlour_candelabrum', 'parlour_high_seat'];

/** THE COLOUR SETS (29 Dec, the owner chose the shapes): six sets of six (shared/data/furniture/colourSets.json + recipesColourSets.json; client: one
 *  file per set, models/showpieces.ts). Three or four everyday things, a rare one, a very rare one, and a showpiece that opens with the other five.
 *  Lamps, crystal and forge can be lit and put out; the crank, the ship's wheel and the ship can be set going. Never for sale, never by chance. */
export const SMITHY_PIECES: readonly string[] = ['smithy_coal', 'smithy_tools', 'smithy_tub', 'smithy_bellows', 'smithy_grindstone', 'smithy_forge'];
export const SEA_PIECES: readonly string[] = ['sea_crabs', 'sea_shell', 'sea_chest', 'sea_lantern', 'sea_wheel', 'sea_ship'];
export const LORD_PIECES: readonly string[] = ['lord_roast', 'lord_fruit', 'lord_wine', 'lord_goblet', 'lord_candles', 'lord_crown'];
export const LAMPS_PIECES: readonly string[] = ['lamps_dish', 'lamps_candles', 'lamps_red', 'lamps_blue', 'lamps_brazier', 'lamps_post'];
export const WIZARD_PIECES: readonly string[] = ['wizard_books', 'wizard_vials', 'wizard_glass', 'wizard_still', 'wizard_orb', 'wizard_staff'];
export const RUIN_PIECES: readonly string[] = ['ruin_column', 'ruin_wall', 'ruin_drums', 'ruin_urn', 'ruin_knight', 'ruin_crystal'];

/** THE AQUARIUMS (30 Dec, owner: "a few sizes and shapes, something for everyone"): four more fish tanks beside the plain fish_tank (shared/data/furniture/
 *  aquariums.json + recipesAquariums.json; client models/aquariums.ts). Your own fish swim in each. No piece waits for another: a player picks the one that fits. */
export const AQUARIUM_PIECES: readonly string[] = ['fish_bowl', 'porthole_tank', 'column_tank', 'long_tank'];

/** A set of furniture made from orders at the Workshop (Recipe.station 'order'). */
export interface ItemSet {
  id: 'bakehouse' | 'lodge' | 'armoury' | 'alchemy' | 'parlour' | 'smithy' | 'sea' | 'lord' | 'lamps' | 'wizard' | 'ruin' | 'aquariums';
  name: string;
  /** One line over its orders. */
  text: string;
  /** Where a piece comes from, for the Book. */
  source: string;
  /** In the order they are shown; the last one is the set's own showpiece. */
  pieces: readonly string[];
}
export const ITEM_SETS: readonly ItemSet[] = [
  { id: 'bakehouse', name: 'The Old Bakehouse', text: 'An old bakery, piece by piece. Every order takes your own flour and baking.', source: 'Kitchen order at the Workshop', pieces: BAKEHOUSE_PIECES },
  { id: 'lodge', name: "The Hunter's Lodge", text: 'Trophies and trail gear, for wood, resin and bones you brought home.', source: 'Order at the Workshop', pieces: LODGE_PIECES },
  { id: 'armoury', name: 'The Old Armoury', text: 'Worn arms for the wall, for bars from your own forge.', source: 'Order at the Workshop', pieces: ARMOURY_PIECES },
  { id: 'alchemy', name: "The Alchemist's Corner", text: 'Strange things for a dark shelf, from garden, mine and crypt.', source: 'Order at the Workshop', pieces: ALCHEMY_PIECES },
  { id: 'parlour', name: 'The Velvet Parlour', text: 'Dark oak, rich velvet and gilt, for cloth, dye and bars from your own forge.', source: 'Order at the Workshop', pieces: PARLOUR_PIECES },
  { id: 'smithy', name: 'The Village Smithy', text: 'Red brick, green oak and a hot fire, for coal, stone and your own bars.', source: 'Order at the Workshop', pieces: SMITHY_PIECES },
  { id: 'sea', name: "The Seafarer's Cabin", text: 'Off an old ship, for driftwood, shells and what the water gives.', source: 'Order at the Workshop', pieces: SEA_PIECES },
  { id: 'lord', name: "The Lord's Table", text: 'A feast laid out for show, for your harvest, silver and gold.', source: 'Order at the Workshop', pieces: LORD_PIECES },
  { id: 'lamps', name: "The Lamplighter's Shed", text: 'Candles and coloured glass for dark corners. Tap one to light it or put it out.', source: 'Order at the Workshop', pieces: LAMPS_PIECES },
  { id: 'wizard', name: "The Wizard's Study", text: 'Books, bottles and things that glow, for crystal, glass and dye.', source: 'Order at the Workshop', pieces: WIZARD_PIECES },
  { id: 'ruin', name: 'The Old Ruins', text: 'Mossy stone from a place nobody remembers, for stone and a little green.', source: 'Order at the Workshop', pieces: RUIN_PIECES },
  { id: 'aquariums', name: "The Fishkeeper's Corner", text: 'Water behind glass, small to large. The best fish you caught swim in it.', source: 'Order at the Workshop', pieces: AQUARIUM_PIECES },
];
const SET_OF = new Map(ITEM_SETS.flatMap((s) => s.pieces.map((id) => [id, s] as const)));
/** The set a piece belongs to. */
export const itemSetOf = (id: string): ItemSet | undefined => SET_OF.get(id);
/** How many DIFFERENT pieces of a set the player ever had (copies never count), `but` left out. */
export const setFound = (set: ItemSet, seen: Readonly<Record<string, unknown>>, but?: string): number =>
  set.pieces.filter((id) => id !== but && seen[id] !== undefined).length;
export const bakehouseFound = (seen: Readonly<Record<string, unknown>>, but?: string): number => setFound(ITEM_SETS[0]!, seen, but);

/** MI-15 HEARTH SUPPER: the Hearth Host set (clothing.json): felt boots and toasting fork at Sela's tailor, candle crown (rare) and ember
 *  shawl (ultra rare) in the clothes packs (rank first, then the piece: pack rank odds unchanged). */
export const HEARTH_HOST_PIECES: readonly string[] = ['felt_boots', 'toasting_fork', 'candle_crown', 'ember_shawl'];

/** MI-15 HEARTH SUPPER: six winter supper dishes (food.json) from crops that exist, each inside its rank's price, effect and cook band. */
export const HEARTH_SUPPER_DISHES: readonly string[] = [
  'hearth_porridge', 'root_hash', 'winter_roots_bake', 'spiced_plum_pudding', 'pepper_pot', 'ember_hearth_pie',
];

/** MI-16 FACES AND FOOTWEAR (19 Dec): 9 clothes for the three thinnest slots (face, shoes, outer) and a hand tool (clothing.json). Commons at
 *  Sela's tailor (gems, a sink), rares and ultra rares in the clothes packs (rank first, then the piece: pack rank odds unchanged). Four of them
 *  make the Master Builder set (clothingSets.json, loop land). Looks only, no money, no new id that save repair keeps (no SAVE bump). */
export const MI16_PIECES: readonly string[] = [
  'chewing_straw', 'dust_goggles', 'moon_mask', 'hobnail_boots', 'steel_sabatons', 'starstep_boots', 'mason_apron', 'herald_sash', 'mason_trowel',
];
