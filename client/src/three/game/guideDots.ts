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

/** The folded pill's 2 to 3 words per step (the card line is up to 8 words). */
const SHORT: Readonly<Record<string, string>> = {
  walk: 'Walk around',
  turn: 'Turn the view',
  land_walk: 'To your land',
  punch: 'Punch a block',
  pickup_place: 'Pick it up',
  first_seed: 'Find a seed',
  plant_dirt: 'Plant the seed',
  plant_turnip: 'Plant turnips',
  harvest_land: 'Harvest a crop',
  stone_seed: 'Punch stone',
  splice_first: 'Splice seeds',
  harvest_clay: 'Harvest clay',
  splice_rich_soil: 'Splice seeds',
  splice_turnip: 'Splice seeds',
  splice_sapling: 'Splice seeds',
  splice_planks: 'Splice seeds',
  enter_tavern: 'Enter the tavern',
  pour: 'Pour ale',
  brew: 'Brew ale',
  collect_brew: 'Tap the barrel',
  load_tap: 'Load the tap',
  cook: 'Cook a dish',
  fishing: 'Catch a fish',
  home: 'Build a home',
  spend_gems: 'Buy a piece',
  decorate: 'Decorate',
  square: 'To the square',
  cellar: 'Dig the cellar',
  mine_shaft: 'Visit the mine',
  crypt: 'Visit the crypt',
  quests: 'Open Quests',
  board: 'Read the board',
  craving: 'Weekly craving',
  land: 'Buy land',
};

/** Words a pill never ends on ('Walk to your' reads cut off). */
const FILLER = new Set(['to', 'the', 'your', 'a', 'an', 'at', 'on', 'of', 'and', 'for', 'in']);

/** 2 to 3 words for the folded pill; an unknown step uses the first three words of its line. */
export function guideShort(stepId: string | null, line: string): string {
  if (stepId && SHORT[stepId]) return SHORT[stepId];
  // FIRST HOUR 18 DEC: 'Go out' (the first words of the garden door line) read like a pantry door: the pill names where it leads.
  if (/\bgarden door\b/i.test(line)) return 'To your land';
  if (/\btavern\b/i.test(line) && /\b(walk|go|door|enter)\b/i.test(line)) return 'To the tavern';
  const words = line.split(/\s+/).filter(Boolean).slice(0, 3).map((w) => w.replace(/[:,.!]$/, ''));
  while (words.length > 1 && FILLER.has((words[words.length - 1] ?? '').toLowerCase())) words.pop();
  return words.join(' ') || 'Guide';
}
