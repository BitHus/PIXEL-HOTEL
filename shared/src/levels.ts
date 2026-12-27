// XP and levels (brief section 10). Thresholds are data in shared/data/levels.json: totalXp[i] is
// the total xp needed for level i + 1. Xp counts the moment an enemy dies and is never taken
// away, so a failed run still levels the player.

import levelData from '../data/levels.json';
import { ATTACK_PER_EVEN_LEVEL, HP_PER_LEVEL, HP_PER_LEVEL_LATE, LEVEL_SLOW_FROM, LEVEL_STATS_FULL_UNTIL, LEVELS_PER_SLOW_STEP, PLAYER_BASE_HP } from './config.ts';

export const MAX_LEVEL: number = levelData.maxLevel;
export const LEVEL_TOTAL_XP: readonly number[] = levelData.totalXp;

/** The level for a total amount of xp (1 to MAX_LEVEL). */
export function levelForXp(xp: number): number {
  let level = 1;
  for (let l = 2; l <= MAX_LEVEL; l++) if (xp >= (LEVEL_TOTAL_XP[l - 1] ?? Infinity)) level = l;
  return level;
}

/** Adds xp; returns the player with the new xp and level (the level never goes above MAX_LEVEL). */
export function addXp<P extends { xp: number; level: number }>(player: P, amount: number): P {
  const xp = player.xp + Math.max(0, Math.floor(amount));
  return { ...player, xp, level: Math.max(player.level, levelForXp(xp)) };
}

/** Total xp needed for the next level, or null at the top level. */
export function xpForNextLevel(level: number): number | null {
  return level >= MAX_LEVEL ? null : (LEVEL_TOTAL_XP[level] ?? null);
}

/** The level as hp and skill points count it: past LEVEL_SLOW_FROM one step per LEVELS_PER_SLOW_STEP levels. */
export function slowedLevel(level: number): number {
  return level <= LEVEL_SLOW_FROM ? level : LEVEL_SLOW_FROM + Math.floor((level - LEVEL_SLOW_FROM) / LEVELS_PER_SLOW_STEP);
}

/** Max hp at a level: +HP_PER_LEVEL for every level after 1 up to LEVEL_STATS_FULL_UNTIL, then +HP_PER_LEVEL_LATE per level (SK-2), past LEVEL_SLOW_FROM only per LEVELS_PER_SLOW_STEP levels. */
export function maxHpAt(level: number): number {
  const full = Math.min(level, LEVEL_STATS_FULL_UNTIL);
  return PLAYER_BASE_HP + HP_PER_LEVEL * (full - 1) + HP_PER_LEVEL_LATE * Math.max(0, slowedLevel(level) - LEVEL_STATS_FULL_UNTIL);
}

/** Attack bonus at a level: +1 on every even level up to LEVEL_STATS_FULL_UNTIL, nothing after (added to both ends of the damage range). */
export function attackBonusAt(level: number): number {
  return ATTACK_PER_EVEN_LEVEL * Math.floor(Math.min(level, LEVEL_STATS_FULL_UNTIL) / 2);
}
