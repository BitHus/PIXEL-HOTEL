// ICON CHARMS R1: what the dev bake page (fx/iconBake.ts) renders and where e2e/tools/icon-bake.mjs puts it (paths under client/src/assets).
// Pure data (tested). Groups:
//   tool  = ui/icons/<name>.png, 64 px (pixelIcon names: the hotbar punch disc 'pickaxe', the workshop slot icons) + the forged
//           tier items sprites/icons/<id>.png, 32 px (bag, workshop rows, tooltips, Book);
//   ore   = sprites/icons/<id>.png, 32 px: ONE rock / ingot shape, one hue per metal, same size class;
//   tab   = ui/tabs/<icon name>.png, 64 px: the panel TAB rows only (panelShell tabBar), so Menu tiles and HUD discs keep their art;
//   skill = ui/skills/<icon id>.png, 64 px: the 7 branch emblems (skill tabs), the hearth and the 92 node icons, one hue per branch.
import { BRANCH_RAMPS, C, METALS, type Ramp } from './iconCharms3d.ts';

export interface BakeItem {
  /** Path under client/src/assets, e.g. 'ui/icons/pickaxe.png'. */
  readonly out: string;
  readonly shape: string;
  readonly ramp: Ramp;
  readonly size: 32 | 64;
  readonly group: 'tool' | 'ore' | 'tab' | 'skill';
}

const R = (d: string, m: string, l: string): Ramp => ({ d, m, l });

// ---- tools: the generic pictures are iron, the forged tiers carry their metal ----
const TOOL_UI: readonly [string, string, Ramp][] = [
  ['pickaxe', 'pickaxe', METALS.iron!], ['axe', 'axe', METALS.steel!], ['sword', 'sword', METALS.steel!], ['hammer', 'hammer', METALS.iron!],
  ['rod', 'rod', METALS.copper!], ['shovel', 'shovel', METALS.steel!],
];
const TOOL_ITEMS: readonly [string, string, Ramp][] = [
  ['copper_pickaxe', 'pickaxe', METALS.copper!], ['iron_pickaxe', 'pickaxe', METALS.iron!], ['steel_pickaxe', 'pickaxe', METALS.steel!],
  ['copper_axe', 'axe', METALS.copper!], ['iron_axe', 'axe', METALS.iron!], ['steel_axe', 'axe', METALS.steel!],
  ['copper_shovel', 'shovel', METALS.copper!], ['iron_shovel', 'shovel', METALS.iron!], ['steel_shovel', 'shovel', METALS.steel!],
  ['copper_sword', 'sword', METALS.copper!], ['iron_sword', 'sword', METALS.iron!], ['mithril_sword', 'sword', METALS.mithril!],
  ['copper_reel_rod', 'rod', METALS.copper!], ['mithril_rod', 'rod', METALS.mithril!],
  ['bucket', 'bucket', METALS.iron!], ['bucket_full', 'bucket_full', METALS.iron!],
];
const ORES: readonly [string, string, Ramp][] = [
  ['copper_ore', 'ore', METALS.copper!], ['iron_ore', 'ore', R(C.walnut, C.tan, C.peach)], ['mithril_ore', 'ore', METALS.mithril!],
  ['coal', 'coal', R(C.black, C.night, C.slate)], ['gold_nugget', 'nugget', METALS.gold!],
  ['copper_bar', 'ingot', METALS.copper!], ['iron_bar', 'ingot', METALS.iron!], ['mithril_bar', 'ingot', METALS.mithril!], ['gold_ingot', 'ingot', METALS.gold!],
];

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
export const NODE_CHARM: Readonly<Record<string, string>> = {
  hearth: 'flame',
  // tavern
  quick_feet: 'boot', steady_hands: 'mug', keen_eye: 'eye', roomy_tavern: 'house', patient_guests: 'hourglass', wide_kegs: 'barrel',
  smooth_pour: 'tap', warm_welcome: 'heart', regulars_gem: 'gem', bustling_hall: 'crowd', quiet_corner: 'chair', tavern_legend: 'crown',
  // kitchen
  quick_simmer: 'cauldron', brew_sense: 'barrel', big_batch: 'bowl', hearty_food: 'drumstick', extra_mug: 'mug', thrifty_cook: 'coin',
  taste_sense: 'spoon', cellar_racks: 'crate', patient_cellar: 'hourglass', twin_barrel: 'twinbarrel', hot_stove: 'flame', master_kitchen: 'chefhat',
  // farm
  green_thumb: 'leaf', seed_keeper: 'seed', strong_fist: 'fist', bountiful: 'wheat', quick_splice: 'seeds2', long_arms: 'arrow',
  lucky_sprout: 'clover', seed_lore: 'book', big_garden: 'fence', orchard_keeper: 'tree', wild_splicer: 'flower', harvest_moon: 'moon',
  // fishing
  patient: 'hourglass', wide_box: 'crate', reel_master: 'reel', long_line: 'rodcharm', bait_saver: 'worm', calm_hands: 'drop',
  sharp_eye: 'eye', trophy_hunter: 'trophy', deep_cast: 'anchor', calm_waters: 'wave', big_game: 'fish', double_hook: 'hook',
  // mining
  strong_arm: 'pickaxe', lantern: 'lantern', ore_sense: 'ore', careful_step: 'boot', sure_footing: 'helm', double_strike: 'hammer',
  prospector: 'coin', pack_mule: 'bag', gem_eye: 'eye', blaster: 'bomb', gem_cutter: 'gem', deep_delver: 'ladder',
  // dungeon
  thick_skin: 'shield', satchel: 'bag', sharp_edge: 'sword', quick_strike: 'bolt', light_feet: 'boot', second_wind: 'heart',
  last_stand: 'skull', parry: 'swords2', treasure_sense: 'chest', brawler: 'fist', guardian: 'helm', bone_breaker: 'bone',
  // home
  house_pride: 'house', pack_lunch: 'basket', cat_friend: 'cat', decorator: 'brush', deep_pockets: 'bag', wanderer_feet: 'boot',
  quest_hand: 'scroll', long_nap: 'pillow', book_worm: 'book', homebody: 'chair', wanderer: 'globe', renowned_host: 'crown',
  // bridges (cream)
  fresh_tap: 'tap', kitchen_garden: 'sprout', worm_digger: 'worm', steady_grip: 'fist', delver: 'ladder', war_stories: 'scroll', hearth_home: 'flame',
};

/** Tools are drawn with a ramp of their own; as a skill charm the WHOLE tool takes the branch ramp (no oak handle). */
export function bakeList(nodeBranch: Readonly<Record<string, string>>): BakeItem[] {
  const out: BakeItem[] = [];
  for (const [name, shape, ramp] of TOOL_UI) out.push({ out: `ui/icons/${name}.png`, shape, ramp, size: 64, group: 'tool' });
  for (const [id, shape, ramp] of TOOL_ITEMS) out.push({ out: `sprites/icons/${id}.png`, shape, ramp, size: 32, group: 'tool' });
  for (const [id, shape, ramp] of ORES) out.push({ out: `sprites/icons/${id}.png`, shape, ramp, size: 32, group: 'ore' });
  for (const [name, [shape, ramp]] of Object.entries(TAB_CHARMS)) out.push({ out: `ui/tabs/${name}.png`, shape, ramp, size: 64, group: 'tab' });
  for (const [b, shape] of Object.entries(BRANCH_EMBLEM)) out.push({ out: `ui/skills/branch_${b}.png`, shape, ramp: BRANCH_RAMPS[b]!, size: 64, group: 'skill' });
  for (const [id, shape] of Object.entries(NODE_CHARM)) {
    const branch = nodeBranch[id] ?? 'bridge';
    out.push({ out: `ui/skills/${id}.png`, shape, ramp: BRANCH_RAMPS[branch] ?? BRANCH_RAMPS.bridge!, size: 64, group: 'skill' });
  }
  return out;
}
