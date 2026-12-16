import { NIGHT_LAST_ROUND_MS, NIGHT_MS } from './config.ts';

/** Personal challenge for one tavern night. The caller supplies time since opening. */
export const RUSH_MS = 90_000;
export const RUSH_TARGET = 3;

export type TavernRush = { served: number; finishedMs: number | null };

export function newTavernRush(): TavernRush {
  return { served: 0, finishedMs: null };
}

/** Call once per served order. Both opening and the deadline count. */
export function rushServe(state: TavernRush, elapsedMs: number): TavernRush {
  if (state.finishedMs !== null || !Number.isFinite(elapsedMs) || elapsedMs < 0 || elapsedMs > RUSH_MS) return state;
  const served = state.served + 1;
  return { served, finishedMs: served === RUSH_TARGET ? elapsedMs : null };
}

/** A replay keeps the opening result. All times use the same running tavern clock. */
export interface RushRound {
  startMs: number;
  attempt: TavernRush;
  opening: TavernRush | null;
  bestMs: number | null;
}

export function openingRush(): RushRound {
  return { startMs: 0, attempt: newTavernRush(), opening: null, bestMs: null };
}

export function serveRushRound(round: RushRound, nightMs: number): RushRound {
  const attempt = rushServe(round.attempt, nightMs - round.startMs);
  if (attempt === round.attempt) return round;
  const time = attempt.finishedMs;
  return { ...round, attempt, bestMs: time === null ? round.bestMs : Math.min(time, round.bestMs ?? time) };
}

/** Give each attempt its full 90 seconds before last round stops new arrivals. */
export function canReplayRush(round: RushRound, nightMs: number): boolean {
  return nightMs >= round.startMs && nightMs + RUSH_MS <= NIGHT_MS - NIGHT_LAST_ROUND_MS
    && (round.attempt.finishedMs !== null || nightMs - round.startMs > RUSH_MS);
}

export function replayRush(round: RushRound, nightMs: number): RushRound {
  if (!canReplayRush(round, nightMs)) return round;
  return { startMs: nightMs, attempt: newTavernRush(), opening: round.opening ?? round.attempt, bestMs: round.bestMs };
}
