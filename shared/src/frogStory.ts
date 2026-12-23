// THE FROG'S STORY (owner 22 Dec: the first steps become a storyline with the frog; 23 Dec chapter 1). Pure: which talk is due now. The words
// are data (shared/data/frogStory.json), the steps stay in guideV2.json; what was told lives in the guide's own state (GuideV2State.told, on
// the device, no SAVE bump), so a new game, a replay and an account reset start the story over together with the steps.
import data from '../data/frogStory.json';

export interface FrogBeat {
  id: string;
  /** 'start' | 'now:<step id>' | 'done:<step id>' (guideV2.json). */
  when: string;
  lines: readonly string[];
}
export interface FrogChapter {
  id: number;
  title: string;
  /** The guide step that ends the chapter. */
  lastStep: string;
  beats: readonly FrogBeat[];
}

export const FROG_NAME: string = data.speaker;
export const FROG_CHAPTERS: readonly FrogChapter[] = data.chapters;
export const FROG_BEATS: readonly FrogBeat[] = FROG_CHAPTERS.flatMap((c) => c.beats);
export const FROG_BEAT_IDS: readonly string[] = FROG_BEATS.map((b) => b.id);
export const FROG_RETELL: readonly string[] = data.retell;
export const FROG_MUTTERS: readonly string[] = data.mutters;
/** A line has at most this many words, a talk at most this many lines. */
export const FROG_LINE_MAX_WORDS = 16;
export const FROG_TALK_MAX_LINES = 3;

/** What the guide says now: the step on the card and the steps done, both ids of `order` (the steps in path order). */
export interface FrogNow {
  current: string | null;
  done: readonly string[];
  order: readonly string[];
}

function met(when: string, n: FrogNow): boolean {
  if (when === 'start') return n.current === n.order[0];
  const [kind, step = ''] = when.split(':');
  if (kind === 'now') return n.current === step;
  // A step done out of turn (a guest served before the hearth burns) waits until the earlier step is behind the player.
  return n.done.includes(step) && (n.current === null || n.order.indexOf(n.current) > n.order.indexOf(step));
}

/** The one talk that is due: the newest whose moment is here and that lies after everything told. Older ones are passed over, never queued. */
export function frogBeatDue(told: readonly string[], n: FrogNow): FrogBeat | null {
  const last = Math.max(-1, ...told.map((id) => FROG_BEAT_IDS.indexOf(id)));
  return FROG_BEATS.filter((b, i) => i > last && met(b.when, n)).at(-1) ?? null;
}

/** 23 DEC: a talk that asks for the step on the card ('now:') is over once that step is done or skipped (`past`): 'wake the ember' is not said to a burning fire. */
export function frogBeatOver(beatId: string, past: readonly string[]): boolean {
  const [kind, step = ''] = (FROG_BEATS.find((b) => b.id === beatId)?.when ?? '').split(':');
  return kind === 'now' && past.includes(step);
}

/** The chapter a talk belongs to. */
export function frogChapterOf(beatId: string): FrogChapter | null {
  return FROG_CHAPTERS.find((c) => c.beats.some((b) => b.id === beatId)) ?? null;
}

/** The frog by the hearth after the first steps: his story once, then one mutter per tap, in turn. */
export function frogChat(taps: number): readonly string[] {
  return taps <= 0 ? FROG_RETELL : [FROG_MUTTERS[(taps - 1) % FROG_MUTTERS.length]!];
}
