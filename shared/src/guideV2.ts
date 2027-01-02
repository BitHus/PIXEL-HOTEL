// GUIDE V2 (C1): the 26-step 0-100 tutorial of PLAN-ONE-WORLD 3, data in shared/data/guideV2.json. Pure: the client keeps the state (device storage next to the
// old first-ten state; NOT in the save, so no SAVE_VERSION bump) and feeds game events. The old guide.json / firstTen.ts keep working untouched.
// Flow: the first GUIDE_V2_FORCED_STEPS steps are FORCED (one at a time, in order, each skippable; W8: only the walk); then the path is FREE ORDER: a step can be done now when every step it `needs` is
// done or skipped. A step ticks when its game `event` happens, never on a button. A step with
// `available: false` cannot be done in the game yet: hidden, never blocking.
// W8 "YOUR LAND" (4 Dec): land_walk, punch, pickup_place, first_seed, plant_dirt, harvest_land are one free chapter on the real land (the realm),
// after the first pour and the first dish. FH-B (15 Dec): the chapter is back as GUIDE_LAND_STEPS (out the garden door, plant turnips, punch,
// harvest) and fills the brew wait: it needs the brew; the steps are listed in play order. build_tavern is DELETED: a stored state that names it (or any id the data no longer has) just loses that id.
import guideV2Data from '../data/guideV2.json';
import {
  GUIDE_COLLECT_STEP,
  GUIDE_HEARTH_STEP,
  GUIDE_LAND_STEPS,
  GUIDE_LOAD_STEP,
  GUIDE_V2_FORCED_STEPS,
  GUIDE_V2_NEXT_MAX,
  GUIDE_V2_PERCENT_MAX,
  GUIDE_V2_SEED_STEP,
  GUIDE_V2_TEXT_MAX_WORDS,
  GUIDE_TURN_FAIR_MS,
  GUIDE_TURN_LAPSE_MS,
  GUIDE_TURN_RAD,
  GUIDE_TURN_STEP,
  GUIDE_V2_VETERAN_LEVEL,
} from './config.ts';
import type { FirstTenState } from './firstTen.ts';
import { FROG_BEAT_IDS } from './frogStory.ts';
import { STAGE_IDS, type StageId } from './staging.ts';

/** Where a cut step's teaching went (GuideV2Step.movedTo): a staged thing's New card, or the square step. */
export const GUIDE_MOVED_TO: readonly string[] = [...STAGE_IDS, 'square'];

export type GuideV2Target =
  | { kind: 'block'; block: string }
  | { kind: 'cell'; where: string }
  | { kind: 'plot'; plot: string }
  | { kind: 'building'; building: string; object?: string }
  | { kind: 'hudButton'; button: string };

export const GUIDE_V2_TARGET_KINDS = ['block', 'cell', 'plot', 'building', 'hudButton'] as const;

export interface GuideV2Step {
  id: string;
  /** The card line, at most GUIDE_V2_TEXT_MAX_WORDS words. */
  text: string;
  target: GuideV2Target;
  /** True for the first GUIDE_V2_FORCED_STEPS steps only. */
  force: boolean;
  skippable: boolean;
  /** The cumulative milestone (0-100) once this step is done; the bar adds the gap to the step before. */
  percent: number;
  /** Gems paid when the step ticks (null = none; OWNER OPEN). */
  gift: number | null;
  /** The line of the hint button. */
  hint: string;
  /** What the frog says the very first time (fishing: at the first line in the water, any place); at most FROG_LINE_MAX_WORDS words. */
  say?: string;
  /** Step ids that must be done or skipped before this step can be done now. */
  needs: string[];
  /** The game event that ticks this step. */
  event: string;
  /** False = the 3D game cannot do this yet: hidden, never blocks, not in the bar, no gift. The data stays for later (default true). */
  available?: boolean;
  /**
   * GUIDE CUT (8 Dec, staging.ts): the step left the first-steps guide; its teaching lives on in the "New" card of this staged thing (a
   * StageId) or in the square step ('square'). Hidden like available false; the data stays.
   */
  movedTo?: string;
  /** An EVENT inside the step (owner 30 Nov: the thirsty traveller is inside step 5, not a step): while this step can be done now, `event` pays `gift` once. */
  bonus?: GuideV2Bonus;
}

export interface GuideV2Bonus {
  event: string;
  gift: number;
  /** The card line while the bonus is open (at most GUIDE_V2_TEXT_MAX_WORDS words). */
  text: string;
  hint: string;
  /** Step ids that carried this bonus before: a state paid under one of them is not paid again. */
  paidAs?: string[];
}

export interface GuideV2State {
  /** False = never shown, finished, or an old save whose tutorial is done. */
  active: boolean;
  /** An old save with the tutorial done or skipped: stays done (percent 100, never shown again). */
  legacyDone: boolean;
  /** Step ids ticked by their event. */
  done: string[];
  /** Step ids skipped (resolved and counted in the bar, but no gift). */
  skipped: string[];
  /** Step ids whose bonus event was paid already. */
  bonus: string[];
  /** Step ids whose gift a run before a replay paid already (never paid twice). */
  paid?: string[];
  /** TURN STEP (13 Dec): true = a run that knows the turn step. A stored run without it that is past the walk skips it (never shown to existing players). */
  turnStep?: true;
  /** FIRST HOUR A2 (13 Dec): true = a run that knows the barrel + tap steps. A stored run without it that is past the brew skips them. */
  barrelSteps?: true;
  /** FH-B LAND CHAPTER (15 Dec): true = a run that knows the land chapter during the brew wait. A stored run without it that is past the brew skips it. */
  landSteps?: true;
  /** STORY 23 DEC: true = a run that knows the frog's story and the hearth step. A stored run without it that is past the walk skips both. */
  story?: true;
  /** The talks of the story already told (frogStory.json beat ids). */
  told?: string[];
  /** LATER 2 JAN: the player put the guide aside (active is false then); resumeGuideV2 goes on where it stopped. */
  paused?: true;
}

export interface GuideV2Next {
  step: GuideV2Step;
  canDoNow: boolean;
}

export type GuideV2Phase = 'forced' | 'free' | 'off';

// ---------- data ----------

/** The problems of a step list (empty = valid). The data file is checked by the tests and again at load. */
export function validateGuideV2(raw: unknown): string[] {
  const err: string[] = [];
  if (!Array.isArray(raw) || raw.length === 0) return ['steps is not a list'];
  const seen = new Set<string>();
  const allIds = new Set(raw.map((x: Record<string, unknown>) => String(x?.id)));
  let lastPercent = 0;
  raw.forEach((s: Record<string, unknown>, i) => {
    const at = `step ${i + 1} (${String(s?.id)})`;
    if (typeof s !== 'object' || s === null) {
      err.push(`${at}: not an object`);
      return;
    }
    if (typeof s.id !== 'string' || s.id === '' || seen.has(s.id)) err.push(`${at}: id missing or duplicate`);
    if (typeof s.text !== 'string' || s.text.trim() === '') err.push(`${at}: text missing`);
    else if (s.text.trim().split(/\s+/).length > GUIDE_V2_TEXT_MAX_WORDS) err.push(`${at}: text over ${GUIDE_V2_TEXT_MAX_WORDS} words`);
    if (typeof s.hint !== 'string' || s.hint.trim() === '') err.push(`${at}: hint missing`);
    if (typeof s.event !== 'string' || s.event === '') err.push(`${at}: event missing`);
    const t = s.target as Record<string, unknown> | undefined;
    const need: Record<string, string> = { block: 'block', cell: 'where', plot: 'plot', building: 'building', hudButton: 'button' };
    if (!t || typeof t.kind !== 'string' || !(t.kind in need)) err.push(`${at}: bad target kind`);
    else {
      const key = need[t.kind] as string;
      if (typeof t[key] !== 'string' || t[key] === '') err.push(`${at}: target needs ${key}`);
    }
    const forced = i < GUIDE_V2_FORCED_STEPS;
    if (s.force !== forced) err.push(`${at}: force must be ${forced}`);
    if (s.available !== undefined && typeof s.available !== 'boolean') err.push(`${at}: available must be true or false`);
    if (s.movedTo !== undefined && !GUIDE_MOVED_TO.includes(s.movedTo as string)) err.push(`${at}: movedTo must be one of ${GUIDE_MOVED_TO.join(', ')}`);
    if (typeof s.skippable !== 'boolean') err.push(`${at}: skippable missing`);
    else if (forced && !s.skippable) err.push(`${at}: forced steps must be skippable`);
    if (typeof s.percent !== 'number' || s.percent <= lastPercent || s.percent > GUIDE_V2_PERCENT_MAX) err.push(`${at}: percent must rise and stay at most ${GUIDE_V2_PERCENT_MAX}`);
    else lastPercent = s.percent;
    if (s.gift !== null && !(typeof s.gift === 'number' && Number.isInteger(s.gift) && s.gift > 0)) err.push(`${at}: gift must be null or a positive whole number`);
    const b = s.bonus as Record<string, unknown> | undefined;
    if (b !== undefined) {
      if (typeof b.event !== 'string' || b.event === '') err.push(`${at}: bonus event missing`);
      if (!(typeof b.gift === 'number' && Number.isInteger(b.gift) && b.gift > 0)) err.push(`${at}: bonus gift must be a positive whole number`);
      if (typeof b.text !== 'string' || b.text.trim() === '' || b.text.trim().split(/\s+/).length > GUIDE_V2_TEXT_MAX_WORDS) err.push(`${at}: bonus text missing or over ${GUIDE_V2_TEXT_MAX_WORDS} words`);
      if (typeof b.hint !== 'string' || b.hint.trim() === '') err.push(`${at}: bonus hint missing`);
    }
    if (!Array.isArray(s.needs)) err.push(`${at}: needs missing`);
    else for (const n of s.needs) if (typeof n !== 'string' || n === s.id || !allIds.has(n)) err.push(`${at}: needs "${String(n)}" is not another step`);
    if (typeof s.id === 'string') seen.add(s.id);
  });
  if (lastPercent !== GUIDE_V2_PERCENT_MAX) err.push(`the last percent must be ${GUIDE_V2_PERCENT_MAX}`);
  return err;
}

/** Validates and returns the steps; throws on an invalid file (a data bug, caught by the tests). */
export function loadGuideV2(raw: unknown): readonly GuideV2Step[] {
  const errors = validateGuideV2(raw);
  if (errors.length > 0) throw new Error(`guideV2.json: ${errors.join('; ')}`);
  return raw as GuideV2Step[];
}

export const GUIDE_V2_STEPS: readonly GuideV2Step[] = loadGuideV2(guideV2Data.steps);
export const GUIDE_V2_STARTER_SEEDS: Readonly<Record<string, number>> = guideV2Data.starterSeeds;
export const GUIDE_V2_IDS: readonly string[] = GUIDE_V2_STEPS.map((s) => s.id);

export function guideV2Step(id: string): GuideV2Step | undefined {
  return GUIDE_V2_STEPS.find((s) => s.id === id);
}

// ---------- state ----------

export const GUIDE_V2_NEW: GuideV2State = { active: true, legacyDone: false, done: [], skipped: [], bonus: [], turnStep: true, barrelSteps: true, landSteps: true, story: true };
export const GUIDE_V2_OFF: GuideV2State = { active: false, legacyDone: false, done: [], skipped: [], bonus: [] };
export const GUIDE_V2_LEGACY_DONE: GuideV2State = { active: false, legacyDone: true, done: [], skipped: [], bonus: [] };

/**
 * Old-save mapping. The old first-ten state (guide.json) was finished or skipped (active false) = the new guide stays done (never shown, bar 100). An old tutorial
 * still running, or no old state at all (a new game), starts the new guide fresh.
 */
export function guideV2FromOld(old: FirstTenState | null): GuideV2State {
  if (old && !old.active) return { ...GUIDE_V2_LEGACY_DONE };
  return { ...GUIDE_V2_NEW, done: [], skipped: [], bonus: [] };
}

/**
 * TURN STEP (13 Dec): a stored run from before the turn step (no `turnStep` mark) that is past the walk has it skipped (no gift, never
 * shown); one still before the walk is a new run and gets the mark. A marked or inactive run is unchanged.
 */
export function withTurnStep(s: GuideV2State): GuideV2State {
  if (s.turnStep === true || !s.active) return s;
  if (!isResolved(s, 'walk')) return { ...s, turnStep: true };
  const skipped = isResolved(s, GUIDE_TURN_STEP) ? s.skipped : GUIDE_V2_IDS.filter((k) => k === GUIDE_TURN_STEP || s.skipped.includes(k));
  return { ...s, skipped, turnStep: true };
}

/** The barrel + tap steps (FIRST HOUR A2), in path order. */
export const GUIDE_BARREL_STEPS: readonly string[] = [GUIDE_COLLECT_STEP, GUIDE_LOAD_STEP];

/**
 * FIRST HOUR A2 (13 Dec): a stored run from before the barrel + tap steps (no `barrelSteps` mark) that is past the brew has them
 * skipped (no gift, never shown: existing players are not bothered); one still before the brew gets the mark and meets them.
 */
export function withBarrelSteps(s: GuideV2State): GuideV2State {
  if (s.barrelSteps === true || !s.active) return s;
  if (!isResolved(s, 'brew')) return { ...s, barrelSteps: true };
  const skipped = GUIDE_V2_IDS.filter((k) => s.skipped.includes(k) || (GUIDE_BARREL_STEPS.includes(k) && !isResolved(s, k)));
  return { ...s, skipped, barrelSteps: true };
}

/**
 * FH-B LAND CHAPTER (15 Dec): a stored run from before the land chapter (no `landSteps` mark) that is past the brew has its land steps
 * skipped (no gift, never shown: a player already back at the bar is not sent out again); one still before the brew gets the mark and
 * meets the chapter while the ale brews. A marked or inactive run is unchanged.
 */
export function withLandSteps(s: GuideV2State): GuideV2State {
  if (s.landSteps === true || !s.active) return s;
  if (!isResolved(s, 'brew')) return { ...s, landSteps: true };
  const skipped = GUIDE_V2_IDS.filter((k) => s.skipped.includes(k) || (GUIDE_LAND_STEPS.includes(k) && !isResolved(s, k)));
  return { ...s, skipped, landSteps: true };
}

/**
 * STORY 23 DEC: a stored run from before the story (no `story` mark) that is past the walk has the hearth step skipped and every talk
 * counted as told (a player in the middle is not pulled into a beginning); one still before the walk is a new run and gets the story.
 */
export function withStory(s: GuideV2State): GuideV2State {
  if (s.story === true || !s.active) return s;
  if (!isResolved(s, 'walk')) return { ...s, story: true };
  return { ...s, skipped: GUIDE_V2_IDS.filter((k) => s.skipped.includes(k) || (k === GUIDE_HEARTH_STEP && !s.done.includes(k))), story: true, told: [...FROG_BEAT_IDS] };
}

/** The hall hearth is cold: only in a run with the story, until its step is done or skipped (or the guide ends). */
export function hearthCold(s: GuideV2State): boolean {
  return s.active && !s.legacyDone && s.story === true && !isResolved(s, GUIDE_HEARTH_STEP);
}

/** A talk was told (or skipped): it never comes back in this run. */
export function tellFrogBeat(s: GuideV2State, id: string): GuideV2State {
  return s.told?.includes(id) || !FROG_BEAT_IDS.includes(id) ? s : { ...s, told: [...(s.told ?? []), id] };
}

/** FH-B: the staged things the guide teaches itself, by the step that takes the player there (the land: its land_walk step). */
export const GUIDE_TEACHES: Readonly<Partial<Record<StageId, string>>> = { land: 'land_walk' };

/**
 * FH-B: the staged things whose New card stays away (client game/staging3d.ts): while the guide runs (its chapter teaches the thing), or
 * once the teaching step was DONE (a skipped step taught nothing: the card comes after the guide).
 */
export function guideTaught(s: GuideV2State): StageId[] {
  const on = s.active && !s.legacyDone;
  return STAGE_IDS.filter((id) => {
    const step = GUIDE_TEACHES[id];
    return step !== undefined && (on || s.done.includes(step));
  });
}

/**
 * RUN 3D-5 #18 (old player, no guide key on this device): an active guide that has not moved at all (nothing done, skipped, bonus or
 * paid) for a player of GUIDE_V2_VETERAN_LEVEL or more is a returning player, not a new one: the guide is done (legacy, never shown).
 * The walk step ticks within seconds of a new game, so a real new player never reaches the level with an untouched guide. Else unchanged.
 */
export function guideV2ForPlayer(s: GuideV2State, level: number): GuideV2State {
  const untouched = s.done.length === 0 && s.skipped.length === 0 && s.bonus.length === 0 && (s.paid?.length ?? 0) === 0;
  if (!s.active || s.legacyDone || !untouched || level < GUIDE_V2_VETERAN_LEVEL) return s;
  return { ...GUIDE_V2_LEGACY_DONE, done: [], skipped: [], bonus: [] };
}

/**
 * The stored text (JSON of a GuideV2State) back to a state; nothing stored or unreadable = map from the old state. Unknown step ids are
 * dropped: an id the data no longer has (W8: build_tavern) or anything that is not a string never breaks the load, the rest of the run stays.
 */
export function parseGuideV2(text: string | null, old: FirstTenState | null): GuideV2State {
  if (text === null) return guideV2FromOld(old);
  try {
    const o = JSON.parse(text) as Record<string, unknown>;
    if (typeof o !== 'object' || o === null) return guideV2FromOld(old);
    const list = (v: unknown): string[] => (Array.isArray(v) ? GUIDE_V2_IDS.filter((k) => v.includes(k)) : []);
    const paid = list(o.paid);
    const marked = { ...(o.turnStep === true ? { turnStep: true as const } : {}), ...(o.barrelSteps === true ? { barrelSteps: true as const } : {}), ...(o.landSteps === true ? { landSteps: true as const } : {}), ...(o.story === true ? { story: true as const } : {}) };
    const told = Array.isArray(o.told) ? FROG_BEAT_IDS.filter((k) => (o.told as unknown[]).includes(k)) : [];
    const state = withStory(withLandSteps(withBarrelSteps(withTurnStep({ active: o.active === true, legacyDone: o.legacyDone === true, done: list(o.done), skipped: list(o.skipped), bonus: list(o.bonus), ...(paid.length > 0 ? { paid } : {}), ...(told.length > 0 ? { told } : {}), ...(o.paused === true && o.active !== true ? { paused: true as const } : {}), ...marked }))));
    // A stored run whose every shown step is resolved (steps hidden since it was saved) ends here.
    return state.active ? finish(state).state : state;
  } catch {
    return guideV2FromOld(old);
  }
}

export function serializeGuideV2(s: GuideV2State): string {
  return JSON.stringify(s);
}

// ---------- rules ----------

/** Done or skipped. */
export function isResolved(s: GuideV2State, id: string): boolean {
  return s.done.includes(id) || s.skipped.includes(id);
}

/** False for a step the game cannot do yet (data `available: false`): never shown, never blocking. */
export function isShown(st: GuideV2Step): boolean {
  return st.available !== false && st.movedTo === undefined;
}

/** A need is met when its step is done or skipped, or cannot be done at all yet. */
function needMet(s: GuideV2State, id: string): boolean {
  const st = guideV2Step(id);
  return isResolved(s, id) || (st !== undefined && !isShown(st));
}

/** The step that is forced right now (the first forced step not resolved), or null when the forced phase is over. */
export function forcedCurrent(s: GuideV2State): GuideV2Step | null {
  if (!s.active) return null;
  return GUIDE_V2_STEPS.find((st) => st.force && isShown(st) && !isResolved(s, st.id)) ?? null;
}

export function guideV2Phase(s: GuideV2State): GuideV2Phase {
  if (!s.active) return 'off';
  return forcedCurrent(s) ? 'forced' : 'free';
}

/** I2d (owner 3 Dec): in the free phase the guide CARD stays open (never folds to the round button) until the first pour is done. */
export function guideV2HoldOpen(s: GuideV2State): boolean {
  return guideV2Phase(s) === 'free' && !isResolved(s, GUIDE_V2_HOLD_OPEN_UNTIL);
}

/** The step that ends the hold-open of the guide card. */
export const GUIDE_V2_HOLD_OPEN_UNTIL = 'pour';

/** Can this step be done right now? Not resolved, every `needs` resolved, and in the forced phase only the forced step in turn. */
export function canDoNow(s: GuideV2State, id: string): boolean {
  if (!s.active) return false;
  const st = guideV2Step(id);
  if (!st || !isShown(st) || isResolved(s, id)) return false;
  const forced = forcedCurrent(s);
  if (forced) return forced.id === id;
  return st.needs.every((n) => needMet(s, n));
}

/** True when at least one step can be done now (the dot on the Guide button). */
export function hasDoableStep(s: GuideV2State): boolean {
  return GUIDE_V2_STEPS.some((st) => canDoNow(s, st.id));
}

/**
 * The steps to show, at most GUIDE_V2_NEXT_MAX. Forced phase: only the current forced step. Free phase: unresolved steps in path order, those that can be done
 * now first (flagged), then the ones still waiting for a step they need.
 */
export function nextSteps(s: GuideV2State, max: number = GUIDE_V2_NEXT_MAX): GuideV2Next[] {
  if (!s.active) return [];
  const forced = forcedCurrent(s);
  if (forced) return [{ step: forced, canDoNow: true }];
  const open = GUIDE_V2_STEPS.filter((st) => isShown(st) && !isResolved(s, st.id)).map((step) => ({ step, canDoNow: canDoNow(s, step.id) }));
  return [...open.filter((n) => n.canDoNow), ...open.filter((n) => !n.canDoNow)].slice(0, max);
}

/** The step to highlight now: the forced one, else the first that can be done; null when none. */
export function currentStep(s: GuideV2State): GuideV2Step | null {
  const first = nextSteps(s, 1)[0];
  return first && first.canDoNow ? first.step : null;
}

/**
 * FIRST HOUR A2: the step to highlight now, with the steps in `aside` stepping back (the barrel step while the ale still brews): the
 * first doable step not aside; when only aside steps are doable, the first of them (never "nothing" while something can be done).
 */
export function currentStepAside(s: GuideV2State, aside: readonly string[]): GuideV2Step | null {
  if (aside.length === 0 || forcedCurrent(s)) return currentStep(s);
  const doable = GUIDE_V2_STEPS.filter((st) => canDoNow(s, st.id));
  return doable.find((st) => !aside.includes(st.id)) ?? doable[0] ?? null;
}

/**
 * The bar, 0 to 100 (owner 30 Nov: skipped steps count): the weights (gap to the step before) of the RESOLVED steps as a share of the weights of the steps
 * that count (shown, or resolved already), so the bar still reaches 100 while some steps are hidden. A done-for-good old save shows 100.
 */
export function guideV2Percent(s: GuideV2State): number {
  if (s.legacyDone) return GUIDE_V2_PERCENT_MAX;
  let prev = 0;
  let got = 0;
  let all = 0;
  for (const st of GUIDE_V2_STEPS) {
    const weight = st.percent - prev;
    prev = st.percent;
    const resolved = isResolved(s, st.id);
    if (resolved) got += weight;
    if (resolved || isShown(st)) all += weight;
  }
  return got === all ? GUIDE_V2_PERCENT_MAX : Math.floor((got * GUIDE_V2_PERCENT_MAX) / all);
}

export interface GuideV2TickResult {
  state: GuideV2State;
  /** Step ids that ticked by this event. */
  ticked: string[];
  /** Gems to pay for them (through the ledger, by the client). */
  gems: number;
}

/** A game event arrives. Steps with that event tick when they can be done now (forced phase: only the forced step in turn). Anything else changes nothing. */
export function tickGuideV2(s: GuideV2State, event: string): GuideV2TickResult {
  const none: GuideV2TickResult = { state: s, ticked: [], gems: 0 };
  if (!s.active) return none;
  const hit = GUIDE_V2_STEPS.filter((st) => st.event === event && canDoNow(s, st.id));
  if (hit.length === 0) return none;
  const done = GUIDE_V2_IDS.filter((id) => s.done.includes(id) || hit.some((h) => h.id === id));
  return finish({ ...s, done }, hit.map((h) => h.id), hit.reduce((n, h) => n + (s.paid?.includes(h.id) ? 0 : (h.gift ?? 0)), 0));
}

const bonusPaid = (s: GuideV2State, st: GuideV2Step): boolean => [st.id, ...(st.bonus?.paidAs ?? [])].some((id) => s.bonus.includes(id));

/** "First steps" replay: a fresh run that remembers which gifts and bonus were paid, so a replay never pays gems twice. */
export function replayGuideV2(s: GuideV2State): GuideV2State {
  const paid = GUIDE_V2_IDS.filter((id) => s.paid?.includes(id) || s.done.includes(id));
  return { active: true, legacyDone: false, done: [], skipped: [], bonus: [...s.bonus], ...(paid.length > 0 ? { paid } : {}), turnStep: true, barrelSteps: true, landSteps: true, story: true };
}

/** What the bonus event pays (the thirsty traveller): the step it sits in must be doable now and not paid before. Pays the gems once; the step itself does not tick. */
export function bonusGuideV2(s: GuideV2State, event: string): GuideV2TickResult {
  const none: GuideV2TickResult = { state: s, ticked: [], gems: 0 };
  if (!s.active) return none;
  const st = GUIDE_V2_STEPS.find((x) => x.bonus?.event === event && !bonusPaid(s, x) && canDoNow(s, x.id));
  if (!st?.bonus) return none;
  return { state: { ...s, bonus: GUIDE_V2_IDS.filter((k) => k === st.id || s.bonus.includes(k)) }, ticked: [], gems: st.bonus.gift };
}

/** The bonus event the game should offer now (the step is doable and the bonus unpaid), or null. */
export function openBonus(s: GuideV2State): { stepId: string; bonus: GuideV2Bonus } | null {
  if (!s.active) return null;
  const st = GUIDE_V2_STEPS.find((x) => x.bonus && !bonusPaid(s, x) && canDoNow(s, x.id));
  return st?.bonus ? { stepId: st.id, bonus: st.bonus } : null;
}

/**
 * Seeds for a player who skipped the seed step (owner 30 Nov): when this change SKIPS the seed step (GUIDE_V2_SEED_STEP; before: not
 * resolved), the seeds of `starterSeeds` in the data go into the bag (ledger reason 'guide', by the client). null = nothing to give.
 * W8: the seed step is a free step now and free steps cannot be skipped, so this stays dormant (skipping the walk never gives seeds).
 */
export function starterSeedsFor(before: GuideV2State, after: GuideV2State): Record<string, number> | null {
  if (!before.active || before.legacyDone) return null;
  if (isResolved(before, GUIDE_V2_SEED_STEP) || !after.skipped.includes(GUIDE_V2_SEED_STEP)) return null;
  return { ...GUIDE_V2_STARTER_SEEDS };
}

/** The state only (see tickGuideV2 for the ticked ids and the gift). */
export function tick(s: GuideV2State, event: string): GuideV2State {
  return tickGuideV2(s, event).state;
}

/** Skip one step: it must be skippable, not resolved and the one that can be done now. Resolved with no percent and no gift. */
export function skip(s: GuideV2State, id: string): GuideV2State {
  const st = guideV2Step(id);
  if (!s.active || !st || !st.skippable || !canDoNow(s, id)) return s;
  return finish({ ...s, skipped: GUIDE_V2_IDS.filter((k) => k === id || s.skipped.includes(k)) }).state;
}

/** What falls away with a skipped step: the next steps would ask for the thing that was not made (nothing planted = nothing to harvest). */
const SKIPPED_WITH: Readonly<Record<string, readonly string[]>> = {
  brew: [GUIDE_COLLECT_STEP, GUIDE_LOAD_STEP],
  land_walk: ['plant_turnip', 'punch', 'harvest_land'],
  plant_turnip: ['harvest_land'],
  [GUIDE_COLLECT_STEP]: [GUIDE_LOAD_STEP],
};

/** 2 JAN: the Skip button on any step: that step and what hangs on it. */
export function skipWithRest(s: GuideV2State, id: string): GuideV2State {
  const next = skip(s, id);
  if (next === s) return s;
  const gone = (SKIPPED_WITH[id] ?? []).filter((k) => !isResolved(next, k));
  return finish({ ...next, skipped: GUIDE_V2_IDS.filter((k) => next.skipped.includes(k) || gone.includes(k)) }).state;
}

/** 2 JAN: 'Later': the guide goes quiet (nothing hidden, nothing marked) and keeps its place. */
export function pauseGuideV2(s: GuideV2State): GuideV2State {
  return s.active ? { ...s, active: false, paused: true } : s;
}

/** Goes on after 'Later'; unchanged when the guide was not put aside. */
export function resumeGuideV2(s: GuideV2State): GuideV2State {
  if (s.paused !== true) return s;
  const { paused: _paused, ...rest } = s;
  return finish({ ...rest, active: true }).state;
}

/** The long tap on Skip: every unresolved forced step is skipped at once (the free phase starts). */
export function skipForced(s: GuideV2State): GuideV2State {
  if (!s.active) return s;
  const forced = GUIDE_V2_STEPS.filter((st) => st.force && isShown(st) && st.skippable && !isResolved(s, st.id));
  if (forced.length === 0) return s;
  return finish({ ...s, skipped: GUIDE_V2_IDS.filter((k) => s.skipped.includes(k) || forced.some((f) => f.id === k)) }).state;
}

/**
 * 18E-2 OLD-HAND SKIP (Settings > First-hour guide > Skip; the played-before card is gone, owner 18 Dec): the WHOLE guide ends at once. Every unresolved
 * shown step is skipped (free steps too, no gift) and the run is no longer active, so no HUD part stays hidden and the card goes away.
 * skipForced only ended the forced phase: the free steps kept the guide (and its HUD hides) running.
 */
export function skipAll(s: GuideV2State): GuideV2State {
  if (!s.active) return s;
  const open = GUIDE_V2_STEPS.filter((st) => isShown(st) && !isResolved(s, st.id));
  return { ...s, active: false, skipped: GUIDE_V2_IDS.filter((k) => s.skipped.includes(k) || open.some((o) => o.id === k)) };
}

// ---------- TURN STEP (owner 13 Dec) ----------

/** The turn step gives way (never blocks): it can be done now and a guest waits (after GUIDE_TURN_FAIR_MS on the card, T13B-2), the player is away from the tavern, or it has been on
 *  the card GUIDE_TURN_LAPSE_MS. The client then skips it (skipTurnStep). */
export function turnStepLapses(s: GuideV2State, i: { shownMs: number; guestWaiting: boolean; away: boolean }): boolean {
  return canDoNow(s, GUIDE_TURN_STEP) && ((i.guestWaiting && i.shownMs >= GUIDE_TURN_FAIR_MS) || i.away || i.shownMs >= GUIDE_TURN_LAPSE_MS);
}

/** Skips the turn step (resolved, no gift); unchanged when it cannot be done now. */
export function skipTurnStep(s: GuideV2State): GuideV2State {
  return skip(s, GUIDE_TURN_STEP);
}

/** How far the view turned in all: `acc` plus the shorter angle from `fromYaw` to `toYaw` (radians, never negative). */
export function turnAdd(acc: number, fromYaw: number, toYaw: number): number {
  const d = Math.atan2(Math.sin(toYaw - fromYaw), Math.cos(toYaw - fromYaw));
  return Number.isFinite(d) ? acc + Math.abs(d) : acc;
}

/** True once the view turned far enough to tick the turn step (event 'view_turned'). */
export function turnedEnough(acc: number): boolean {
  return acc >= GUIDE_TURN_RAD;
}

/** Every shown step resolved = the guide ends by itself. */
export function guideV2Finished(s: GuideV2State): boolean {
  return GUIDE_V2_STEPS.every((st) => !isShown(st) || isResolved(s, st.id));
}

/** The hint button's line for a step ('' for an unknown id). */
export function guideV2Hint(id: string): string {
  return guideV2Step(id)?.hint ?? '';
}

/**
 * I2 FIRST 10 MINUTES: after the forced steps the guide folds to its round button, so a finished step said nothing about what comes next.
 * The step to name in a short "Next: ..." line when `after` has a step done (by the player, not skipped) that `before` had not; null when
 * nothing new was done, the guide ended or nothing can be done now.
 */
export function nextAfterDone(before: GuideV2State, after: GuideV2State): GuideV2Step | null {
  if (!after.active) return null;
  if (!after.done.some((id) => !before.done.includes(id))) return null;
  return currentStep(after);
}

function finish(s: GuideV2State, ticked: string[] = [], gems = 0): GuideV2TickResult {
  const state = guideV2Finished(s) ? { ...s, active: false } : s;
  return { state, ticked, gems };
}
