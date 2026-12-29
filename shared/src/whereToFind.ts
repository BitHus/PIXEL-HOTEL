// WHERE DO I GET THIS (28 Dec; vault 'Onderzoek verzamelen en terugkomen', idea 3): one plain sentence for a thing the Book only shows as a
// silhouette. Every answer is read from the same data as the rule that gives the thing (stall lists, recipes, loot tables, mine rocks, fish
// conditions, renown gifts), so it cannot drift. Null = the data knows no way to get it now: the Book then says so and never guesses.
// The thing itself is never named. A splice pair stays the player's own discovery: at most the one seed the Splice tab hints at. Pure.
import baitData from '../data/fishBaits.json';
import fishFindData from '../data/fishFinds.json';
import midwinter from '../data/midwinter.json';
import { ENEMY_NAMES } from './book.ts';
import { BLOCK_TYPES } from './blockTypes.ts';
import { isClawPrize } from './claw.ts';
import { BIG_CATCH_ENABLED, CARNIVAL_PET_IDS, VISITORS_BOOK_ID } from './config.ts';
import { WOODS_TREES } from './config/woods.ts';
import { orderSet, RECIPES, type Recipe } from './crafting.ts';
import { ENEMY_TABLES, getLootTable, type EnemyTableId } from './dungeon/loot.ts';
import { GEM_CHANCE, MINE_DEEP_BANDS } from './config/mine.ts';
import { MINE_BLOCKS } from './dungeon/mineBlocks.ts';
import { CATCH_TYPES } from './fish.ts';
import { whenLabel } from './fishWhen.ts';
import { FORGE } from './forge.ts';
import { getFurnitureType } from './furniture.ts';
import levelGifts from '../data/levelGifts.json';
import { CROP_TYPES, DRINK_TYPES, FOOD_TYPES, getMaterialType, isMaterialId, TIER_DRINK_TYPES } from './materials.ts';
import { WILD_CURIOS } from './moreItems.ts';
import { PACK_TYPES, type PackType, packOdds } from './packs.ts';
import { isRoofBlock } from './realm/kinds.ts';
import { knowsRecipe, type RecipeKnower } from './recipeKnown.ts';
import { RENOWN_RANKS } from './renown.ts';
import { recipeHint } from './splice.ts';
import { SPECIAL_RECIPES, SPLICE_SEEDS } from './spliceData.ts';
import { poolResultSeeds } from './spliceRule.ts';
import { getStall, stallOfItem, type GoodsKind } from './square.ts';
import { isSaplingId } from './treeData.ts';
import type { MaterialId, SeenMap } from './types.ts';

export interface Finder extends RecipeKnower {
  seen: SeenMap;
  /** False = blocks go on the land only (one-world mode, blocks.ts roomBlocksProblem). Missing = rooms take them. */
  roomBlocks?: boolean;
}

const TAB: Readonly<Record<string, string>> = { crafting: 'Crafting', carpentry: 'Carpentry', dye: 'Dye tub', order: 'Carpentry' };
const nameOf = (id: string): string => (isMaterialId(id) ? getMaterialType(id).name : getFurnitureType(id).name);

/** 'a', 'a and b', 'a, b and c'. */
const list = (words: readonly string[]): string => (words.length < 2 ? (words[0] ?? '') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);
const needs = (inputs: Readonly<Record<string, number | undefined>>): string => list(Object.keys(inputs).map(nameOf));

/** Not every one gives a rare thing: say so, or a player gives up after two. */
function luck(id: string): string {
  const { rank } = getMaterialType(id as MaterialId);
  return rank === 'common' ? '' : rank === 'legendary' ? ' It drops very rarely.' : ' It drops now and then.';
}

function sold(kind: GoodsKind, id: string): string | null {
  const stall = stallOfItem(kind, id);
  return stall ? `Buy it at ${getStall(stall)!.sign}, castle square.` : null;
}

/** 'a Rare Blocks pack from Chip & Chisel.': the pack with the best chance of it, null when no pack holds it. */
function packOf(id: string): string | null {
  const odds = (p: PackType): number => packOdds(p).reduce((sum, row) => sum + (row.items.some((i) => i.kind === 'material' && i.id === id) ? row.percent / row.items.length : 0), 0);
  const pack = PACK_TYPES.filter((p) => odds(p) > 0).sort((a, b) => odds(b) - odds(a))[0];
  const stall = pack && stallOfItem('packs', pack.id);
  return pack && stall ? `a ${pack.name} from ${getStall(stall)!.sign}.` : null;
}

function orPack(id: string): string {
  const pack = packOf(id);
  return pack ? ` Or try ${pack}` : '';
}

let pool: ReadonlySet<string> | null = null;
/** How to splice a seed, or null when no splice makes it. */
function spliced(seed: string, seen: SeenMap): string | null {
  const special = SPECIAL_RECIPES.filter((r) => r.result === seed);
  pool ??= new Set<string>(poolResultSeeds());
  if (special.length === 0 && !pool.has(seed)) return null;
  const known = special.map((r) => recipeHint(r, seen)).find((s) => s !== null);
  return `Splice two seeds on your land${known ? `. One is ${nameOf(known)}` : ''}.`;
}

/** A made thing: its Workshop tab. Null when a part of it cannot be had. */
function made(recipe: Recipe, who: Finder): string | null {
  // An order of a set always says where it is made: its parts are everyday things, or the order itself names them.
  return recipe.station === 'order' || Object.keys(recipe.inputs).every((id) => whereToFind(id, who) !== null) ? `Make it in the Workshop, ${TAB[recipe.station ?? 'crafting']} tab.${recipe.needsSet ? ` The order opens with ${recipe.needsSet} other pieces of ${orderSet(recipe).name.replace(/^The /, 'the ')}.` : ''}` : null;
}

function festival(id: string): string | null {
  const m = midwinter;
  if (id === m.ticket) return `Serve guests during ${m.name}.`;
  if (id === m.bough) return `Chop trees on your land during ${m.name}.`;
  if (m.shop.rows.some((r) => r.id === id)) return `Trade tickets for it at the ${m.name} stall.`;
  if (m.recipes.includes(id)) return `Brew it during ${m.name}.`;
  return m.rewards.furniture.includes(id) || id in m.rewards.materials ? `Finish the three tasks of ${m.name}.` : null;
}

function enemyOf(id: string): string | null {
  const t: EnemyTableId | undefined = ENEMY_TABLES.find((e) => getLootTable(e).drops.some((d) => d.item === id));
  if (!t && !getLootTable('boss').drops.some((d) => d.item === id)) return null;
  const name = ENEMY_NAMES[t ?? 'bone_king'];
  return `Beat ${t && t !== 'bone_king' ? `${name}s` : `the ${name}`} in the crypt.${luck(id)}`;
}

function mined(id: string): string | null {
  // The rough jewel is no rock of its own: every ore rock rolls for it (dungeon/mineStep.ts, GEM_CHANCE).
  if (id === 'gem') return GEM_CHANCE > 0 ? 'Break ore in the mine. Now and then one sits inside the rock.' : null;
  const rock = MINE_BLOCKS.find((b) => b.drop?.item === id);
  const band = MINE_DEEP_BANDS.find((b) => b.block === id);
  const depth = rock?.minDepth ?? band?.from;
  if (depth === undefined) return null;
  return `Dig in the mine${depth > 1 ? `, depth ${depth} or deeper` : ''}.${rock?.hard ? ' It takes a steel pickaxe.' : ''}`;
}

function chopped(id: string): string | null {
  const trees = Object.values(WOODS_TREES);
  if (id === 'wood') return 'Chop trees in the park.';
  const kinds = trees.filter((t) => t.extras[id as MaterialId] !== undefined);
  if (kinds.length === 0) return null;
  return `Chop ${kinds.length === trees.length ? 'trees' : `${list(kinds.map((t) => t.name.toLowerCase()))} trees`} in the park.${luck(id)}`;
}

function fished(id: string): string | null {
  const c = CATCH_TYPES.find((x) => x.id === id);
  if (!c) return null;
  if (!c.only) return 'Fish in the pond at the park.';
  const when = whenLabel(c.when);
  if (!when) return null;
  const hours = c.when?.hours;
  return `On your land, fish ${c.when?.biomes ? 'in ' : ''}${when}${hours ? `, from ${hours[0]}:00 to ${hours[1]}:00` : ''}.`;
}

function furnitureWay(id: string, who: Finder): string | null {
  const stall = sold('furniture', id);
  if (stall) return stall;
  const recipe = RECIPES.find((r) => r.makesKind === 'furniture' && r.makes === id);
  if (recipe) return made(recipe, who);
  const seed = SPLICE_SEEDS.find((s) => s.grows.kind === 'furniture' && s.grows.id === id);
  if (seed) return `It grows from a seed. ${spliced(seed.id, who.seen) ?? ''}`.trim();
  if (isClawPrize(id)) return 'Win it from the tavern claw. Pim sells the claw at The Odd Shelf.';
  const rank = RENOWN_RANKS.find((r) => r.gift === id);
  if (rank) return `A gift when your tavern reaches ${rank.renown} renown.`;
  if (WILD_CURIOS.includes(id)) return 'Dig up the daily wild finds on your land. One of them holds it now and then.';
  if (id === VISITORS_BOOK_ID) return "Serve this week's visitor what they wish for.";
  if (id === 'beacon_bottle') return 'Trade with Nella on South Beach after lighting the tower.';
  const level = (levelGifts.gifts as { level: number; furniture?: string[] }[]).find((g) => g.furniture?.includes(id))?.level;
  return level !== undefined ? `A gift for reaching level ${level}.` : null;
}

function seedWay(id: string, { seen, roomBlocks }: Finder): string | null {
  const stall = sold('seeds', id);
  if (stall) return stall;
  if (isSaplingId(id)) return 'Chop trees on your land. Some leave a sapling.';
  if (id === 'glowcap_spore') return 'Open chests in the crypt.';
  const splice = spliced(id, seen);
  if (splice) return splice + orPack(id);
  const block = BLOCK_TYPES.find((b) => b.seedId === id);
  if (!block) return null;
  if (block.id === 'granite') return 'Break granite rocks on your land.';
  // A roof block comes back whole on the land: only in a room can it leave its seed. Rooms closed to blocks = only a pack is left.
  if (isRoofBlock(block.id) && roomBlocks === false) {
    const pack = packOf(id);
    return pack && `Try ${pack}`;
  }
  return `Place this${isRoofBlock(block.id) ? ' in a room' : ''} and punch it: ${block.name}. It may leave its seed.`;
}

function blockWay(id: string, who: Finder): string | null {
  if (id === 'granite') return 'Break granite rocks on your land.';
  const seed = BLOCK_TYPES.find((b) => b.id === id)?.seedId;
  const splice = seed ? spliced(seed, who.seen) : null;
  return splice && `It grows from a seed. ${splice}${orPack(id)}`;
}

/** Where to get a bag item or a piece of furniture. */
export function whereToFind(id: string, who: Finder): string | null {
  const fest = festival(id);
  if (fest) return fest;
  if (!isMaterialId(id)) return furnitureWay(id, who);
  const group = getMaterialType(id).group;
  if (group === 'seed') return seedWay(id, who);
  if (group === 'crop') {
    const crop = CROP_TYPES.find((c) => c.id === id);
    const seed = crop && seedWay(crop.seed, who);
    return seed ? `Grow it on your land. For the seed: ${seed.replace(/^Buy it at/, 'buy it at').replace(/^(Splice|Open)/, (w) => w.toLowerCase())}` : null;
  }
  if (group === 'food') {
    const dish = FOOD_TYPES.find((f) => f.id === id);
    return dish ? `Cook it ${dish.at === 'oven' ? 'in the bread oven' : 'on your stove'}${knowsRecipe(who, id) ? ` from ${needs(dish.inputs)}` : ''}.` : null;
  }
  if (group === 'drink') {
    const base = TIER_DRINK_TYPES.find((d) => d.id === id)?.baseId;
    if (base) return `Let ${nameOf(base)} ripen in a cask${id.endsWith('_reserve') ? ' in a level 2 cellar, longest of all' : id.endsWith('_vintage') ? ' for a long time' : ''}.`;
    const drink = DRINK_TYPES.find((d) => d.id === id);
    return drink ? `Brew it in a brewing barrel${knowsRecipe(who, id) ? ` from ${needs(drink.inputs)}` : ''}.` : null;
  }
  const stall = sold('blocks', id);
  if (stall) return stall;
  const recipe = RECIPES.find((r) => r.makesKind === 'material' && r.makes === id);
  if (recipe) return made(recipe, who);
  const smelt = FORGE.smelting.find((s) => s.bar === id);
  if (smelt) return `Smelt ${nameOf(smelt.ore)} at the forge.`;
  if (baitData.some((b) => b.id === id)) return 'Buy it from the fishmonger in the park.';
  if (id === 'drowned_star') return 'About one catch in a thousand brings it up, whatever the fish, the rod or the bait.';
  if (fishFindData.some((f) => f.id === id)) return 'It comes up with a fish now and then. The rarer the fish, the better the chance.';
  if (id === 'crypt_shard') return "Clear today's crypt.";
  if (id === 'carnival_ticket') return 'Finish quests, board requests or errands.';
  if (id === 'carnival_token') return 'Score well in a game at the carnival.';
  if (CARNIVAL_PET_IDS.includes(id)) return 'A very rare prize of the Prize Tent at the carnival.';
  if (id === 'old_one_scale') return BIG_CATCH_ENABLED ? 'Land the big catch together at the park.' : null;
  const chest = (['wooden_chest', 'golden_chest'] as const).some((t) => getLootTable(t).drops.some((d) => d.item === id));
  return mined(id) ?? enemyOf(id) ?? chopped(id) ?? fished(id) ?? (chest ? 'Open chests in the crypt.' : null) ?? (group === 'block' ? blockWay(id, who) : null);
}

/** Where to meet an enemy of the Book. */
export function whereToMeet(enemy: string): string {
  if (enemy === 'mimic') return 'In the crypt. It looks like a chest.';
  return enemy === 'bone_king' ? 'On the last floor of the crypt.' : 'In the crypt.';
}

/** The Book's words when the data knows no way (never a guess). */
export const WHERE_UNKNOWN = 'Nobody in town can tell you yet.';
