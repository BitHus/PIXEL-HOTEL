// N1 LAST ROUND, the pure part (no DOM, the clock is passed in). An opt-in 90 second rush the player starts at the bar: while it runs the
// game's OWN orders, pours, prices and tips go on exactly as always (the drink a guest wants is a rule, so nothing is re-labelled); this
// only COUNTS what happens (guests served, perfect pours in a row) and ends with the room raising mugs and a calm card.
// It cannot be failed, pays nothing and changes no rule. The bests are device values (ideasFlags.ts IDEAS_KEY).
import type { IdeasBests } from './ideasFlags.ts';

/** How long a round lasts (ms). */
export const ROUND_MS = 90_000;
/** The room rests this long after a round before the next can start (ms). */
export const ROUND_REST_MS = 180_000;
/** "The room is busy": at least this many guests are in the tavern. */
export const ROUND_MIN_GUESTS = 2;
/** The house claps along at these streaks of perfect pours (and every 5 after the last). */
export const ROUND_CLAP_AT = [3, 5, 8];

export interface RoundState {
  startedAt: number;
  served: number;
  pours: number;
  perfects: number;
  streak: number;
  bestStreak: number;
}

export type RoundRefusal = 'running' | 'rest' | 'quiet';

/** May a round start now? `lastEndAt` null = none yet this session. */
export function roundCanStart(guests: number, nowMs: number, lastEndAt: number | null, running: boolean): { ok: true } | { ok: false; reason: RoundRefusal; restMs: number } {
  if (running) return { ok: false, reason: 'running', restMs: 0 };
  const rest = lastEndAt === null ? 0 : Math.max(0, ROUND_REST_MS - Math.max(0, nowMs - lastEndAt));
  if (rest > 0) return { ok: false, reason: 'rest', restMs: rest };
  if (guests < ROUND_MIN_GUESTS) return { ok: false, reason: 'quiet', restMs: 0 };
  return { ok: true };
}

export function newRound(nowMs: number): RoundState {
  return { startedAt: nowMs, served: 0, pours: 0, perfects: 0, streak: 0, bestStreak: 0 };
}

export function roundLeftMs(s: RoundState, nowMs: number): number {
  return Math.max(0, ROUND_MS - Math.max(0, nowMs - s.startedAt));
}

export function roundOver(s: RoundState, nowMs: number): boolean {
  return roundLeftMs(s, nowMs) === 0;
}

/** A pour was released: a perfect one grows the streak, any other quietly starts it again (nothing is lost but the count). */
export function roundPour(s: RoundState, grade: 'under' | 'perfect' | 'over'): RoundState {
  const streak = grade === 'perfect' ? s.streak + 1 : 0;
  return { ...s, pours: s.pours + 1, perfects: s.perfects + (grade === 'perfect' ? 1 : 0), streak, bestStreak: Math.max(s.bestStreak, streak) };
}

/** A guest got their order. */
export function roundServed(s: RoundState): RoundState {
  return { ...s, served: s.served + 1 };
}

/** Does the house clap at this streak? (3, 5, 8, then every 5: 13, 18 ...) */
export function roundClaps(streak: number): boolean {
  if (ROUND_CLAP_AT.includes(streak)) return true;
  const last = ROUND_CLAP_AT[ROUND_CLAP_AT.length - 1]!;
  return streak > last && (streak - last) % 5 === 0;
}

/** '1:05' */
export function roundClock(leftMs: number): string {
  const s = Math.ceil(Math.max(0, leftMs) / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** The chip's words while the round runs. */
export function roundChipText(s: RoundState, nowMs: number): { clock: string; served: string; streak: string } {
  return { clock: roundClock(roundLeftMs(s, nowMs)), served: `Served ${s.served}`, streak: s.streak >= 2 ? `Streak ${s.streak}` : '' };
}

export interface RoundSummary {
  title: string;
  /** One calm sentence about the round. */
  line: string;
  rows: [string, string][];
  /** The bests after this round. */
  bests: IdeasBests;
  newBest: boolean;
}

const guestsWord = (n: number): string => `${n} ${n === 1 ? 'guest' : 'guests'}`;

/** The card at the end: served N, best streak, the device bests. Never a grade, never a "failed". */
export function roundSummary(s: RoundState, before: IdeasBests): RoundSummary {
  const bests: IdeasBests = { roundStreak: Math.max(before.roundStreak, s.bestStreak), roundServed: Math.max(before.roundServed, s.served) };
  const newBest = (s.bestStreak > before.roundStreak && s.bestStreak > 0) || (s.served > before.roundServed && s.served > 0);
  const line =
    s.served === 0 ? 'A quiet round. The house enjoyed the company.'
    : newBest ? `The whole room raises a mug to you: ${guestsWord(s.served)} served, a new best.`
    : `The whole room raises a mug to you: ${guestsWord(s.served)} served.`;
  return {
    title: 'Last Round',
    line,
    rows: [
      ['Served', String(s.served)],
      ['Perfect pours', String(s.perfects)],
      ['Best streak', String(s.bestStreak)],
      ['Your bests', `${bests.roundServed} served, streak ${bests.roundStreak}`],
    ],
    bests,
    newBest,
  };
}

/** The row's line in the bar's Menu panel. */
export function roundRowLine(can: ReturnType<typeof roundCanStart>, bests: IdeasBests, leftMs: number): string {
  if (!can.ok && can.reason === 'running') return `The round is on: ${roundClock(leftMs)} left.`;
  if (!can.ok && can.reason === 'rest') return `The room rests for ${Math.ceil(can.restMs / 60_000)} min.`;
  if (!can.ok) return `For a busy room: come back when ${ROUND_MIN_GUESTS} guests or more are in.`;
  const best = bests.roundServed > 0 ? ` Best: ${bests.roundServed} served, streak ${bests.roundStreak}.` : '';
  return `90 seconds of pouring in a row, just for fun: no extra coins, nothing to lose.${best}`;
}
