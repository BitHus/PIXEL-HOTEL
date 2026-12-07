// RT2 TODAY'S CRYPT: the twists (shared/data/dailyTwists.json), the daily day and seed, and how a twist changes a floor. Pure, no game
// state (run.ts and step.ts import this; the shard rules are in dailyRun.ts).

import twistData from '../../data/dailyTwists.json';
import { DAILY_CRYPT_SALT } from '../config/dailyCrypt.ts';
import { ENEMIES } from '../config/dungeon.ts';
import { makeEnemy, type FloorPlan } from './layoutCommon.ts';
import type { Chest, DungeonRun, Enemy } from './run.ts';

export interface DailyTwist {
  id: string;
  name: string;
  /** The one line shown at the door. */
  line: string;
  /** Every Nth slime (the Nth, 2Nth, ...) becomes a bat. */
  batEvery?: number;
  /** This many wooden chests per floor wake as a mimic (the last ones in the list; mimics already there count). */
  mimics?: number;
  /** Extra loot rolls per opened chest (items only; gems and gold stay as they are). */
  extraChestRolls?: number;
  /** The rendering dims the floor (no rule changes). */
  dark?: boolean;
}

export const DAILY_TWISTS: readonly DailyTwist[] = twistData as DailyTwist[];

export function getDailyTwist(id: string): DailyTwist | null {
  return DAILY_TWISTS.find((t) => t.id === id) ?? null;
}

/** The UTC day number of a time (ms). */
export function dailyCryptDay(at: number): number {
  return Math.floor(at / 86_400_000);
}

/** A 32-bit integer hash of a day (stable on every machine). */
function hashDay(day: number, salt: number): number {
  let h = (Math.imul(day | 0, 0x9e3779b1) ^ salt) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

/** That day's seed: the same for every player, in 1 .. 2^31 - 1 (like a random run's seed). */
export function dailyCryptSeed(day: number): number {
  return (hashDay(day, DAILY_CRYPT_SALT) % (2 ** 31 - 2)) + 1;
}

/** That day's twist (the same for every player). */
export function dailyTwist(day: number): DailyTwist {
  return DAILY_TWISTS[hashDay(day, DAILY_CRYPT_SALT ^ 0x7715) % DAILY_TWISTS.length]!;
}

/** A floor with the twist applied (a copy; the plan given is not changed). `floor` = the 1-based floor number (enemy hp scale). */
export function applyTwist(plan: FloorPlan, twist: DailyTwist, floor: number): FloorPlan {
  let enemies = plan.enemies;
  const every = twist.batEvery ?? 0;
  if (every > 0) {
    let slimes = 0;
    enemies = enemies.map((e) => {
      if (e.kind !== 'slime' || e.mimic) return e;
      slimes++;
      return slimes % every === 0 ? makeEnemy(e.id, 'bat', floor, e.x, e.y) : e;
    });
  }
  let chests = plan.chests;
  if ((twist.mimics ?? 0) > 0) {
    let want = Math.max(0, twist.mimics! - chests.filter((c) => c.mimic).length);
    chests = [...chests]
      .reverse()
      .map((c) => {
        if (want <= 0 || c.kind !== 'wooden' || c.mimic) return c;
        want--;
        return { ...c, mimic: true };
      })
      .reverse();
  }
  return enemies === plan.enemies && chests === plan.chests ? plan : { ...plan, enemies, chests };
}

/** The twist a run carries (null for a random run or an unknown id). */
export function runTwist(run: Pick<DungeonRun, 'daily'>): DailyTwist | null {
  return run.daily ? getDailyTwist(run.daily.twist) : null;
}

/** Extra loot rolls for each opened chest of this run (0 for a random run). */
export function extraChestRolls(run: Pick<DungeonRun, 'daily'>): number {
  return runTwist(run)?.extraChestRolls ?? 0;
}

/** BALANCE GATE: how dangerous a floor is: the sum over enemies (and mimic chests, which fight as skeletons) of hp x average damage per second. */
export function floorThreat(plan: { enemies: readonly Enemy[]; chests: readonly Chest[] }): number {
  const of = (kind: keyof typeof ENEMIES, hp: number): number => {
    const s = ENEMIES[kind];
    return (hp * ((s.hitMin + s.hitMax) / 2) * 1000) / s.attackEveryMs;
  };
  let sum = 0;
  for (const e of plan.enemies) sum += of(e.kind, e.maxHp);
  for (const c of plan.chests) if (c.mimic) sum += of('skeleton', ENEMIES.skeleton.hp);
  return sum;
}
