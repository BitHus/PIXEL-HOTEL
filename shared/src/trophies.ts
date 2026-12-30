// TP1 TROPHIES (docs/PLAN-TROPHIES-4DEC.md): a trophy decor piece for every full collection SET. Pure: no time or rng inside.
// A set is a small named slice of the Book cut by a RULE over existing data (shared/data/trophies.json), so new content joins by itself.
// A full set is READY; claimTrophy gives its bound furniture piece through the ledger (reason 'trophy': no gems, no gold, no xp).
// NO SAVE FIELD: taken = Player.seen[<trophy id>] (applyChange writes it in the same step), the earned date = its firstSeenAt.
// Three Pocket Barrels count the set trophies taken: 5, 10 and every OPEN set.

import { isNewKitchenItem } from './recipeKnown.ts';
import { WORLD_LOCK_ID } from './config/worlds.ts';
import { isFamilyBlock, isFamilySeed } from './blockFamilies.ts';
import { isWildFindId } from './wildFindTypes.ts';
import { BLOCK_TYPES } from './blockTypes.ts';
import data from '../data/trophies.json';
import midwinterData from '../data/midwinter.json';
import { bookEntries, sourceOf } from './book.ts';
import { CLAW_PRIZES } from './claw.ts';
import { CLOTHING, type ClothingSlot } from './clothing.ts';
import { isRuggedPiece } from './hats.ts';
import { CLAW_ENABLED, TROPHIES_ENABLED, TROPHY_BARREL_STEPS } from './config.ts';
import { RECIPES } from './crafting.ts';
import { ENEMY_TABLES } from './dungeon/loot.ts';
import { CATCH_TYPES, FUNNY_FISH } from './fish.ts';
import { FURNITURE_TYPES, getFurnitureType } from './furniture.ts';
import { isGoldPiece } from './goldFurni.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { MATERIAL_TYPES, getMaterialType, isMaterialId } from './materials.ts';
import { RETIRED_BAR_TYPES } from './modularBar.ts';
import { itemSetOf } from './moreItems.ts';
import { LANDMARKS } from './realm/landmarks.ts';
import { LANTERN_HUNT_COUNT, lanternsFound } from './realm/lanternHunt.ts';
import { LIFE_FLAGS_DEFAULT } from './realm/lifeFlags.ts';
import { isRareFindPiece } from './rareFinds.ts';
import { setPieceOf } from './surprise.ts';
import { titleProgress, type TitleRule } from './titles.ts';
import { RETIRED_TABLE } from './retireRoundTable.ts';
import { enemyKey } from './seen.ts';
import { isFishTrophy } from './fishTrophyTypes.ts';
import { isTrophy } from './trophyIds.ts';
import type { Rank } from './types.ts';
import { clothingCount } from './wardrobe.ts';

export { isTrophy, TROPHY_IDS } from './trophyIds.ts';

export type TrophyMetal = 'bronze' | 'silver' | 'gold';
export type TrophyFlag = 'claw' | 'life' | 'sky';
export type TrophyRule =
  | { kind: 'catch'; catch: 'fish' | 'thing'; only?: boolean }
  | { kind: 'group'; group: 'crop' | 'food' | 'block' | 'drink'; tier?: 'fresh' | 'ripened' }
  | { kind: 'source'; source: string; group?: 'material' }
  | { kind: 'enemy' }
  | { kind: 'craft' }
  | { kind: 'catalog' }
  | { kind: 'claw' }
  | { kind: 'splice'; part: 'recipes' | 'seeds' }
  | { kind: 'clothing'; slots: ClothingSlot[] }
  | { kind: 'landmark' }
  | { kind: 'lantern' };

export interface TrophySet {
  id: string;
  /** The set's short name ("Fish"); the trophy's own name is its furniture name. */
  name: string;
  /** One line HOW to work on it, never where. */
  hint: string;
  metal: TrophyMetal;
  /** The trophy furniture type id (shared/data/furniture/trophies.json). */
  trophy: string;
  /** Rule S3: false = a member cannot be obtained in the shipped game (a grey "Later" row, never ready, not counted for the barrels). */
  open: boolean;
  /** A feature switch the set also needs (claw = CLAW_ENABLED, life = the lively-worlds flag, sky = the sky clock + weather; both on with ?life=1). */
  flag?: TrophyFlag;
  /**
   * RETIRED (owner 18 Dec, ROADMAP DECIDED (1): the land has no counters, so the Lanterns set goes): the row hides from the Book and the set
   * no longer counts as open (the all-trophies barrel stops asking for it). What a player already earned stays: a taken trophy stays taken
   * and listed, and a set already complete can still be taken (it shows only then).
   */
  retired?: boolean;
  rule: TrophyRule;
}

export interface TrophyBarrel {
  trophy: string;
  metal: TrophyMetal;
  /** Set trophies taken, or 'all' = every open set. */
  need: number | 'all';
}

/** One thing a showpiece asks: counted from what the save already keeps, so everything done before counts. */
export type FeatRule = TitleRule | { kind: 'crops'; min: number } | { kind: 'splices'; min: number };
/** SHOWPIECES (28 Dec): big things that are only earned, by doing every feat. No chance, no end date, never for sale. */
export interface Showpiece {
  id: string;
  /** What it gives: a furniture type id, or a pet (a material id). */
  prize: string;
  hint: string;
  feats: { label: string; rule: FeatRule }[];
}
export interface FeatRow {
  label: string;
  have: number;
  need: number;
}

/** The page's switches that sets may need (the client passes ?life=1 in; the default = the config values). */
export interface TrophyFlags {
  claw: boolean;
  life: boolean;
  /** LW7 sky clock + weather (weather-only fish bite only with it). */
  sky: boolean;
}
export const TROPHY_FLAGS_DEFAULT: Readonly<TrophyFlags> = { claw: CLAW_ENABLED, life: LIFE_FLAGS_DEFAULT.life, sky: LIFE_FLAGS_DEFAULT.sky };

/** The kill switch for one page: TROPHIES_ENABLED, or the address value `trophies` === '1' ('0' turns it off). */
export function trophiesEnabledOf(query: string | null, enabled: boolean = TROPHIES_ENABLED): boolean {
  if (query === '1') return true;
  if (query === '0') return false;
  return enabled;
}

const SETS = data.sets as TrophySet[];
export const TROPHY_BARRELS = data.barrels as TrophyBarrel[];
export const SHOWPIECES = data.showpieces as Showpiece[];

export function trophySets(): readonly TrophySet[] {
  return SETS;
}

export function getTrophySet(id: string): TrophySet | undefined {
  return SETS.find((s) => s.id === id);
}

const RIPENED = /_(aged|vintage|reserve)$/;
const JEWEL_IDS_SET = new Set<string>(BLOCK_TYPES.filter((b) => b.jewel).map((b) => b.id));

/** Rule S1: never an item whose only source is a limited event, the carnival, a retired piece, a gold piece or another trophy. */
export function trophyExcluded(id: string): boolean {
  if (isTrophy(id) || isGoldPiece(id) || id === RETIRED_TABLE || RETIRED_BAR_TYPES.includes(id)) return true;
  if (isFamilyBlock(id) || isFamilySeed(id)) return true; // SPLICE TREE S1: the tree's blocks get their own completion (S2); old sets never move
  if (JEWEL_IDS_SET.has(id)) return true; // RB2: the jewels get their own completion (the Book's Jewels page; RB7 Sevenfold); old sets never move
  if (id === WORLD_LOCK_ID) return true; // OWN WORLDS: a tool for keeping a world, not a thing to collect
  if (isNewKitchenItem(id)) return true; // LEARNING RECIPES: the recipe book is their completion; old sets never move
  if (id === 'grain_mill' || id === 'pressed_wheat') return true; // THE KITCHEN CHAIN: a later chapter's pieces; old sets never move
  if (isRuggedPiece(id)) return true; // THE RUGGED OUTFITS (SAVE 85): sets of their own; old sets never move
  if (FUNNY_FISH.includes(id)) return true; // THE FUNNY TWELVE (SAVE 91): two pages of their own; old sets never move
  if (isFishTrophy(id)) return true; // THE WALL TROPHIES (SAVE 91): the Fish Book counts them; old sets never move
  if (itemSetOf(id)) return true; // THE ITEM SETS (SAVE 84): sets of their own; old sets never move
  if (id === 'cellar_cask') return true; // BIG CASKS (SAVE 78): every new cellar comes with two; old sets never move
  if (id === 'silver_ore' || id === 'gold_ore' || id === 'cobalt_ore') return true; // the later metals (SAVE 76); old sets never move
  if (isWildFindId(id)) return true; // BIG-LAND-4: the wild finds live in the Land tab (no counters on the land); old sets never move
  if (setPieceOf(id)) return true; // SURPRISE LADDER V6: the ladder set pieces get their own completion (the set itself; Book Finds V7, a trophy per set V10); old sets never move
  if (CLOTHING.some((c) => c.id === id && c.source === 'level')) return true; // THE HEARTHKEEPER SET (SAVE 81): gifts of level 30 to 100; old sets never move
  const src = sourceOf(id);
  if (src.includes(midwinterData.label) || /carnival/i.test(src)) return true;
  // A ripened tier of an event-only drink (pinewarm_cider_aged ...) is event-only too.
  return RIPENED.test(id) && trophyExcluded(id.replace(RIPENED, ''));
}

function rawMembers(rule: TrophyRule): string[] {
  switch (rule.kind) {
    case 'catch':
      // WA4: only = true takes the fish that bite only in their place / weather / hour (fish.json `only`), false the lake's base fish.
      return CATCH_TYPES.filter((c) => c.kind === rule.catch && (rule.only === undefined || (c.only === true) === rule.only)).map((c) => c.id);
    case 'group':
      return MATERIAL_TYPES.filter((m) => m.group === rule.group && (rule.tier === undefined || (rule.tier === 'ripened') === RIPENED.test(m.id))).map((m) => m.id);
    case 'source':
      return MATERIAL_TYPES.filter((m) => (rule.group === undefined || m.group === rule.group) && sourceOf(m.id).includes(rule.source)).map((m) => m.id);
    case 'enemy':
      return [...ENEMY_TABLES];
    case 'craft':
      // RF: the 12 rare-find pieces need a legendary or ultra rare star each; they are not part of the Carpenter set (a later set of their own).
      // SAVE 86: the bug_jar stays out too, so a full set stays full.
      return FURNITURE_TYPES.filter((f) => !isRareFindPiece(f.id) && f.id !== 'bug_jar' && RECIPES.some((r) => r.makesKind === 'furniture' && r.makes === f.id)).map((f) => f.id);
    case 'catalog':
      return FURNITURE_TYPES.filter((f) => f.inCatalog).map((f) => f.id);
    case 'claw':
      return CLAW_PRIZES.map((p) => p.id);
    case 'splice':
      return bookEntries('splice')
        .filter((e) => (rule.part === 'recipes' ? e.kind === 'recipe' : e.kind === 'spliceSeed'))
        .map((e) => (e.kind === 'recipe' ? e.key : e.id));
    case 'clothing':
      return CLOTHING.filter((c) => rule.slots.includes(c.slot)).map((c) => c.id);
    case 'landmark':
      return LANDMARKS.map((l) => l.id);
    case 'lantern':
      return Array.from({ length: LANTERN_HUNT_COUNT }, (_, i) => `lantern:${i}`);
  }
}

const memberCache = new Map<string, readonly string[]>();

/** The members of a set (rule S1 applied), in data order. Splice recipes are pair keys, lanterns 'lantern:<i>', enemies the table ids. */
export function trophyMembers(set: TrophySet): readonly string[] {
  const hit = memberCache.get(set.id);
  if (hit) return hit;
  // EI-A3 (18 Dec): clothing follows rule S1 too (the Midwinter fur mantle is a limited event piece; no earlier clothing member is excluded).
  const keepAll = set.rule.kind === 'enemy' || set.rule.kind === 'splice' || set.rule.kind === 'landmark' || set.rule.kind === 'lantern';
  const out = rawMembers(set.rule).filter((id) => keepAll || !trophyExcluded(id));
  memberCache.set(set.id, out);
  return out;
}

type TrophyFacts = Pick<GameState, 'player' | 'realm'>;

function memberFound(state: TrophyFacts, rule: TrophyRule, id: string): boolean {
  const p = state.player;
  switch (rule.kind) {
    case 'enemy':
      return (p.seen[enemyKey(id)]?.count ?? 0) >= 1; // TP-Q4: defeated at least once, "met" (count 0) is not enough
    case 'splice':
      return rule.part === 'recipes' ? (p.splicesFound ?? []).includes(id) : p.seen[id] !== undefined;
    case 'clothing': {
      const c = CLOTHING.find((x) => x.id === id);
      return !!c && (c.free || c.starter === true || clothingCount(p, id) > 0);
    }
    case 'landmark':
      return state.realm?.landmarks?.[id] !== undefined;
    case 'lantern':
      return lanternsFound(state.realm ?? {}).includes(Number(id.slice('lantern:'.length)));
    default:
      return p.seen[id] !== undefined;
  }
}

/** How many members of a set the player has (from seen / splicesFound / clothing / realm; never from items only borrowed). */
export function trophyProgress(state: TrophyFacts, set: TrophySet): { found: number; total: number } {
  const members = trophyMembers(set);
  return { found: members.filter((id) => memberFound(state, set.rule, id)).length, total: members.length };
}

/** TP2: the members of a set the player does not have yet, in data order (the Book's Trophies row unfolds to these). */
export function trophyMissing(state: TrophyFacts, set: TrophySet): string[] {
  return trophyMembers(set).filter((id) => !memberFound(state, set.rule, id));
}

export type TrophyState = 'later' | 'locked' | 'ready' | 'taken';

/** The set's own switches (rule S3 and its feature switch), retired or not. */
function setSwitchedOn(set: TrophySet, flags: Readonly<TrophyFlags>): boolean {
  return set.open && (set.flag === undefined || flags[set.flag]);
}

/** True when the set can be worked on now (rule S3 and its feature switch; a retired set never). */
export function trophySetOpen(set: TrophySet, flags: Readonly<TrophyFlags> = TROPHY_FLAGS_DEFAULT): boolean {
  return set.retired !== true && setSwitchedOn(set, flags);
}

/**
 * taken = the trophy's seen mark exists (an earned trophy stays earned, even if its set grows, closes or retires later); later = closed;
 * ready = all found. A retired set is 'later' unless it was already complete (then 'ready': what a player earned is kept).
 */
export function trophyState(state: TrophyFacts, set: TrophySet, flags: Readonly<TrophyFlags> = TROPHY_FLAGS_DEFAULT): TrophyState {
  if (state.player.seen[set.trophy] !== undefined) return 'taken';
  if (!setSwitchedOn(set, flags)) return 'later';
  const { found, total } = trophyProgress(state, set);
  const full = total > 0 && found === total;
  if (set.retired === true) return full ? 'ready' : 'later';
  return full ? 'ready' : 'locked';
}

/** Set trophies taken (open or not; the barrels do not count themselves). */
export function trophiesTaken(state: TrophyFacts): number {
  return SETS.filter((s) => state.player.seen[s.trophy] !== undefined).length;
}

export function barrelState(state: TrophyFacts, barrel: TrophyBarrel, flags: Readonly<TrophyFlags> = TROPHY_FLAGS_DEFAULT): 'locked' | 'ready' | 'taken' {
  if (state.player.seen[barrel.trophy] !== undefined) return 'taken';
  if (barrel.need === 'all') {
    const open = SETS.filter((s) => trophySetOpen(s, flags));
    return open.length > 0 && open.every((s) => state.player.seen[s.trophy] !== undefined) ? 'ready' : 'locked';
  }
  return trophiesTaken(state) >= barrel.need ? 'ready' : 'locked';
}

const CROP_IDS: readonly string[] = MATERIAL_TYPES.filter((m) => m.group === 'crop').map((m) => m.id);

function featCount(state: GameState, rule: FeatRule): number {
  if (rule.kind === 'splices') return state.player.splicesFound?.length ?? 0;
  if (rule.kind === 'crops') return CROP_IDS.reduce((n, id) => n + (state.player.seen[id]?.count ?? 0), 0);
  return titleProgress(state, rule);
}

/** Every feat of a showpiece with how far the player is (never more than it asks). */
export function showpieceFeats(state: GameState, s: Showpiece): FeatRow[] {
  return s.feats.map((f) => ({ label: f.label, have: Math.min(f.rule.min, featCount(state, f.rule)), need: f.rule.min }));
}

export function showpieceState(state: GameState, s: Showpiece): 'locked' | 'ready' | 'taken' {
  if (state.player.seen[s.prize] !== undefined) return 'taken';
  return showpieceFeats(state, s).every((f) => f.have >= f.need) ? 'ready' : 'locked';
}

/** GameAPI claimTrophy: what was taken, or 'not_saved' = ready, but this device cannot save right now. */
export type TrophyClaim = { ok: true; typeId: string } | { ok: false; problem: 'not_saved' };

/** One row of the Book's Trophies list. */
export interface TrophyRow {
  kind: 'set' | 'barrel' | 'showpiece';
  /** The set id, the barrel's trophy id or the showpiece's id. */
  id: string;
  /** What claimTrophy gives: a furniture type id, or a pet (a material id). */
  trophy: string;
  /** The set name ("Fish") or the barrel's name. */
  name: string;
  /** The trophy piece's name ("The Old King's Catch"). */
  trophyName: string;
  metal: TrophyMetal;
  rank: Rank;
  hint: string;
  state: TrophyState;
  found: number;
  total: number;
  /** Taken: when (Player.seen[trophy].firstSeenAt). */
  earnedAt?: number;
  /** A showpiece: what it asks and how far you are (found / total count the feats done). */
  feats?: FeatRow[];
}

const STATE_ORDER: Record<TrophyState, number> = { ready: 0, locked: 1, taken: 2, later: 3 };

/** The Book's rows: sets (ready first, then locked by percent, then taken, then later), then the three barrels, then the showpieces. A retired set shows only when taken or ready. */
export function trophyList(state: GameState, flags: Readonly<TrophyFlags> = TROPHY_FLAGS_DEFAULT): TrophyRow[] {
  const earned = (trophy: string) => state.player.seen[trophy]?.firstSeenAt;
  const shown = SETS.filter((s) => s.retired !== true || trophyState(state, s, flags) !== 'later');
  const sets = shown.map((s): TrophyRow => {
    const st = trophyState(state, s, flags);
    const t = getFurnitureType(s.trophy);
    const at = earned(s.trophy);
    return { kind: 'set', id: s.id, trophy: s.trophy, name: s.name, trophyName: t.name, metal: s.metal, rank: t.rank, hint: s.hint, state: st, ...trophyProgress(state, s), ...(at !== undefined ? { earnedAt: at } : {}) };
  });
  const pct = (r: TrophyRow) => (r.total > 0 ? r.found / r.total : 0);
  sets.sort((a, b) => STATE_ORDER[a.state] - STATE_ORDER[b.state] || (a.state === 'locked' ? pct(b) - pct(a) : 0));
  const taken = trophiesTaken(state);
  const openCount = SETS.filter((s) => trophySetOpen(s, flags)).length;
  const barrels = TROPHY_BARRELS.map((b): TrophyRow => {
    const t = getFurnitureType(b.trophy);
    const at = earned(b.trophy);
    const total = b.need === 'all' ? openCount : b.need;
    const found = b.need === 'all' ? SETS.filter((s) => trophySetOpen(s, flags) && state.player.seen[s.trophy] !== undefined).length : Math.min(taken, b.need);
    const hint = b.need === 'all' ? 'Earn every trophy that is open.' : `Earn ${b.need} trophies.`;
    return { kind: 'barrel', id: b.trophy, trophy: b.trophy, name: t.name, trophyName: t.name, metal: b.metal, rank: t.rank, hint, state: barrelState(state, b, flags), found, total, ...(at !== undefined ? { earnedAt: at } : {}) };
  });
  const showpieces = SHOWPIECES.map((s): TrophyRow => {
    const t = isMaterialId(s.prize) ? getMaterialType(s.prize) : getFurnitureType(s.prize);
    const at = earned(s.prize);
    const feats = showpieceFeats(state, s);
    return { kind: 'showpiece', id: s.id, trophy: s.prize, name: t.name, trophyName: t.name, metal: 'gold', rank: t.rank, hint: s.hint, state: showpieceState(state, s), found: feats.filter((f) => f.have >= f.need).length, total: feats.length, feats, ...(at !== undefined ? { earnedAt: at } : {}) };
  });
  return [...sets, ...barrels, ...showpieces];
}

/** How many trophies are ready to take (the Book button's dot). */
export function trophyReadyCount(state: GameState, flags: Readonly<TrophyFlags> = TROPHY_FLAGS_DEFAULT): number {
  return trophyList(state, flags).filter((r) => r.state === 'ready').length;
}

/**
 * Takes a READY trophy: its piece into the bag through the ledger (reason 'trophy', one furniture item, no gems, no gold). `id` = a set id or
 * a trophy furniture id (sets and barrels) or a showpiece's id. Null unless ready. Idempotent: the same step writes Player.seen[trophy], so a second claim is 'taken'.
 */
export function claimTrophy(state: GameState, id: string, at: number, flags: Readonly<TrophyFlags> = TROPHY_FLAGS_DEFAULT): GameState | null {
  const set = SETS.find((s) => s.id === id || s.trophy === id);
  if (set) {
    if (trophyState(state, set, flags) !== 'ready') return null;
    return applyChange(state, { reason: 'trophy', addFurniture: [set.trophy], note: `trophy ${set.id}` }, at);
  }
  const show = SHOWPIECES.find((s) => s.id === id);
  if (show) {
    if (showpieceState(state, show) !== 'ready') return null;
    return applyChange(state, { reason: 'trophy', ...(isMaterialId(show.prize) ? { materials: { [show.prize]: 1 } } : { addFurniture: [show.prize] }), note: `showpiece ${show.id}` }, at);
  }
  const barrel = TROPHY_BARRELS.find((b) => b.trophy === id);
  if (!barrel || barrelState(state, barrel, flags) !== 'ready') return null;
  return applyChange(state, { reason: 'trophy', addFurniture: [barrel.trophy], note: `trophy ${barrel.trophy}` }, at);
}

/** The barrel steps of the config, checked against the data by the tests. */
export const TROPHY_BARREL_NEEDS: readonly number[] = TROPHY_BARREL_STEPS;
