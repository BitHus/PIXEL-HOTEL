// THE SURPRISE LADDER, V1 rules (vault 03 Ontwerp/Verrassingsladder.md sections 2, 3, 6). Pure: rng and seeds come in.
// A SOURCE (surprises.json) decides WHEN a container drops and its TIER (Bronze / Silver / Gold / Diamond, visible
// before opening); OPENING rolls the mode's ladder table (loot.json, ladder_<mode>_<tier>): the floor rolls, a sure
// pick at gold and diamond, then ONE theme roll (SURPRISE_THEME_ROLL). The odds sheet is computed from the SAME data,
// so it cannot drift from the roll. Never gems, gold, tickets or tokens. Every trigger returns null and draws no
// random number while the kill switch (SURPRISES_ENABLED or the source's switch) is off.
// In play: V3 mine pouches and the mine chest in a vault (dungeon/minePouch.ts), V4 the crypt run chest (dungeon/runChest.ts), V5 the chest on the fishing line (fishChest.ts), the event chest (events/midwinterChest.ts); the tavern's two (V8, tavernGifts.ts) are switched off. surpriseGrant.ts
// pays the loot through the ledger with an existing reason.

import lootData from '../data/loot.json';
import surpriseData from '../data/surprises.json';
import {
  SURPRISES_ENABLED,
  SURPRISE_SET_ENABLED,
  SURPRISE_SOURCE_ENABLED,
  SURPRISE_THEME_ROLL,
  SURPRISE_TIERS,
  type SurpriseTier,
} from './config/surprise.ts';
import { floorRng } from './dungeon/layoutCommon.ts';
import { rngInt } from './rng.ts';
import type { Rng } from './types.ts';

export { SURPRISE_TIERS, type SurpriseTier };

export type SurpriseMode = 'tavern' | 'fish' | 'mine' | 'crypt' | 'farm' | 'realm' | 'event';
export type SurpriseCarrier = 'pouch' | 'chest' | 'geode';
export type SurpriseSourceId = 'tavern_pouch' | 'night_crate' | 'fish_chest' | 'mine_pouch' | 'mine_chest' | 'run_chest' | 'seed_pouch' | 'splice_chest' | 'buried_chest' | 'event_chest';
/** Odds per tier in percent: bronze, silver, gold, diamond. */
export type TierOdds = readonly [number, number, number, number];

export interface SurpriseSource {
  id: SurpriseSourceId;
  carrier: SurpriseCarrier;
  mode: SurpriseMode;
  theme: string;
  trigger: Record<string, number | boolean | number[]>;
  /** Odds by depth band (`depthTo`, mine) or one band. */
  tiers?: { depthTo?: number; odds: TierOdds }[];
  /** Run chest: odds per run outcome (fell_1, left_1, left_2, boss). */
  outcomes?: Record<string, TierOdds>;
  fixedTier?: SurpriseTier;
  /** V7: its name and place on the Book's Finds page (bookFinds.ts); missing = not in play yet, not in the Book. */
  book?: { name: string; where: string };
}

export interface SetPiece {
  id: string;
  name: string;
  slot: string;
  tier: SurpriseTier;
}
export interface SurpriseTheme {
  mode: SurpriseMode;
  name: string;
  /** The Book's title while the set is switched off (SURPRISE_SET_ENABLED). */
  bookName?: string;
  decor: string[];
  pieces: SetPiece[];
}

export interface LadderDrop {
  item: string;
  min: number;
  max: number;
  weight: number;
}
export interface LadderTable {
  id: string;
  ladder: true;
  theme: string;
  tier: SurpriseTier;
  rolls: number;
  floor: LadderDrop[];
  /** Gold and diamond: one sure pick among these (a rare / ultra rare material). */
  sure?: LadderDrop[];
  /** The FIRST container of a mode: fixed contents, no roll. */
  fixed?: { item: string; qty: number }[];
}

/** A closed container: where it came from and its tier (known before opening). */
export interface Surprise {
  source: SurpriseSourceId;
  mode: SurpriseMode;
  carrier: SurpriseCarrier;
  theme: string;
  tier: SurpriseTier;
}

/** One thing out of a container. `kind` = floor (materials), set (a set piece), decor (furniture). */
export interface SurpriseLoot {
  item: string;
  qty: number;
  kind: 'floor' | 'set' | 'decor';
}

export const SURPRISE_SOURCES = surpriseData.sources as unknown as SurpriseSource[];
export const SURPRISE_THEMES = surpriseData.themes as unknown as Record<string, SurpriseTheme>;
export const LADDER_TABLES = (lootData as unknown as { ladder?: boolean }[]).filter((t) => t.ladder) as LadderTable[];

export function getSurpriseSource(id: SurpriseSourceId): SurpriseSource {
  const s = SURPRISE_SOURCES.find((x) => x.id === id);
  if (!s) throw new Error(`unknown surprise source ${id}`);
  return s;
}

export function ladderTable(mode: SurpriseMode, tier: SurpriseTier | 'first'): LadderTable {
  const t = LADDER_TABLES.find((x) => x.id === `ladder_${mode}_${tier}`);
  if (!t) throw new Error(`unknown ladder table ${mode} ${tier}`);
  return t;
}

/** Every set piece id of every theme (30 clothing ids; V6 adds them to clothing.json). */
export function allSetPieces(): SetPiece[] {
  return Object.values(SURPRISE_THEMES).flatMap((t) => t.pieces);
}

/** The set piece of an id, or undefined. */
export function setPieceOf(id: string): SetPiece | undefined {
  return allSetPieces().find((p) => p.id === id);
}

/** True when the ladder and this source are switched on (the kill switch; `master` is for tests). */
export function surpriseOn(id: SurpriseSourceId, master: boolean = SURPRISES_ENABLED): boolean {
  return master && SURPRISE_SOURCE_ENABLED[id] !== false;
}

/** True when the five set pieces of a theme can be given (config SURPRISE_SET_ENABLED). */
export const surpriseSetOn = (theme: string): boolean => SURPRISE_SET_ENABLED[theme] !== false;

// ---------- tiers ----------

/** Rolls a tier from odds in percent (one rng draw). */
export function rollTier(odds: TierOdds, rng: Rng): SurpriseTier {
  const total = odds.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < SURPRISE_TIERS.length; i++) {
    if (r < odds[i]!) return SURPRISE_TIERS[i]!;
    r -= odds[i]!;
  }
  // Floating rest: the highest tier that has odds.
  for (let i = SURPRISE_TIERS.length - 1; i >= 0; i--) if (odds[i]! > 0) return SURPRISE_TIERS[i]!;
  return 'bronze';
}

/** The odds of a banded source at a depth (mine) or its only band. */
export function bandOdds(source: SurpriseSource, depth = 1): TierOdds {
  const bands = source.tiers ?? [];
  const band = bands.find((b) => b.depthTo === undefined || depth <= b.depthTo) ?? bands[bands.length - 1];
  if (!band) throw new Error(`source ${source.id} has no tier bands`);
  // No set = nothing a diamond could give: its chance counts as gold.
  return surpriseSetOn(source.theme) ? band.odds : [band.odds[0], band.odds[1], band.odds[2] + band.odds[3], 0];
}

/** How a crypt run ended: fell (died) on floor n, left after clearing floor n, or the Bone King beaten. */
export interface RunEnd {
  how: 'fell' | 'left' | 'boss';
  floor: number;
}

/** Shifts odds one tier down (never under bronze). */
function oneTierLower(odds: TierOdds): TierOdds {
  return [odds[0] + odds[1], odds[2], odds[3], 0];
}

/** The run chest's odds for an end of a run (spec 3, crypt table; a fall on floor 2+ = the last cleared floor, one tier lower). */
export function runChestOdds(end: RunEnd): TierOdds {
  const o = getSurpriseSource('run_chest').outcomes!;
  if (end.how === 'boss') return o.boss!;
  if (end.how === 'left') return end.floor >= 2 ? o.left_2! : o.left_1!;
  if (end.floor <= 1) return o.fell_1!;
  return oneTierLower(end.floor >= 3 ? o.left_2! : o.left_1!);
}

/** The night crate's tier from the guests who paid in the night (3 / 6 / 10); under 3 = no crate. */
export function nightCrateTier(served: number): SurpriseTier | null {
  const steps = getSurpriseSource('night_crate').trigger.servedFor as number[];
  let tier: SurpriseTier | null = null;
  for (let i = 0; i < steps.length; i++) if (served >= steps[i]!) tier = SURPRISE_TIERS[i]!;
  return tier;
}

function make(id: SurpriseSourceId, tier: SurpriseTier): Surprise {
  const s = getSurpriseSource(id);
  return { source: id, mode: s.mode, carrier: s.carrier, theme: s.theme, tier };
}

// ---------- triggers (each null without a random draw while switched off) ----------

/** Tavern thanks pouch: after `streak` (12) happy guests in a row. No randomness in WHEN; the tier is rolled. */
export function tavernPouch(happyStreak: number, rng: Rng, master?: boolean): Surprise | null {
  if (!surpriseOn('tavern_pouch', master)) return null;
  const s = getSurpriseSource('tavern_pouch');
  if (happyStreak < (s.trigger.streak as number)) return null;
  return make('tavern_pouch', rollTier(bandOdds(s), rng));
}

/** The very first tavern pouch comes sooner (`firstAfterGuests`, 5) and is always bronze (fixed contents, no rng). */
export function firstTavernPouch(happyStreak: number, master?: boolean): Surprise | null {
  if (!surpriseOn('tavern_pouch', master)) return null;
  return happyStreak >= (getSurpriseSource('tavern_pouch').trigger.firstAfterGuests as number) ? make('tavern_pouch', 'bronze') : null;
}

/** The night crate at the end of a Tavern Night (fixed tier from the guests served; no rng). */
export function nightCrate(served: number, master?: boolean): Surprise | null {
  if (!surpriseOn('night_crate', master)) return null;
  const tier = nightCrateTier(served);
  return tier ? make('night_crate', tier) : null;
}

/** Fishing: one cast in about 30 gives a chest on the line instead of the catch. */
export function fishChest(rng: Rng, master?: boolean): Surprise | null {
  if (!surpriseOn('fish_chest', master)) return null;
  const s = getSurpriseSource('fish_chest');
  if (rng() >= (s.trigger.perCast as number)) return null;
  return make('fish_chest', rollTier(bandOdds(s), rng));
}

export type MineNodeKind = 'ore' | 'stone' | 'fill';

/**
 * The floorRng salts of the ladder's own streams. The mine floor already uses 1000 (mineGen), 2000 (caveGen),
 * 3000 (rockFinds), 4000 (mineBands), 7000 (mineHollow), 8000 (minePocket) + depth: 5000 + depth is free
 * (surprise.test.ts checks every floorRng(seed, N + depth) in shared/src/dungeon).
 */
export const MINE_POUCH_SALT = 5000;
/** The mine chest's tier stream (6000 + depth: free as well, the same test). */
export const MINE_CHEST_SALT = 6000;
export const BURIED_CHEST_SALT = 9000;

/**
 * Mine pouches of one floor, laid out with their OWN seeded rng (like rockFinds.ts), so the floor's nodes, ladder and
 * mobs stay exactly the same: per node index the tier of the pouch it holds. Ore 1 in 28, stone 1 in 40, fill never;
 * at most `cap` a floor (capPerFloor, 2; dungeon/minePouch.ts lays them without it and caps the ones that pop).
 */
export function placeMinePouches(seed: number, depth: number, nodes: readonly MineNodeKind[], master?: boolean, cap: number = getSurpriseSource('mine_pouch').trigger.capPerFloor as number): Map<number, SurpriseTier> {
  const out = new Map<number, SurpriseTier>();
  if (!surpriseOn('mine_pouch', master)) return out;
  const s = getSurpriseSource('mine_pouch');
  const rng = floorRng(seed, MINE_POUCH_SALT + depth);
  for (let i = 0; i < nodes.length && out.size < cap; i++) {
    const k = nodes[i];
    if (k === 'fill') continue;
    const chance = k === 'ore' ? (s.trigger.ore as number) : (s.trigger.stone as number);
    if (rng() < chance) out.set(i, rollTier(bandOdds(s, depth), rng));
  }
  return out;
}

/**
 * R21-CHEST-1c THE MINE CHEST: the ladder chest that stands in a floor's hidden vault (mineBands.ts planVault: from
 * VAULT_FROM_DEPTH, behind the cracked wall). Its tier is fixed by the floor (seed and depth, its OWN rng stream), so
 * the same floor always holds the same chest and no other roll moves; the odds per depth band are surprises.json
 * 'mine_chest'. Null = switched off.
 */
export function mineChestTier(seed: number, depth: number, master?: boolean): SurpriseTier | null {
  if (!surpriseOn('mine_chest', master)) return null;
  return rollTier(bandOdds(getSurpriseSource('mine_chest'), depth), floorRng(seed, MINE_CHEST_SALT + depth));
}

/** True when a container of this source rolls one extra floor roll, always (the mine chest: bigger than a pouch of its tier). */
export const sourceExtraRoll = (id: SurpriseSourceId): boolean => getSurpriseSource(id).trigger.extraFloorRoll === true;

/** The crypt run chest: one after EVERY run, also after a fall on floor 1 (never empty). */
export function runChest(end: RunEnd, rng: Rng, master?: boolean): Surprise | null {
  if (!surpriseOn('run_chest', master)) return null;
  return make('run_chest', rollTier(runChestOdds(end), rng));
}

/** Farm: one food-crop harvest in 80 drops a seed pouch (block seeds never). */
export function seedPouch(foodCrop: boolean, rng: Rng, master?: boolean): Surprise | null {
  if (!surpriseOn('seed_pouch', master) || !foodCrop) return null;
  const s = getSurpriseSource('seed_pouch');
  if (rng() >= (s.trigger.perFoodHarvest as number)) return null;
  return make('seed_pouch', rollTier(bandOdds(s), rng));
}

/**
 * The splice MILESTONE chest's tier at a Book splice count (the count just reached): silver at the 1st, 5th, 10th and
 * every 10th after; gold at the 25th, 50th and 100th (gold wins). Any other count: null. Finite by nature.
 */
export function spliceMilestoneTier(count: number): SurpriseTier | null {
  const t = getSurpriseSource('splice_chest').trigger;
  if ((t.goldAt as number[]).includes(count)) return 'gold';
  if ((t.silverAt as number[]).includes(count)) return 'silver';
  const every = t.silverEvery as number;
  return count > 0 && count % every === 0 ? 'silver' : null;
}

/** The splice milestone chest when the Book splice count reaches `count` (no rng). */
export function spliceChest(count: number, master?: boolean): Surprise | null {
  if (!surpriseOn('splice_chest', master)) return null;
  const tier = spliceMilestoneTier(count);
  return tier ? make('splice_chest', tier) : null;
}

/** The buried chest of a land plot, fixed by the world seed (about 1 plot in 6); null = none there. */
export function buriedChestAt(worldSeed: number, plot: number, master?: boolean): Surprise | null {
  if (!surpriseOn('buried_chest', master)) return null;
  const s = getSurpriseSource('buried_chest');
  const rng = floorRng(worldSeed, BURIED_CHEST_SALT + plot);
  if (rng() >= (s.trigger.perPlot as number)) return null;
  return make('buried_chest', rollTier(bandOdds(s), rng));
}

// ---------- opening ----------

function pick<T extends { weight: number }>(list: readonly T[], rng: Rng): T {
  const total = list.reduce((a, d) => a + d.weight, 0);
  let r = rng() * total;
  for (const d of list) {
    if (r < d.weight) return d;
    r -= d.weight;
  }
  return list[list.length - 1]!;
}

function themeOf(table: LadderTable): SurpriseTheme {
  const t = SURPRISE_THEMES[table.theme];
  if (!t) throw new Error(`unknown theme ${table.theme}`);
  return t;
}

/** While a theme's set is switched off: the chance per tier of one decor piece in place of the theme roll. */
const decorChance = (tier: SurpriseTier): number => (tier === 'bronze' || tier === 'silver' ? SURPRISE_THEME_ROLL[tier].set : 1);

const piecesAt = (theme: SurpriseTheme, tier: SurpriseTier): SetPiece[] => theme.pieces.filter((p) => p.tier === tier);

/**
 * Diamond: uniform among the up to 3 pieces the player still misses of silver and gold (the bronze piece comes with the
 * mode's first container); all owned = the gold top piece as a spare.
 */
export function missingPieces(theme: SurpriseTheme, owned: ReadonlySet<string>): SetPiece[] {
  const miss = theme.pieces.filter((p) => (p.tier === 'silver' || p.tier === 'gold') && !owned.has(p.id));
  return miss.length > 0 ? miss : piecesAt(theme, 'gold');
}

export interface OpenOptions {
  /** Clothing ids the player owns (diamond: a piece you still miss). */
  owned?: ReadonlySet<string>;
  /** Crypt: every counted chest of every floor opened = one extra floor roll. */
  extraFloorRoll?: boolean;
}

function add(out: SurpriseLoot[], item: string, qty: number, kind: SurpriseLoot['kind']): void {
  const had = out.find((l) => l.item === item);
  if (had) had.qty += qty;
  else out.push({ item, qty, kind });
}

/** Opens a container: floor rolls, the sure pick (gold, diamond), then one theme roll. Never empty. */
export function openSurprise(s: Pick<Surprise, 'mode' | 'tier'>, rng: Rng, opts: OpenOptions = {}): SurpriseLoot[] {
  const table = ladderTable(s.mode, s.tier);
  const theme = themeOf(table);
  const out: SurpriseLoot[] = [];
  const rolls = table.rolls + (opts.extraFloorRoll ? 1 : 0);
  for (let i = 0; i < rolls; i++) {
    const d = pick(table.floor, rng);
    add(out, d.item, rngInt(rng, d.min, d.max), 'floor');
  }
  if (table.sure && table.sure.length > 0) {
    const d = pick(table.sure, rng);
    add(out, d.item, rngInt(rng, d.min, d.max), 'floor');
  }
  const one = <T>(list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(rng() * list.length))]!;
  if (!surpriseSetOn(table.theme)) {
    if (rng() < decorChance(s.tier)) add(out, one(theme.decor), 1, 'decor');
  } else if (s.tier === 'bronze') {
    if (rng() < SURPRISE_THEME_ROLL.bronze.set) add(out, one(piecesAt(theme, 'bronze')).id, 1, 'set');
  } else if (s.tier === 'silver') {
    if (rng() < SURPRISE_THEME_ROLL.silver.set) add(out, one(piecesAt(theme, 'silver')).id, 1, 'set');
  } else if (s.tier === 'gold') {
    if (rng() < SURPRISE_THEME_ROLL.gold.top) add(out, one(piecesAt(theme, 'gold')).id, 1, 'set');
    else if (rng() < SURPRISE_THEME_ROLL.gold.set) add(out, one(piecesAt(theme, 'silver')).id, 1, 'set');
    else add(out, one(theme.decor), 1, 'decor');
  } else {
    add(out, one(missingPieces(theme, opts.owned ?? new Set())).id, 1, 'set');
    if (rng() < SURPRISE_THEME_ROLL.diamond.top) add(out, one(piecesAt(theme, 'diamond')).id, 1, 'set');
  }
  return out;
}

/** The FIRST container of a mode: bronze, fixed contents with the bronze set piece (no rng). */
export function firstSurprise(mode: SurpriseMode): { tier: SurpriseTier; loot: SurpriseLoot[] } {
  const t = ladderTable(mode, 'first');
  const on = surpriseSetOn(t.theme);
  return { tier: t.tier, loot: (t.fixed ?? []).map((f) => (!setPieceOf(f.item) ? { ...f, kind: 'floor' } : on ? { ...f, kind: 'set' } : { item: themeOf(t).decor[0]!, qty: f.qty, kind: 'decor' })) };
}

// ---------- the odds sheet (the same data as the roll) ----------

export interface SheetLine {
  item: string;
  /** Chance (0..1) that one container holds at least one. */
  p: number;
  /** Expected count per container. */
  mean: number;
  min: number;
  max: number;
}

/** Exact contents of one container of a mode and tier: per item the chance it is in, and the expected count. */
export function containerSheet(mode: SurpriseMode, tier: SurpriseTier, opts: OpenOptions = {}): SheetLine[] {
  const table = ladderTable(mode, tier);
  const theme = themeOf(table);
  const lines = new Map<string, { miss: number; mean: number; min: number; max: number }>();
  const hit = (item: string, p: number, mean: number, min: number, max: number): void => {
    const l = lines.get(item) ?? { miss: 1, mean: 0, min, max };
    l.miss *= 1 - p;
    l.mean += mean;
    l.min = Math.min(l.min, min);
    l.max = Math.max(l.max, max);
    lines.set(item, l);
  };
  const rolls = table.rolls + (opts.extraFloorRoll ? 1 : 0);
  const fTotal = table.floor.reduce((a, d) => a + d.weight, 0);
  for (const d of table.floor) {
    const q = d.weight / fTotal;
    hit(d.item, 1 - (1 - q) ** rolls, rolls * q * ((d.min + d.max) / 2), d.min, d.max);
  }
  if (table.sure && table.sure.length > 0) {
    const sTotal = table.sure.reduce((a, d) => a + d.weight, 0);
    for (const d of table.sure) hit(d.item, d.weight / sTotal, (d.weight / sTotal) * ((d.min + d.max) / 2), d.min, d.max);
  }
  const each = (list: readonly { id: string }[] | readonly string[], p: number): void => {
    for (const x of list) {
      const id = typeof x === 'string' ? x : x.id;
      hit(id, p / list.length, p / list.length, 1, 1);
    }
  };
  if (!surpriseSetOn(table.theme)) each(theme.decor, decorChance(tier));
  else if (tier === 'bronze') each(piecesAt(theme, 'bronze'), SURPRISE_THEME_ROLL.bronze.set);
  else if (tier === 'silver') each(piecesAt(theme, 'silver'), SURPRISE_THEME_ROLL.silver.set);
  else if (tier === 'gold') {
    const g = SURPRISE_THEME_ROLL.gold;
    each(piecesAt(theme, 'gold'), g.top);
    each(piecesAt(theme, 'silver'), (1 - g.top) * g.set);
    each(theme.decor, (1 - g.top) * (1 - g.set));
  } else {
    each(missingPieces(theme, opts.owned ?? new Set()), 1);
    each(piecesAt(theme, 'diamond'), SURPRISE_THEME_ROLL.diamond.top);
  }
  return [...lines].map(([item, l]) => ({ item, p: 1 - l.miss, mean: l.mean, min: l.min, max: l.max }));
}

/** The odds sheet of a container: the tier odds (0..1) and the contents per tier. */
export interface OddsSheet {
  tiers: { tier: SurpriseTier; p: number }[];
  contents: Record<SurpriseTier, SheetLine[]>;
}

export function oddsSheet(mode: SurpriseMode, odds: TierOdds, opts: OpenOptions = {}): OddsSheet {
  const total = odds.reduce((a, b) => a + b, 0);
  const contents = {} as Record<SurpriseTier, SheetLine[]>;
  for (const t of SURPRISE_TIERS) contents[t] = containerSheet(mode, t, opts);
  return { tiers: SURPRISE_TIERS.map((tier, i) => ({ tier, p: odds[i]! / total })), contents };
}

/** Every item id any ladder table, set or decor list can give (for the no-money test and the Book). */
export function ladderItemIds(): Set<string> {
  const ids = new Set<string>();
  for (const t of LADDER_TABLES) {
    for (const d of [...t.floor, ...(t.sure ?? [])]) ids.add(d.item);
    for (const f of t.fixed ?? []) ids.add(f.item);
  }
  for (const th of Object.values(SURPRISE_THEMES)) {
    for (const p of th.pieces) ids.add(p.id);
    for (const d of th.decor) ids.add(d);
  }
  return ids;
}
