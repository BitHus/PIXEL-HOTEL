// FRAWG'S TOUR (owner 2 Jan: the frog takes a new player along all sides of the game). Pure: which place is next and what he says there.
// The data is `tour` in shared/data/guideV2.json. It follows the first steps (guideV2.ts), which already teach the bar, the garden, the
// kitchen and the town; those count here (credit). The state lives on the device beside the guide's (no SAVE bump): a player from before
// has none, so nobody is pulled into it; he starts it himself (tryNext3d.ts, or a tap on the frog).
// Never stuck: every step can be skipped, the tour can wait ('Later'), a step behind a level never holds up the rest, and a step counts
// whenever its event happens, also out of turn.
import guideV2Data from '../data/guideV2.json';
import { FROG_TOUR_FISH_TRIES } from './config/guideV2.ts';

export const TOUR_PLACES = ['any', 'tavern', 'garden', 'square', 'room', 'world', 'park', 'crypt', 'mine', 'cellar'] as const;
export type TourPlace = (typeof TOUR_PLACES)[number];

export interface TourStep {
  id: string;
  place: TourPlace;
  /** Said while you are elsewhere (the card has a button that takes you there); '' for a step at 'any'. */
  go: string;
  /** Said on the spot; '' for a run (the card stays out of it). */
  line: string;
  event: string;
  /** The first step (guideV2.json) that taught this already. */
  credit?: string;
  /** Waits for this player level. */
  level?: number;
  /** Tour steps that come first. */
  needs?: readonly string[];
  /** Said once it is done. */
  after?: string;
  /** The line after FROG_TOUR_FISH_TRIES misses. */
  help?: string;
}

export const TOUR_STEPS: readonly TourStep[] = guideV2Data.tour.steps as readonly TourStep[];
export const TOUR_INTRO: string = guideV2Data.tour.intro;
export const TOUR_END: readonly string[] = guideV2Data.tour.end;
const IDS = TOUR_STEPS.map((s) => s.id);

export interface TourState {
  /** False = put aside ('Later') or over. */
  on: boolean;
  /** The question at the start was answered. */
  greeted: boolean;
  done: string[];
  skipped: string[];
  /** The block for the placing step was given (once per tour). */
  gave?: true;
  /** He said his last words; a step that still waited for a level comes back by itself. */
  ended?: true;
}

/** The tour after the first steps: what those taught (done, or skipped by choice) is not asked again. */
export function tourAfterGuide(resolved: readonly string[]): TourState {
  return { on: true, greeted: false, done: TOUR_STEPS.filter((s) => s.credit !== undefined && resolved.includes(s.credit)).map((s) => s.id), skipped: [] };
}

/** The whole tour, for a player who asks for it. */
export function tourFresh(): TourState {
  return { on: true, greeted: false, done: [], skipped: [] };
}

const resolved = (s: TourState, id: string): boolean => s.done.includes(id) || s.skipped.includes(id);
const ready = (s: TourState, st: TourStep): boolean => !resolved(s, st.id) && (st.needs ?? []).every((n) => s.done.includes(n));

/** The step to do now; null when none is left at this level. */
export function tourStep(s: TourState, level: number): TourStep | null {
  return TOUR_STEPS.find((st) => ready(s, st) && level >= (st.level ?? 1)) ?? null;
}

/** Every step is done or skipped. */
export function tourOver(s: TourState): boolean {
  return IDS.every((id) => resolved(s, id));
}

/** Something is left to see (now, or at a higher level). */
export const tourOpen = (s: TourState | null): s is TourState => s !== null && !tourOver(s);

/** Something happened in the game: the steps it ticks (also while the tour waits). Same state when it ticks none. */
export function tourEvent(s: TourState, event: string): { state: TourState; ticked: TourStep[] } {
  const ticked = TOUR_STEPS.filter((st) => st.event === event && ready(s, st));
  if (ticked.length === 0) return { state: s, ticked };
  return { state: { ...s, done: IDS.filter((id) => s.done.includes(id) || ticked.some((t) => t.id === id)) }, ticked };
}

/** Skips a step and everything that needs it. */
export function tourSkip(s: TourState, id: string): TourState {
  if (!IDS.includes(id) || resolved(s, id)) return s;
  const gone = new Set([id]);
  for (const st of TOUR_STEPS) if ((st.needs ?? []).some((n) => gone.has(n))) gone.add(st.id);
  return { ...s, skipped: IDS.filter((k) => s.skipped.includes(k) || (gone.has(k) && !s.done.includes(k))) };
}

/** 'No thanks' at the start: the whole tour. */
export function tourSkipAll(s: TourState): TourState {
  return { ...s, on: false, greeted: true, ended: true, skipped: IDS.filter((id) => !s.done.includes(id)) };
}

export const tourLater = (s: TourState): TourState => ({ ...s, on: false });
export const tourResume = (s: TourState): TourState => ({ ...s, on: true, greeted: true });

export type TourCard =
  | { kind: 'intro'; line: string }
  | { kind: 'step'; step: TourStep; line: string; /** The card offers to take you there. */ go: boolean }
  | { kind: 'end'; lines: readonly string[] };

/** What he says now, `at` = where the player stands (null = between places); null = nothing. */
export function tourCard(s: TourState | null, level: number, at: TourPlace | null, misses = 0): TourCard | null {
  if (!s || !s.on) return null;
  if (!s.greeted) return { kind: 'intro', line: TOUR_INTRO };
  const step = tourStep(s, level);
  if (!step) return s.ended ? null : { kind: 'end', lines: TOUR_END };
  const go = step.place !== 'any' && step.place !== at;
  const line = go ? step.go : step.help && misses >= FROG_TOUR_FISH_TRIES ? step.help : step.line;
  return line === '' ? null : { kind: 'step', step, line, go };
}

/** The stored text back to a state; nothing stored or unreadable = null (never started). Unknown steps are dropped. */
export function parseTour(text: string | null): TourState | null {
  if (text === null) return null;
  try {
    const o = JSON.parse(text) as Record<string, unknown> | null;
    if (typeof o !== 'object' || o === null) return null;
    const list = (v: unknown): string[] => (Array.isArray(v) ? IDS.filter((id) => v.includes(id)) : []);
    return {
      on: o.on === true, greeted: o.greeted === true, done: list(o.done), skipped: list(o.skipped),
      ...(o.gave === true ? { gave: true as const } : {}), ...(o.ended === true ? { ended: true as const } : {}),
    };
  } catch {
    return null;
  }
}
