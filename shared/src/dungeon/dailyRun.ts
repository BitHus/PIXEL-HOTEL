// RT2 TODAY'S CRYPT (owner YES 7 Dec; docs/RESEARCH-RETURN-D2D7-7DEC.md RT2, docs/OWNER-DECISIONS.md L14). Pure rules, the time is passed in.
// - One DAILY crypt run per UTC day besides the random run: the seed comes from the day only (dailyTwists.ts dailyCryptSeed), so every
//   player gets the same floors; ONE twist from shared/data/dailyTwists.json (dailyTwist), shown at the door.
// - A twist changes a generated floor (applyTwist, like L7's applyDodge): bats for slimes, a mimic chest, one extra loot roll per chest
//   (step.ts openChest reads run.daily), or a dark floor (a rendering cue only: DungeonRun.daily.twist === 'dark_floor').
// - The FIRST CLEAR of a day (the run left alive after its last floor, or the boss beaten) gives DAILY_CRYPT_SHARDS crypt shards
//   (ledger 'daily_crypt'); the shards make fixed crypt decor (recipes.json, the inputs `crypt_shard`). Missing a day loses nothing:
//   no streaks, nothing expires; no gems and no gold as the reward. Kill switch DAILY_CRYPT_ENABLED.
// - Balance gates (dailyRun.test.ts): a twist's threat <= DAILY_TWIST_THREAT_MAX x the plain floor; <= DAILY_TWIST_EXTRA_ROLLS_MAX extra rolls.

import { dayUsed } from '../clockBack.ts';
import { DAILY_CRYPT_ENABLED, DAILY_CRYPT_SHARDS } from '../config/dailyCrypt.ts';
import { RECIPES } from '../crafting.ts';
import { getFurnitureType } from '../furniture.ts';
import type { GameState } from '../gameState.ts';
import { applyChange } from '../ledger.ts';
import type { MaterialId, Player } from '../types.ts';
import { startRun } from './bank.ts';
import { dailyCryptDay, dailyCryptSeed, dailyTwist, type DailyTwist } from './dailyTwists.ts';
import type { DungeonRun } from './run.ts';

/** The bag item a daily clear gives. */
export const CRYPT_SHARD = 'crypt_shard' as MaterialId;

/**
 * Starts today's run: startRun (the same key and lunch box rules as a random run) with that day's seed and twist, the round of the
 * live game, never the L7 trial (the same floors for everyone). Null while DAILY_CRYPT_ENABLED is off.
 */
export function startDailyRun(state: GameState, at: number, lunch: readonly string[] = []): { state: GameState; run: DungeonRun } | null {
  if (!DAILY_CRYPT_ENABLED) return null;
  const day = dailyCryptDay(at);
  return startRun(state, dailyCryptSeed(day), at, undefined, lunch, undefined, { day, twist: dailyTwist(day).id });
}

/** A daily run that was CLEARED: left alive after its last floor, or with the boss beaten (an abandon is a death, never a clear). */
export function isDailyClear(run: DungeonRun): boolean {
  return run.daily !== undefined && run.place === 'crypt' && run.status === 'left' && (run.bossDefeated || run.floor >= run.maxFloors);
}

/** True when the shards of `day` were already earned. */
export function dailyClaimed(p: Pick<Player, 'dailyCrypt'>, day: number): boolean {
  return dayUsed(p.dailyCrypt?.day, day);
}

/**
 * The first clear of the run's day pays the shards (ledger 'daily_crypt'); any other end pays nothing. Same state and 0 when nothing
 * is given. The day is the day the run STARTED (a run across midnight still counts for the day it was the daily of).
 */
export function claimDailyShards(state: GameState, run: DungeonRun, at: number): { state: GameState; shards: number } {
  const daily = run.daily;
  if (!DAILY_CRYPT_ENABLED || !daily || !isDailyClear(run) || dailyClaimed(state.player, daily.day)) return { state, shards: 0 };
  const paid = applyChange(state, { reason: 'daily_crypt', materials: { [CRYPT_SHARD]: DAILY_CRYPT_SHARDS }, note: `today's crypt day ${daily.day} ${daily.twist}` }, at);
  if (!paid) return { state, shards: 0 };
  const p = paid.player;
  return { state: { ...paid, player: { ...p, dailyCrypt: { day: daily.day, clears: (p.dailyCrypt?.clears ?? 0) + 1 } } }, shards: DAILY_CRYPT_SHARDS };
}

/** One step of the crypt shard decor ladder (recipes.json rows whose inputs hold crypt shards). */
export interface ShardDecorStep {
  recipeId: string;
  typeId: string;
  shards: number;
}

/** The fixed decor ladder, cheapest first. */
export function shardDecorLadder(): ShardDecorStep[] {
  return RECIPES.filter((r) => (r.inputs[CRYPT_SHARD] ?? 0) > 0)
    .map((r) => ({ recipeId: r.id, typeId: r.makes, shards: r.inputs[CRYPT_SHARD]! }))
    .sort((a, b) => a.shards - b.shards);
}

/** What the crypt door shows about today's run. */
export interface DailyCryptView {
  enabled: boolean;
  day: number;
  /** ms until the next UTC day (the next twist). */
  msLeft: number;
  twist: DailyTwist;
  /** Today's shards were earned already (the run can still be played, it pays nothing extra). */
  claimed: boolean;
  /** Shards a first clear gives. */
  reward: number;
  /** Shards in the bag. */
  shards: number;
  ladder: ShardDecorStep[];
}

/** The words of the crypt door's Today's crypt card: the twist, the reward line, the shard ladder line and the time to the next twist. */
export function dailyCryptLines(v: DailyCryptView): { title: string; twist: string; reward: string; ladder: string; next: string } {
  const hours = Math.max(1, Math.ceil(v.msLeft / 3_600_000));
  const nextStep = v.ladder.find((l) => l.shards > v.shards);
  const shardWord = (n: number): string => `${n} crypt shard${n === 1 ? '' : 's'}`;
  return {
    title: `Today's crypt: ${v.twist.name}`,
    twist: v.twist.line,
    reward: v.claimed ? "Today's shard is yours. You can still run it for the loot." : `First clear today: ${shardWord(v.reward)}. Same floors for everyone.`,
    ladder: nextStep ? `You have ${shardWord(v.shards)}. ${getFurnitureType(nextStep.typeId).name} at ${nextStep.shards}.` : `You have ${shardWord(v.shards)}. Every shard piece is open to you.`,
    next: hours === 1 ? 'A new twist in under an hour.' : `A new twist in ${hours} hours.`,
  };
}

export function dailyCryptView(p: Pick<Player, 'dailyCrypt' | 'materials'>, at: number): DailyCryptView {
  const day = dailyCryptDay(at);
  return {
    enabled: DAILY_CRYPT_ENABLED,
    day,
    msLeft: (day + 1) * 86_400_000 - at,
    twist: dailyTwist(day),
    claimed: dailyClaimed(p, day),
    reward: DAILY_CRYPT_SHARDS,
    shards: p.materials[CRYPT_SHARD] ?? 0,
    ladder: shardDecorLadder(),
  };
}
