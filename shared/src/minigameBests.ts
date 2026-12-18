// FUN 19 Dec: MINIGAME BESTS (PLAN-FUN-MINIGAMES 2.5 DARTS 2.0 'a weekly best' + F3 'your bests'). Score only: an all-time best and a
// best of THIS WEEK (weeks start Monday 00:00 UTC, the same clock as the weekly cravings: cravings.ts weekIndexOf). No rewards, no
// GameState: the client keeps the numbers in device prefs. Pure; the time is passed in.
import { weekIndexOf } from './cravings.ts';

/** The highest best kept (a stored number above it is cut down). */
export const MINIGAME_BEST_MAX = 999;

/** A best of one week: the week index (cravings.ts weekIndexOf) and the best score in it. */
export interface WeeklyBest {
  week: number;
  best: number;
}

/** A score as a whole number from 0 to MINIGAME_BEST_MAX; anything not finite is 0. */
export function cleanScore(score: number): number {
  return Number.isFinite(score) ? Math.max(0, Math.min(MINIGAME_BEST_MAX, Math.floor(score))) : 0;
}

/** The best of the week `atMs` falls in: the stored best when it is from that week, else 0 (a new week starts empty). */
export function weekBestAt(rec: WeeklyBest | null, atMs: number): number {
  return rec && rec.week === weekIndexOf(atMs) ? cleanScore(rec.best) : 0;
}

export interface BestsAfter {
  allTime: number;
  week: WeeklyBest;
  /** The score beat the all-time best (a first score above 0 counts). */
  newAllTime: boolean;
  /** The score beat this week's best (and was above 0). */
  newWeek: boolean;
}

/** One round ended with `score` at `atMs`: the all-time best and this week's best after it. A score of 0 never sets a best. */
export function recordBests(allTime: number, week: WeeklyBest | null, score: number, atMs: number): BestsAfter {
  const s = cleanScore(score);
  const all = cleanScore(allTime);
  const wk = weekBestAt(week, atMs);
  const newAllTime = s > all;
  const newWeek = s > wk;
  return { allTime: newAllTime ? s : all, week: { week: weekIndexOf(atMs), best: newWeek ? s : wk }, newAllTime, newWeek };
}

/** The darts card's chalk line: the best this week and of all time. */
export function dartsBestLine(allTime: number, weekBest: number): string {
  if (allTime <= 0) return 'No round thrown yet. Three darts, the total counts.';
  return `This week: ${weekBest > 0 ? `${weekBest} points` : 'no round yet'}. Best ever: ${allTime} points.`;
}

/** The darts card's end line for a round: a new best is said once (all-time wins over the week). */
export function dartsEndLine(total: number, after: BestsAfter): string {
  if (after.newAllTime) return `Round over: ${total} points. A new best ever!`;
  if (after.newWeek) return `Round over: ${total} points. Best of the week!`;
  return `Round over: ${total} points. This week's best is ${after.week.best}.`;
}
