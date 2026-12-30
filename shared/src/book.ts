// The collection book (step 9e). Pure: what is in it, where each thing comes from, how far each
// tab is filled and the rewards for that (shared/data/bookRewards.json). What the player has seen
// is Player.seen (seen.ts).

import { stationMaking } from './stations.ts';
import { isBugId } from './bugTypes.ts';
import { isNewKitchenItem } from './recipeKnown.ts';
import { RENOWN_RANKS } from './renown.ts';
import { isClawPrize } from './claw.ts';
import { isGoldPiece } from './goldFurni.ts';
import { isFishTrophy } from './fishTrophyTypes.ts';
import { isTrophy } from './trophyIds.ts';
import { isKeepsake } from './keepsakeIds.ts';
import { isRareFindPiece, rareFindMakesLine } from './rareFinds.ts';
import { ITEM_SETS, itemSetOf, WILD_CURIOS } from './moreItems.ts';
import { RETIRED_TABLE } from './retireRoundTable.ts';
import { RETIRED_BAR_TYPES } from './modularBar.ts';
import rewardData from '../data/bookRewards.json';
import midwinterData from '../data/midwinter.json';
import baitData from '../data/fishBaits.json';
import fishFindData from '../data/fishFinds.json';
import levelGiftData from '../data/levelGifts.json';
import { applyChange } from './ledger.ts';
import { RECIPES } from './crafting.ts';
import { getCatchType, isCatchId, CATCH_TYPES, FUNNY_FISH } from './fish.ts';
import { whenLabel } from './fishWhen.ts';
import { WORLD_LOCK_ID } from './config/worlds.ts';
import { ENEMY_TABLES, LOOT_TABLES, getLootTable, type EnemyTableId } from './dungeon/loot.ts';
import { BLOCK_TYPES } from './blockTypes.ts';
/** RB3: the jewel block ids (blocks.json `jewel`), kept off the Blocks tab. */
const JEWEL_BLOCKS = new Set<string>(BLOCK_TYPES.filter((b) => b.jewel).map((b) => b.id));
import { isFamilyBlock, isFamilySeed } from './blockFamilies.ts';
import { isWildFindId } from './wildFindTypes.ts';
import { FURNITURE_TYPES } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { CROP_TYPES, MATERIAL_TYPES, getDrinkType, isDrinkId } from './materials.ts';
import { isSaplingId } from './treeData.ts';
import { enemyKey } from './seen.ts';
import { SPLICE_RECIPES, SPLICE_SEEDS, isSpliceResult, pairKey } from './splice.ts';
import { poolResultSeeds } from './spliceRule.ts';
import { BOOK_GEM_RANK, CARNIVAL_PET_IDS, EARNED_PET_IDS, VISITORS_BOOK_ID } from './config.ts';
import { gemDrop } from './gems.ts';
import type { Rank, Rng, SeenMap } from './types.ts';

export type BookTab = 'materials' | 'blocks' | 'furniture' | 'food' | 'fish' | 'enemies' | 'splice';
export const BOOK_TABS: readonly BookTab[] = ['materials', 'blocks', 'furniture', 'food', 'fish', 'enemies', 'splice'];
export const BOOK_TAB_NAMES: Record<BookTab, string> = { materials: 'Materials', blocks: 'Blocks', furniture: 'Furniture', food: 'Food and crops', fish: 'Fish', enemies: 'Enemies', splice: 'Splice' };

export const ENEMY_NAMES: Record<EnemyTableId, string> = { slime: 'Urnling', bat: 'Bat', skeleton: 'Skeleton', mimic: 'Mimic', bone_king: 'Bone King' };
/** The Book's rank for an enemy type (how hard it is to meet). */
const ENEMY_RANKS: Record<EnemyTableId, Rank> = { slime: 'common', bat: 'common', skeleton: 'rare', mimic: 'ultra_rare', bone_king: 'legendary' };

export interface BookEntry {
  /** The key in Player.seen: a material id, a furniture type id or 'enemy:<type>'. */
  key: string;
  /** The material id, furniture type id or enemy type (for the icon). */
  id: string;
  kind: 'material' | 'furniture' | 'enemy' | 'recipe' | 'spliceSeed';
  name: string;
  rank: Rank;
  /** Where it comes from: "Drops from: Slime", "Catalog", "Crafted", "Farm", ... */
  source: string;
  /** Enemies: the ids of their drops, lowest rank first. */
  drops?: string[];
  /** Fish: the size range of a catch in cm (the Book shows the biggest caught). */
  cm?: { min: number; max: number };
  /** Splice recipes: the two ingredients (seed ids); `id` is the result. */
  recipe?: { a: string; b: string };
}

/** The enemy types whose table drops this item. */
function droppedBy(id: string): EnemyTableId[] {
  return ENEMY_TABLES.filter((t) => getLootTable(t).drops.some((d) => d.item === id));
}

const ORES = ['copper_ore', 'iron_ore', 'silver_ore', 'gold_ore', 'cobalt_ore', 'mithril_ore', 'gem', 'coal', 'gold_nugget', 'diamond', 'crystal'];
const TREE_DROPS = ['wood', 'resin', 'amber', 'golden_acorn'];
const BARS = ['copper_bar', 'iron_bar', 'silver_bar', 'gold_bar', 'cobalt_bar', 'mithril_bar'];
const START_FURNITURE = ['bar', 'counter', 'stall_table'];
/** Furniture and clothes only a splice seed grows (their source is "Splicing"). */
const FURNITURE_GROWN = new Set(SPLICE_SEEDS.flatMap((s) => (s.grows.kind === 'furniture' ? [s.grows.id] : [])));
const CLOTHING_GROWN = new Set(SPLICE_SEEDS.flatMap((s) => (s.grows.kind === 'clothing' ? [s.grows.id] : [])));

const MIDWINTER_IDS: readonly string[] = [
  ...midwinterData.rewards.furniture,
  ...Object.keys(midwinterData.rewards.materials),
  midwinterData.bough,
  ...midwinterData.recipes,
  midwinterData.ticket,
  ...midwinterData.shop.rows.map((r) => r.id),
];

/**
 * EF16 KEEPSAKES OUTSIDE THE BOOK REWARD: a limited / event-only piece (everything a dated event hands out or makes, a drink with an
 * `event` recipe and its ripened tiers) is still SHOWN in its tab, but never counts for the tab's found / total, so the 25 / 50 / 75 / 100%
 * rewards stay reachable for a player who joins after the event. Event rows (events.json, eventFrame.ts) must list their limited ids here.
 */
// The pieces of an item set (moreItems.ts ITEM_SETS) count for their own set only, so no percent or paid reward of an older save moves.
const KEEPSAKE_IDS: ReadonlySet<string> = new Set([...MIDWINTER_IDS, ...ITEM_SETS.flatMap((s) => s.pieces), ...FUNNY_FISH, 'bug_jar']); // 'bug_jar': the mine's Insects page (SAVE 86)
const RIPENED_TIER = /_(aged|vintage|reserve)$/;

export function isBookKeepsake(id: string): boolean {
  if (KEEPSAKE_IDS.has(id)) return true;
  if (isDrinkId(id) && getDrinkType(id).event !== undefined) return true;
  return RIPENED_TIER.test(id) && isBookKeepsake(id.replace(RIPENED_TIER, ''));
}

/** The ids the Book treats as keepsakes (for tests and the event frame's row checks). */
export const BOOK_KEEPSAKE_IDS: readonly string[] = [...KEEPSAKE_IDS];

/** Where a material or furniture type comes from, as one short line. */
/** WA4: a place / weather / night fish says where and when ("Fishing: sandy water only"); every other catch just "Fishing". */
function fishingSource(id: string): string {
  const c = getCatchType(id);
  const label = c.only ? whenLabel(c.when) : null;
  return label ? `Fishing: ${label} only` : 'Fishing';
}

export function sourceOf(id: string): string {
  if (id === 'sea_kelp') return 'Search the pools at South Beach at low tide.';
  if (id === 'river_mint') return 'Pick mint by the river in the park or by fresh water on your land.';
  if (id === 'hop_cone') return 'Chop birches in the park woods.';
  if (id === 'wild_honey') return 'Chop hollow elms in the park woods.';
  if (id === 'cave_salt') return 'Break pale stones in the mine.';
  const parts: string[] = [];
  const enemies = droppedBy(id);
  if (enemies.length > 0) parts.push(`Drops from: ${enemies.map((e) => ENEMY_NAMES[e]).join(', ')}`);
  if (id === 'throne_piece') parts.push(`Drops from: ${ENEMY_NAMES.bone_king}`);
  if (id === 'glowcap_spore' || LOOT_TABLES.some((t) => (t.id === 'wooden_chest' || t.id === 'golden_chest') && t.drops.some((d) => d.item === id))) parts.push('Crypt chests');
  if (ORES.includes(id)) parts.push('Mine');
  if (TREE_DROPS.includes(id)) parts.push('Woodcutting');
  if (isCatchId(id)) parts.push(fishingSource(id));
  if (baitData.some((b) => b.id === id)) parts.push('Fishmonger in the park');
  if (fishFindData.some((f) => f.id === id)) parts.push('Fishing, now and then');
  if (BARS.includes(id)) parts.push('Forge');
  const material = MATERIAL_TYPES.find((m) => m.id === id);
  if (material?.group === 'seed' && id !== 'glowcap_spore' && !isSpliceResult(id) && CROP_TYPES.some((c) => c.seed === id && c.seedPrice !== null)) parts.push('Catalog');
  if (material?.group === 'seed' && BLOCK_TYPES.some((b) => b.seedId === id)) parts.push('Punching blocks');
  if (isSaplingId(id)) parts.push('Felling trees on your land'); // WG1
  if (isSpliceResult(id) || FURNITURE_GROWN.has(id) || CLOTHING_GROWN.has(id) || (material?.group === 'seed' && (SPLICE_SEEDS.some((s) => s.id === id) || CROP_TYPES.some((c) => c.seed === id && c.spliceOnly)))) parts.push('Splicing');
  if (material?.group === 'crop') parts.push('Farm');
  const made = stationMaking(id); // THE KITCHEN CHAIN
  if (made && !made.dish) parts.push(made.station === 'mill' ? 'Ground on the hand mill' : 'Made on the prep table');
  if (material?.group === 'food') parts.push(made ? 'Baked' : 'Cooked');
  if (material?.group === 'drink') parts.push(/_(aged|vintage|reserve)$/.test(id) ? 'Ripened in a cask' : 'Brewed');
  if (material?.group === 'block') {
    const bt = BLOCK_TYPES.find((b) => b.id === id);
    if (bt?.inCatalog) parts.push('Catalog');
    if (isWildFindId(id)) parts.push('Found growing on your land');
    else if (id === WORLD_LOCK_ID) parts.push('Chip & Chisel');
    else if (!bt?.crafted) parts.push('Punching blocks');
  }
  const furniture = FURNITURE_TYPES.find((f) => f.id === id);
  if (furniture?.inCatalog) parts.push('Catalog');
  if (id === 'beacon_bottle') parts.push('South Beach · Trade with Nella after lighting the tower');
  // RF: a rare-find piece says where its star comes from; the find itself names the piece it makes.
  if (isRareFindPiece(id)) parts.push('Crafted from a rare find');
  else if (itemSetOf(id)) parts.push(itemSetOf(id)!.source);
  else if (RECIPES.some((r) => r.makesKind === 'furniture' && r.makes === id)) parts.push('Crafted');
  if (id === 'rope_stool' || id === 'buoy_lamp') parts.push("South Beach · Nella's weekly trade after the beacon swap");
  const makes = rareFindMakesLine(id);
  if (makes) parts.push(makes);
  if (RECIPES.some((r) => r.station === 'dye' && r.makes === id)) parts.push('Workshop dye tub'); // SH1 + SH4
  if (JEWEL_BLOCKS.has(id)) parts.push('Crafted at the carpentry bench'); // RB2: a jewel is set, never grown
  if (id === 'sunward_setting' || id === 'moonward_setting' || id === 'dowsing_lantern') parts.push('Crafted at the carpentry bench'); // RB7 settings, RB6 lantern
  if (START_FURNITURE.includes(id)) parts.push('Your tavern');
  if (RENOWN_RANKS.some((k) => k.gift === id)) parts.push('Tavern renown');
  if (isClawPrize(id)) parts.push('Tavern claw');
  if (WILD_CURIOS.includes(id)) parts.push('Wild finds on your land'); // MI-13
  if (isGoldPiece(id)) parts.push('Gold exchange');
  if (id === 'carnival_ticket') parts.push('Quests (carnival)'); // L14b
  if (id === 'carnival_token') parts.push('Carnival games');
  if (id === 'crypt_shard') parts.push("Today's crypt"); // RT2: the first clear of a day's crypt
  if (id === 'old_one_scale') parts.push('The big catch'); // L2e S3: landing the Old One together (bigCatch.ts)
  if (CARNIVAL_PET_IDS.includes(id)) parts.push('Carnival prize');
  if (id === VISITORS_BOOK_ID) parts.push('Notable guests');
  // EV3-1 (owner L4): limited event pieces name their event and year ("Midwinter Lights 2026").
  if (MIDWINTER_IDS.includes(id)) parts.unshift(midwinterData.label);
  if (id === RETIRED_TABLE || RETIRED_BAR_TYPES.includes(id)) parts.push('Retired (old saves)');
  if (isTrophy(id) || EARNED_PET_IDS.includes(id)) parts.push('Trophies'); // TP1: a full set's trophy (never a Book entry)
  if (isFishTrophy(id)) parts.push('A catch of nearly full length'); // fishTrophy.ts: shown in the Fish Book, never a Furniture entry
  if (isKeepsake(id)) parts.push("A regular's story"); // RG2: the end of a regular's story (shown on their Regulars page, never a Furniture entry)
  // A piece ONLY a level gives says which level; anything with another source keeps its own line.
  const level = parts.length > 0 ? undefined : (levelGiftData.gifts as { level: number; furniture?: string[] }[]).find((g) => g.furniture?.includes(id))?.level;
  if (level !== undefined) parts.push(`Gift for level ${level}`);
  return parts.length > 0 ? parts.join(', ') : 'Unknown';
}

// PERF 17 DEC (docs/PERF-17DEC.md): the entries come from static data only, but every bag change (newEntries for the Book dot) built
// all of them again with a sourceOf scan each: a held punch on the land spent hundreds of ms there on a phone. Built once per tab.
const entriesByTab = new Map<BookTab, readonly BookEntry[]>();

/** The entries of a tab, in data order (a fresh array; the entries are shared, never change them). */
export function bookEntries(tab: BookTab): BookEntry[] {
  let list = entriesByTab.get(tab);
  if (!list) {
    list = buildBookEntries(tab);
    entriesByTab.set(tab, list);
  }
  return [...list];
}

function buildBookEntries(tab: BookTab): BookEntry[] {
  if (tab === 'splice') {
    // SG6: the special recipes (found by their pair), then one card per seed the general rule can make (found when the seed was ever owned).
    const special = SPLICE_RECIPES.map((r) => {
      const m = MATERIAL_TYPES.find((x) => x.id === r.result)!;
      return { key: pairKey(r.a, r.b), id: r.result, kind: 'recipe' as const, name: m.name, rank: m.rank, source: 'Splicing', recipe: { a: r.a, b: r.b } };
    });
    const results = new Set<string>(SPLICE_RECIPES.map((r) => r.result));
    const pool = poolResultSeeds()
      .filter((id) => !results.has(id))
      .map((id) => {
        const m = MATERIAL_TYPES.find((x) => x.id === id);
        return { key: `splice:${id}`, id, kind: 'spliceSeed' as const, name: m?.name ?? id, rank: m?.rank ?? 'common', source: 'Splicing' };
      });
    return [...special, ...pool];
  }
  if (tab === 'enemies') {
    return ENEMY_TABLES.map((t) => ({ key: enemyKey(t), id: t, kind: 'enemy' as const, name: ENEMY_NAMES[t], rank: ENEMY_RANKS[t], source: t === 'mimic' ? 'Crypt chests' : 'Crypt', drops: getLootTable(t).drops.map((d) => d.item) }));
  }
  // GOLD AS FURNITURE: coin pieces are money, not finds (minted from wallet gold, off until the server owns it): never in the Book. TP1: nor are trophies.
  if (tab === 'furniture') return FURNITURE_TYPES.filter((f) => f.id !== RETIRED_TABLE && !RETIRED_BAR_TYPES.includes(f.id) && !isGoldPiece(f.id) && !isTrophy(f.id) && !isKeepsake(f.id) && !isFishTrophy(f.id)).map((f) => ({ key: f.id, id: f.id, kind: 'furniture' as const, name: f.name, rank: f.rank, source: sourceOf(f.id) }));
  if (tab === 'fish') {
    return CATCH_TYPES.map((c) => ({ key: c.id, id: c.id, kind: 'material' as const, name: c.name, rank: c.rank, source: sourceOf(c.id), ...(c.kind === 'fish' ? { cm: { min: c.minCm ?? 0, max: c.maxCm ?? 0 } } : {}) }));
  }
  // SPLICE TREE S1: the tree's blocks and seeds stay out of the old tabs, so their percentages and paid rewards never move (their own tab: S2).
  // BIG-LAND-4: the wild finds live in the Land tab (bookLand.ts), so the Blocks tab's percent and paid rewards never move either.
  // LEARNING RECIPES: the things of SAVE 74 have the recipe book, so no percent or paid reward of an older save moves.
  // THE CALM MINE: the insects have their own page (bugTypes.ts bugPage), so the Materials tab's percent never moves.
  // RB3: the jewel blocks have their own Jewels page (bookPanel 'jewels', jewels.ts jewelBook), so the Blocks tab's percent never moves.
  return MATERIAL_TYPES.filter((m) => !isFamilyBlock(m.id) && !isFamilySeed(m.id) && !isWildFindId(m.id) && !JEWEL_BLOCKS.has(m.id) && m.id !== WORLD_LOCK_ID && !EARNED_PET_IDS.includes(m.id) && !isNewKitchenItem(m.id) && !isBugId(m.id)).filter((m) => (tab === 'materials' ? m.group === 'material' : tab === 'blocks' ? m.group === 'block' : tab === 'food' && ['seed', 'crop', 'food', 'drink'].includes(m.group))).map((m) => ({ key: m.id, id: m.id, kind: 'material' as const, name: m.name, rank: m.rank, source: sourceOf(m.id) }));
}

/** Is this entry found (the Splice tab: a pool seed when ever owned, a recipe when its pair was spliced)? */
export function bookEntryFound(e: BookEntry, seen: SeenMap, splices: readonly string[] = []): boolean {
  if (e.kind === 'spliceSeed') return seen[e.id] !== undefined;
  if (e.kind === 'recipe') return splices.includes(e.key);
  return seen[e.key] !== undefined;
}

/** FIXLIST tester 3 Dec evening #9: the found entries first (in data order), then the '???' ones (in data order). Stable, pure. */
export function bookFoundFirst<T extends BookEntry>(entries: readonly T[], seen: SeenMap, splices: readonly string[] = []): T[] {
  const found = entries.filter((e) => bookEntryFound(e, seen, splices));
  return [...found, ...entries.filter((e) => !bookEntryFound(e, seen, splices))];
}

export interface BookProgress {
  found: number;
  total: number;
}

/** `splices` = Player.splicesFound: the Splice tab counts those (its entries are recipes, not finds). */
export function bookProgress(seen: SeenMap, tab: BookTab, splices: readonly string[] = []): BookProgress {
  // EF16: keepsakes (limited event pieces) are shown but never counted, found or not.
  const entries = bookEntries(tab).filter((e) => e.kind === 'recipe' || e.kind === 'enemy' || !isBookKeepsake(e.id));
  return { found: entries.filter((e) => (tab === 'splice' ? (e.kind === 'spliceSeed' ? seen[e.id] !== undefined : splices.includes(e.key)) : seen[e.key] !== undefined)).length, total: entries.length };
}

/** All tabs together, and the whole book in percent (rounded down, 100 only when complete). */
export function bookTotal(seen: SeenMap, splices: readonly string[] = []): BookProgress & { percent: number } {
  const all = BOOK_TABS.map((t) => bookProgress(seen, t, splices));
  const found = all.reduce((a, p) => a + p.found, 0);
  const total = all.reduce((a, p) => a + p.total, 0);
  return { found, total, percent: total > 0 ? Math.floor((found * 100) / total) : 0 };
}

/** The entries first seen after the Book was last opened (the "New!" marks and the button's dot). */
export function newEntries(seen: SeenMap, openedAt: number): string[] {
  return BOOK_TABS.filter((t) => t !== 'splice').flatMap((t) => bookEntries(t)).filter((e) => (seen[e.key]?.firstSeenAt ?? -Infinity) > openedAt).map((e) => e.key);
}

/** A reward for filling a tab: gold now, and a hat later (step 9g fills the hats in; null until then). */
export interface BookReward {
  percent: number;
  gems: number;
  hat: string | null;
}

export const BOOK_REWARDS = rewardData as Record<BookTab, BookReward[]>;

export function rewardKey(tab: BookTab, percent: number): string {
  return `${tab}:${percent}`;
}

export type RewardState = 'locked' | 'ready' | 'taken';

/** Every reward of a tab with its state: locked (not far enough), ready to claim, or taken. */
export function bookRewards(player: { seen: SeenMap; bookRewards: readonly string[]; splicesFound?: readonly string[] }, tab: BookTab): (BookReward & { state: RewardState })[] {
  const p = bookProgress(player.seen, tab, player.splicesFound ?? []);
  return BOOK_REWARDS[tab].map((r) => ({
    ...r,
    state: player.bookRewards.includes(rewardKey(tab, r.percent)) ? 'taken' : p.total > 0 && p.found * 100 >= r.percent * p.total ? 'ready' : 'locked',
  }));
}

/** Takes a reward that is ready: the gold through the ledger (reason 'book_reward'). Null if it is not ready. */
export function claimBookReward(state: GameState, tab: BookTab, percent: number, at: number, rng: Rng): GameState | null {
  const reward = bookRewards(state.player, tab).find((r) => r.percent === percent);
  if (!reward || reward.state !== 'ready') return null;
  // Gems (step BG4): the tier's rank (25 common ... 100 legendary) sets the amount.
  const gems = gemDrop('book', BOOK_GEM_RANK[percent as keyof typeof BOOK_GEM_RANK] ?? 'common', rng);
  const next = applyChange(state, { reason: 'book_reward', gems: reward.gems + gems, ...(reward.hat ? { addClothing: [reward.hat] } : {}), note: `book ${rewardKey(tab, percent)}` }, at);
  if (!next) return null;
  return { ...next, player: { ...next.player, bookRewards: [...next.player.bookRewards, rewardKey(tab, percent)] } };
}

/** The Book was opened: nothing is "New!" any more. */
export function openBook(state: GameState, at: number): GameState {
  return { ...state, player: { ...state.player, bookOpenedAt: at } };
}
