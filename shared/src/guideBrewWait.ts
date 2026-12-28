// I2b BREW WAIT: the first brew takes about 8 minutes. While it runs the guide card shows the barrel's countdown (and, when nothing else can be
// done, says the ale is ready / points at the barrel). The step after the brew (cook) is pointed at by the normal step order. Pure: the clock is passed in.
import { GUIDE_COLLECT_STEP, GUIDE_LOAD_STEP, GUIDE_V2_TEXT_MAX_WORDS } from './config.ts';
import { canDoNow, type GuideV2State, type GuideV2Target } from './guideV2.ts';

/** The step whose start begins the wait. */
export const BREW_WAIT_STEP = 'brew';
/** The barrel: where the pointer goes once the brew is ready. */
export const BREW_WAIT_TARGET: GuideV2Target = { kind: 'building', building: 'tavern', object: 'brewing_barrel' };
export const BREW_WAIT_READY_TEXT = 'Your ale is ready: tap the barrel';
export const BREW_WAIT_READY_HINT = 'Tap the brewing barrel to collect your mugs of ale.';
export const BREW_WAIT_RUNNING_HINT = 'The barrel brews by itself. Cook a roasted turnip at the stove meanwhile.';
if (BREW_WAIT_READY_TEXT.split(/\s+/).length > GUIDE_V2_TEXT_MAX_WORDS) throw new Error('BREW_WAIT_READY_TEXT too long');

export interface BrewWait {
  ready: boolean;
  /** ms until the earliest running brew is ready (0 when ready). */
  remainingMs: number;
  /** "7:42" (or "0:00"). */
  clock: string;
  /** The card's wait line: "Ale brewing: 7:42" / the ready text. */
  line: string;
  /** Where the pointer goes when nothing else is doable: the barrel when ready, else none. */
  target: GuideV2Target | null;
  hint: string;
}

export function brewClock(ms: number): string {
  const s = Math.ceil(Math.max(0, ms) / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * The wait of the first brew: only while the guide is on, the brew step is DONE (not skipped) and a brew still stands in a barrel
 * (not collected). null otherwise.
 */
export function guideBrewWait(s: GuideV2State, brews: readonly { readyAt: number }[], now: number): BrewWait | null {
  if (!s.active || s.legacyDone || !s.done.includes(BREW_WAIT_STEP) || brews.length === 0) return null;
  const readyAt = Math.min(...brews.map((b) => b.readyAt));
  const remainingMs = Math.max(0, readyAt - now);
  const ready = remainingMs === 0;
  const clock = brewClock(remainingMs);
  return {
    ready,
    remainingMs,
    clock,
    line: ready ? BREW_WAIT_READY_TEXT : `Ale brewing: ${clock}`,
    target: ready ? BREW_WAIT_TARGET : null,
    hint: ready ? BREW_WAIT_READY_HINT : BREW_WAIT_RUNNING_HINT,
  };
}

/** FIRST HOUR A2: the steps that step aside now: the barrel step while every running brew is still brewing (the cook step leads meanwhile). */
export function barrelStepsAside(s: GuideV2State, brews: readonly { readyAt: number }[], now: number): string[] {
  if (!canDoNow(s, GUIDE_COLLECT_STEP) || brews.length === 0 || brews.some((b) => b.readyAt <= now)) return [];
  return [GUIDE_COLLECT_STEP];
}

/** The card line while the barrel step leads but the ale still brews (nothing else can be done): never a false "tap the barrel". */
export const BREW_STILL_LINE = 'Your ale is still brewing';
if (BREW_STILL_LINE.split(/\s+/).length > GUIDE_V2_TEXT_MAX_WORDS) throw new Error('BREW_STILL_LINE too long');

/**
 * FIRST HOUR A2 NEVER A DEAD END: events the guide sends from STATE (a moment missed while the guide was not listening, e.g. a reload):
 * the barrel step with no brew left in any barrel = it was collected; the tap step with no drink left in the bag = the mugs are on a tap
 * (or nothing is left to load). In path order; the client sends them one after the other.
 */
export function barrelStateEvents(s: GuideV2State, brewCount: number, drinksInBag: boolean): string[] {
  const out: string[] = [];
  // 28 DEC: a reload right after the first brew left 'Tap the barrel, then tap the root ale' over a full barrel.
  if (canDoNow(s, BREW_WAIT_STEP) && brewCount > 0) out.push('brew_started');
  if (canDoNow(s, GUIDE_COLLECT_STEP) && brewCount === 0) out.push('brew_collected');
  if ((canDoNow(s, GUIDE_LOAD_STEP) || out.includes('brew_collected')) && !drinksInBag) out.push('tap_loaded');
  return out;
}

/**
 * 28 DEC: turnips planted before the guide asked count (it sent the player off to buy new seeds). A replay asks for the planting again,
 * unless no seeds are left to plant.
 */
export function gardenStateEvents(s: GuideV2State, plants: readonly { seed: string; with?: string }[], turnipSeeds: number): string[] {
  if (!canDoNow(s, 'plant_turnip') || (s.paid?.includes('plant_turnip') && turnipSeeds > 0)) return [];
  return plants.some((p) => p.seed === 'turnip_seed' && !p.with) ? ['turnip_planted'] : [];
}

/** True when the wait takes the pointer: the barrel is ready and no guide step can be done now (the step order points first). */
export function brewWaitPoints(w: BrewWait | null, currentStepId: string | null): boolean {
  return w !== null && w.target !== null && currentStepId === null;
}
