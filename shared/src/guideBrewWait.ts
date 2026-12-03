// I2b BREW WAIT: the first brew takes about 8 minutes. While it runs the guide card shows the barrel's countdown (and, when nothing else can be
// done, says the ale is ready / points at the barrel). The step after the brew (cook) is pointed at by the normal step order. Pure: the clock is passed in.
import { GUIDE_V2_TEXT_MAX_WORDS } from './config.ts';
import type { GuideV2State, GuideV2Target } from './guideV2.ts';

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

/** True when the wait takes the pointer: the barrel is ready and no guide step can be done now (the step order points first). */
export function brewWaitPoints(w: BrewWait | null, currentStepId: string | null): boolean {
  return w !== null && w.target !== null && currentStepId === null;
}
