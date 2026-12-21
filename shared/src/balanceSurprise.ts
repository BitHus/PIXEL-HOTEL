// THE SURPRISE LADDER in the balance model (V1; vault 03 Ontwerp/Verrassingsladder.md section 7). Containers per hour
// per source, item value per hour, hours to the first top piece per mode, and the gates of SURPRISE_GATES. The ladder
// adds 0 gems and 0 gold (no ladder table holds them: surprise.test.ts), so the gem-hour of balance.ts is unchanged.
// The ASSUMPTIONS below are model numbers (like balance.ts), not game numbers.

import {
  activities,
  guestGoldPerHour,
  HAPPY_SHARE,
  runsPerHour,
  STAGES,
  TAVERN_ATTENTION_BY_STAGE,
  walletGemsPerHour,
  type Stage,
} from './balance.ts';
import { SURPRISE_GATES, SURPRISE_SET_VALUE, SURPRISE_TIERS, type SurpriseTier } from './config/surprise.ts';
import { CATCH_TYPES } from './fish.ts';
import { FURNITURE_TYPES } from './furniture.ts';
import { CROP_TYPES, MATERIAL_TYPES } from './materials.ts';
import {
  bandOdds,
  containerSheet,
  getSurpriseSource,
  runChestOdds,
  setPieceOf,
  type RunEnd,
  type SurpriseMode,
  type SurpriseSourceId,
  type TierOdds,
} from './surprise.ts';

// ---------- assumptions (model) ----------

/** Mine: nodes a person breaks in a focused hour (spec: 120 to 200), the ore share, nodes per floor. */
export const MINE_NODES_PER_HOUR = 150;
export const MINE_ORE_SHARE = 0.3;
export const MINE_NODES_PER_FLOOR = 50;
/** Mine depth played at a stage (the mine opens at level 3). */
export const MINE_DEPTH: Record<Stage, number> = { new: 0, level3: 2, level8: 5 };
/** Farm: the share of harvests that are food crops (block seeds never drop a pouch). */
export const FOOD_HARVEST_SHARE = 0.5;
/** Tavern Nights in a focused tavern hour (a night is 6 min + 20 min rest) and the crate tier they reach per stage. */
export const NIGHTS_PER_FOCUSED_HOUR = 1;
export const NIGHT_TIER: Record<Stage, SurpriseTier> = { new: 'bronze', level3: 'silver', level8: 'gold' };
/** Crypt: how runs end per stage (shares add up to 1). */
export const RUN_ENDS: Record<Stage, { end: RunEnd; share: number }[]> = {
  new: [
    { end: { how: 'fell', floor: 1 }, share: 0.25 },
    { end: { how: 'left', floor: 1 }, share: 0.45 },
    { end: { how: 'left', floor: 2 }, share: 0.25 },
    { end: { how: 'boss', floor: 3 }, share: 0.05 },
  ],
  level3: [
    { end: { how: 'fell', floor: 1 }, share: 0.1 },
    { end: { how: 'fell', floor: 2 }, share: 0.1 },
    { end: { how: 'left', floor: 1 }, share: 0.3 },
    { end: { how: 'left', floor: 2 }, share: 0.35 },
    { end: { how: 'boss', floor: 3 }, share: 0.15 },
  ],
  level8: [
    { end: { how: 'fell', floor: 2 }, share: 0.1 },
    { end: { how: 'fell', floor: 3 }, share: 0.1 },
    { end: { how: 'left', floor: 2 }, share: 0.4 },
    { end: { how: 'boss', floor: 3 }, share: 0.4 },
  ],
};
/** Finite sources a day: new splices found, land plots opened (buried chests about 1 in 6 plots). */
export const NEW_SPLICES_PER_DAY = 2;
export const PLOTS_PER_DAY = 6;

// ---------- values ----------

const VALUE = new Map<string, number>([
  ...MATERIAL_TYPES.map((m) => [m.id, m.baseValue] as const),
  ...CROP_TYPES.map((c) => [c.id, c.baseValue] as const),
  ...CROP_TYPES.map((c) => [c.seed, c.seedValue] as const),
  ...CATCH_TYPES.map((c) => [c.id, c.baseValue] as const),
  ...FURNITURE_TYPES.map((f) => [f.id, f.baseValue] as const),
]);

/** The baseValue of a ladder item (a set piece: SURPRISE_SET_VALUE of its tier until V6); undefined = unknown id. */
export function ladderItemValue(id: string): number | undefined {
  const piece = setPieceOf(id);
  if (piece) return SURPRISE_SET_VALUE[piece.tier];
  return VALUE.get(id);
}

/** Expected item value of one opened container of a mode and tier. */
export function containerValue(mode: SurpriseMode, tier: SurpriseTier, extraFloorRoll = false): number {
  return containerSheet(mode, tier, { extraFloorRoll }).reduce((a, l) => a + l.mean * (ladderItemValue(l.item) ?? 0), 0);
}

/** Expected value of a container with tier odds (percent). */
export function oddsValue(mode: SurpriseMode, odds: TierOdds): number {
  const total = odds.reduce((a, b) => a + b, 0);
  return SURPRISE_TIERS.reduce((a, t, i) => a + (odds[i]! / total) * containerValue(mode, t), 0);
}

/** Chance (0..1) that one container with these odds gives the GOLD top piece (diamond: the piece you still miss = the top piece). */
export function topPieceChance(odds: TierOdds): number {
  const total = odds.reduce((a, b) => a + b, 0);
  return (odds[2] / total) * 0.35 + odds[3] / total;
}

// ---------- per source ----------

export interface SourceRow {
  id: SurpriseSourceId;
  mode: SurpriseMode;
  /** The activity of balance.ts the source belongs to ('tavern' runs beside every other one). */
  activity: string;
  /** Containers in a focused hour of the activity. */
  focused: number;
  /** Containers in the mixed hour. */
  mixed: number;
  /** Tier odds of a container (percent). */
  odds: TierOdds;
  /** Expected item value of one container. */
  value: number;
}

function fixedOdds(tier: SurpriseTier): TierOdds {
  return SURPRISE_TIERS.map((t) => (t === tier ? 100 : 0)) as unknown as TierOdds;
}

/** Happy guests needed on average for a streak of n happy in a row (each guest happy with p). */
export function guestsPerStreak(n: number, p: number = HAPPY_SHARE): number {
  return (1 - p ** n) / ((1 - p) * p ** n);
}

function lineRate(stage: Stage, activity: string, note: string): number {
  const a = activities(stage).find((x) => x.id === activity);
  return a?.lines.find((l) => l.note === note)?.perHour ?? 0;
}

/** Every hourly source at a stage (the finite ones are in finiteDayValue). */
export function sourceRows(stage: Stage): SourceRow[] {
  const acts = activities(stage).length;
  const rows: SourceRow[] = [];
  // Tavern: served guests (attention share in the mixed hour, like the gem tip of balance.ts).
  const sold = guestGoldPerHour(stage).sold;
  const streak = getSurpriseSource('tavern_pouch').trigger.streak as number;
  const pouchOdds = bandOdds(getSurpriseSource('tavern_pouch'));
  rows.push({ id: 'tavern_pouch', mode: 'tavern', activity: 'tavern', focused: sold / guestsPerStreak(streak), mixed: (sold * TAVERN_ATTENTION_BY_STAGE[stage]) / guestsPerStreak(streak), odds: pouchOdds, value: oddsValue('tavern', pouchOdds) });
  const nightOdds = fixedOdds(NIGHT_TIER[stage]);
  rows.push({ id: 'night_crate', mode: 'tavern', activity: 'tavern', focused: NIGHTS_PER_FOCUSED_HOUR, mixed: NIGHTS_PER_FOCUSED_HOUR * TAVERN_ATTENTION_BY_STAGE[stage], odds: nightOdds, value: oddsValue('tavern', nightOdds) });
  // Fishing: catches of the lake activity.
  const fish = getSurpriseSource('fish_chest');
  const fishOdds = bandOdds(fish);
  const fishF = lineRate(stage, 'lake', 'catches') * (fish.trigger.perCast as number);
  rows.push({ id: 'fish_chest', mode: 'fish', activity: 'lake', focused: fishF, mixed: fishF / acts, odds: fishOdds, value: oddsValue('fish', fishOdds) });
  // Mine: nodes, at most capPerFloor a floor.
  if (MINE_DEPTH[stage] > 0) {
    const mine = getSurpriseSource('mine_pouch');
    const per = MINE_NODES_PER_HOUR * (MINE_ORE_SHARE * (mine.trigger.ore as number) + (1 - MINE_ORE_SHARE) * (mine.trigger.stone as number));
    const mineF = Math.min(per, (MINE_NODES_PER_HOUR / MINE_NODES_PER_FLOOR) * (mine.trigger.capPerFloor as number));
    const mineOdds = bandOdds(mine, MINE_DEPTH[stage]);
    rows.push({ id: 'mine_pouch', mode: 'mine', activity: 'mine', focused: mineF, mixed: mineF / acts, odds: mineOdds, value: oddsValue('mine', mineOdds) });
  }
  // Crypt: one run chest per run, the odds mixed over how runs end.
  const runOdds = [0, 1, 2, 3].map((i) => RUN_ENDS[stage].reduce((a, r) => a + r.share * runChestOdds(r.end)[i]!, 0)) as unknown as TierOdds;
  rows.push({ id: 'run_chest', mode: 'crypt', activity: 'crypt', focused: runsPerHour(stage), mixed: runsPerHour(stage) / acts, odds: runOdds, value: oddsValue('crypt', runOdds) });
  // Farm: food-crop harvests.
  const seed = getSurpriseSource('seed_pouch');
  const seedOdds = bandOdds(seed);
  const seedF = lineRate(stage, 'farm', 'plants harvested') * FOOD_HARVEST_SHARE * (seed.trigger.perFoodHarvest as number);
  rows.push({ id: 'seed_pouch', mode: 'farm', activity: 'farm', focused: seedF, mixed: seedF / acts, odds: seedOdds, value: oddsValue('farm', seedOdds) });
  return rows;
}

export interface SurpriseHour {
  containers: number;
  value: number;
  /** The wallet gem-hour of balance.ts (the ladder adds no gems to it). */
  gemHour: number;
  valueShare: number;
}

/** The mixed hour of the ladder at a stage. */
export function surpriseMixedHour(stage: Stage): SurpriseHour {
  const rows = sourceRows(stage);
  const containers = rows.reduce((a, r) => a + r.mixed, 0);
  const value = rows.reduce((a, r) => a + r.mixed * r.value, 0);
  const gemHour = walletGemsPerHour(stage);
  return { containers, value, gemHour, valueShare: value / gemHour };
}

/** Containers in a focused hour per activity (the tavern's two sources together). */
export function focusedPerActivity(stage: Stage): Map<string, number> {
  const out = new Map<string, number>();
  for (const r of sourceRows(stage)) out.set(r.activity, (out.get(r.activity) ?? 0) + r.focused);
  return out;
}

/** Focused hours (expected) to the first GOLD top piece of a mode's set, from its hourly sources. */
export function hoursToTopPiece(stage: Stage): Map<SurpriseMode, number> {
  const rate = new Map<SurpriseMode, number>();
  for (const r of sourceRows(stage)) rate.set(r.mode, (rate.get(r.mode) ?? 0) + r.focused * topPieceChance(r.odds));
  return new Map([...rate].map(([m, x]) => [m, x > 0 ? 1 / x : Infinity]));
}

/**
 * The item value of the finite source a day (buried chests: spec 7 gate, like the daily finds) in minutes of the mixed
 * gem-hour. The splice chest is a ONE-OFF per newly found splice (progress, not a daily source): reported apart.
 */
export function finiteDayValue(stage: Stage): { value: number; minutes: number; splicePerDay: number } {
  const buried = PLOTS_PER_DAY * (getSurpriseSource('buried_chest').trigger.perPlot as number) * oddsValue('realm', bandOdds(getSurpriseSource('buried_chest')));
  const splicePerDay = NEW_SPLICES_PER_DAY * containerValue('farm', getSurpriseSource('splice_chest').fixedTier ?? 'silver');
  return { value: buried, minutes: (buried / walletGemsPerHour(stage)) * 60, splicePerDay };
}

/** Every gate of SURPRISE_GATES at every stage: the list of what is over (empty = all fine). */
export function surpriseGateFailures(): string[] {
  const out: string[] = [];
  for (const s of STAGES) {
    const h = surpriseMixedHour(s);
    if (h.containers > SURPRISE_GATES.maxPerMixedHour) out.push(`${s}: ${h.containers.toFixed(2)} containers a mixed hour`);
    if (h.valueShare > SURPRISE_GATES.maxValueShare) out.push(`${s}: ladder value ${(h.valueShare * 100).toFixed(1)}% of the gem-hour`);
    for (const [a, n] of focusedPerActivity(s)) if (n > SURPRISE_GATES.maxPerFocusedHour) out.push(`${s}: ${n.toFixed(2)} containers a focused ${a} hour`);
    const f = finiteDayValue(s);
    if (f.minutes > SURPRISE_GATES.maxFiniteDayMinutes) out.push(`${s}: finite sources ${f.minutes.toFixed(1)} min a day`);
  }
  return out;
}
