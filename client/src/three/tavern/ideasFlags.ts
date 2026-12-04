// LF19 NEW IDEAS, FIRST SLICES (docs/REVIEW-LOOK-FEEL-4DEC.md (c) N1, N3, N5): the three small flags and the ONE kill switch. Look only:
// nothing here or in the ideas* files calls a paying GameAPI method, touches gems, gold, items, renown or the save.
// `?ideas=0` (or off / false) turns all three off; `?ideas=toast,lantern` keeps only the named ones (toast / round / lantern), for testers.

/** N3 THE TOAST BUTTON ('Cheers'). */
export const IDEA_TOAST_ON = true;
/** N1 LAST ROUND (the opt-in 90 second rush). */
export const IDEA_ROUND_ON = true;
/** N5 THE LANTERN WALK. */
export const IDEA_LANTERN_ON = true;

export type IdeaKey = 'toast' | 'round' | 'lantern';
const DEFAULTS: Readonly<Record<IdeaKey, boolean>> = { toast: IDEA_TOAST_ON, round: IDEA_ROUND_ON, lantern: IDEA_LANTERN_ON };
const OFF_WORDS = ['0', 'off', 'false', 'no'];

/** Which ideas run, from the page's query string (location.search). */
export function ideasOn(search: string, defaults: Readonly<Record<IdeaKey, boolean>> = DEFAULTS): Record<IdeaKey, boolean> {
  const raw = new URLSearchParams(search).get('ideas');
  if (raw === null || raw.trim() === '') return { ...defaults };
  const v = raw.trim().toLowerCase();
  if (OFF_WORDS.includes(v)) return { toast: false, round: false, lantern: false };
  const named = v.split(',').map((s) => s.trim());
  // An unknown word (ideas=1, ideas=on) names nothing: the defaults stay.
  if (!named.some((n) => n === 'toast' || n === 'round' || n === 'lantern')) return { ...defaults };
  return { toast: defaults.toast && named.includes('toast'), round: defaults.round && named.includes('round'), lantern: defaults.lantern && named.includes('lantern') };
}

/** The device key of the ideas' own small bests (through SaveStorage; never the GameState). */
export const IDEAS_KEY = 'pb_ideas_v1';

export interface IdeasBests {
  /** LAST ROUND: the best streak of perfect pours in one round. */
  roundStreak: number;
  /** LAST ROUND: the most guests served in one round. */
  roundServed: number;
}

const whole = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);

/** Reads the stored bests; anything missing or broken is 0. */
export function parseIdeasBests(text: string | null): IdeasBests {
  let o: Record<string, unknown> = {};
  try {
    const raw: unknown = text === null ? null : JSON.parse(text);
    if (typeof raw === 'object' && raw !== null) o = raw as Record<string, unknown>;
  } catch {
    /* broken text: zeros */
  }
  return { roundStreak: whole(o.roundStreak), roundServed: whole(o.roundServed) };
}
