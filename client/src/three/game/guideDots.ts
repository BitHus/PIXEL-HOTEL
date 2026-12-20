// LF6 GUIDE LINE (review 4 Dec #8): the guide card shows STEP DOTS (o o o) for the current chapter, never a percent (a "0%" read as a
// score of zero), and the folded card is a pill of 2 to 3 words. Display only: which steps are done comes from shared guideV2 (pure).
import { GUIDE_V2_STEPS, guideV2Resolved, type GuideV2State } from '@pixel-hotel/shared';

/** Steps per chapter of dots (23 shown steps = 5 chapters; a row of 5 dots reads at a glance). */
export const GUIDE_DOTS_PER_CHAPTER = 5;

export type GuideDot = 'done' | 'now' | 'todo';

export interface GuideDots {
  dots: GuideDot[];
  /** 1-based place of the step in its chapter (for "Step 2 of 5"). */
  step: number;
  of: number;
}

/** The dots of the chapter that holds the first open step (`curId` = the step on the card, marked 'now' when it is in that chapter). */
export function guideDots(s: GuideV2State, curId: string | null): GuideDots {
  const shown = GUIDE_V2_STEPS.filter((st) => st.available !== false && st.movedTo === undefined);
  const done = (id: string): boolean => s.legacyDone || guideV2Resolved(s, id);
  const first = shown.findIndex((st) => !done(st.id));
  const at = first < 0 ? Math.max(0, shown.length - 1) : first;
  const start = Math.floor(at / GUIDE_DOTS_PER_CHAPTER) * GUIDE_DOTS_PER_CHAPTER;
  const chapter = shown.slice(start, start + GUIDE_DOTS_PER_CHAPTER);
  const dots = chapter.map((st): GuideDot => (done(st.id) ? 'done' : st.id === curId ? 'now' : 'todo'));
  if (first >= 0 && !dots.includes('now')) dots[at - start] = 'now';
  return { dots, step: at - start + 1, of: chapter.length };
}

/** A tavern step while the player is away from the tavern rooms (land, square, lake, a run): the card and the pill say this. */
export const GO_TAVERN_LINE = 'Go back to your tavern';

/**
 * FIRST MINUTES 20 DEC (tester clarity 20 Dec #7: the pill's 2-word labels 'Open bag', 'To your land', 'To the hatch', 'Punch a block'
 * were too short to follow): the folded pill says the same short full sentence as the card (what to do and with which control, at most
 * 8 words; guideV2.json and the override lines). One sentence, one source: the pill and the card never disagree.
 */
export function pillLine(goTavern: boolean, line: string): string {
  return goTavern ? GO_TAVERN_LINE : line.trim() || 'Guide';
}
