// TOOLS 21 DEC (vault 03 Ontwerp 'Toolsysteem, spec' R4 + R6): fishing, chopping and the mine need the tool (shared/src/toolNeed.ts).
// Without it a refused tap never dies silently: ONE toast says what is missing, with a 'Take it' button that takes the free basic tier on
// the spot (api.forge of basic_rod / basic_axe / basic_pickaxe: no bars, no gems, no new GameAPI action). The rule stays the referee.
import { BASIC_TOOL, hasTool, type GameAPI, type NeededTool } from '@pixel-hotel/shared';
import type { Toast } from '../../ui/toast.ts';

/** What the toast says when the tool is missing (one line, the place's own words). */
export const TOOL_NEED_TEXT: Readonly<Record<NeededTool, string>> = {
  rod: 'You need a fishing rod. A spare one hangs by the water: take it, it is free.',
  axe: 'You need an axe. A spare one waits by the trees: take it, it is free.',
  pickaxe: 'You need a pickaxe. One stands in the rack at the mine door: take it, it is free.',
  weapon: 'You need a sword. An old one stands by the crypt door: take it, it is free.',
};

/** What the toast says once the tool is yours. */
export const TOOL_TAKEN_TEXT: Readonly<Record<NeededTool, string>> = {
  rod: 'Fishing rod: yours to keep. Tap water to cast.',
  axe: 'Axe: yours to keep. Tap a tree to chop it.',
  pickaxe: 'Pickaxe: yours to keep.',
  weapon: 'Sword: yours to keep. Now you can enter the crypt.',
};

export interface ToolTakeHooks {
  api: Pick<GameAPI, 'forge' | 'getPlayer'>;
  toast: Toast;
  /** The bag changed (the new tool shows in it). */
  afterTake?(slot: NeededTool): void;
}

/** True when the player lacks the tool for `slot` (TOOLS_REQUIRED on and the slot empty). */
export async function lacksTool(api: Pick<GameAPI, 'getPlayer'>, slot: NeededTool): Promise<boolean> {
  const p = await api.getPlayer();
  return !hasTool(p.gear, slot);
}

/** The hint while it is still being read is not said again; within the repeat time a later try gets the short form (24 Dec: it kept coming back). */
export const OFFER_QUIET_MS = 6000;
export const OFFER_SHORT_MS = 90_000;
const TOOL_SHORT_TEXT: Readonly<Record<NeededTool, string>> = { rod: 'No rod yet.', axe: 'No axe yet.', pickaxe: 'No pickaxe yet.', weapon: 'No sword yet.' };

/** What to say on a refusal now: the whole hint, its short form, or nothing. `fullAt` / `lastAt` = when each was last said (ms). */
export function offerForm(fullAt: number, lastAt: number, now: number): 'full' | 'short' | null {
  if (now - lastAt < OFFER_QUIET_MS) return null;
  return now - fullAt < OFFER_SHORT_MS ? 'short' : 'full';
}
const offered = new Map<NeededTool, { full: number; last: number }>();

/** The hint toast with its 'Take it' button. */
export function offerTool(h: ToolTakeHooks, slot: NeededTool, now: number = performance.now()): void {
  const was = offered.get(slot) ?? { full: -Infinity, last: -Infinity };
  const form = offerForm(was.full, was.last, now);
  if (!form) return;
  offered.set(slot, { full: form === 'full' ? now : was.full, last: now });
  h.toast(form === 'full' ? TOOL_NEED_TEXT[slot] : TOOL_SHORT_TEXT[slot], {
    label: 'Take it',
    run() {
      void (async () => {
        const got = await h.api.forge(BASIC_TOOL[slot]);
        if (!got && (await lacksTool(h.api, slot))) return h.toast('Could not take it. Try again.');
        h.toast(TOOL_TAKEN_TEXT[slot]);
        h.afterTake?.(slot);
      })();
    },
  });
}

/**
 * On the way in (the mine): the free tool is simply taken and the trip goes on (SPEELTEST 25 DEC: 'Go there' led nowhere but to a message
 * whose 'Take it' was gone after a few seconds). True = it could not be taken: the hint is shown and the caller stops.
 */
export async function needsTool(h: ToolTakeHooks, slot: NeededTool): Promise<boolean> {
  if (!(await lacksTool(h.api, slot))) return false;
  if ((await h.api.forge(BASIC_TOOL[slot])) || !(await lacksTool(h.api, slot))) {
    h.toast(TOOL_TAKEN_TEXT[slot]);
    return false;
  }
  offerTool(h, slot);
  return true;
}

/** Device memory of how often the 'rod in hand' line was shown (spec R5: the first three times only). */
export const PLACE_TOOL_NOTE_KEY = 'placeToolNotes';
export const PLACE_TOOL_NOTE_TIMES = 3;
export const PLACE_TOOL_NOTE = 'Fishing rod in hand. Tap water to cast.';

/** The line to show after placeTool put the rod in the hand (`held`), or null: only the first PLACE_TOOL_NOTE_TIMES times per device. */
export function placeToolNote(storage: { get(key: string): string | null; set(key: string, value: string): void }, held: boolean): string | null {
  if (!held) return null;
  let n = 0;
  try {
    n = Number(storage.get(PLACE_TOOL_NOTE_KEY) ?? 0) || 0;
    if (n >= PLACE_TOOL_NOTE_TIMES) return null;
    storage.set(PLACE_TOOL_NOTE_KEY, String(n + 1));
  } catch {
    /* a blocked storage only means the line may show again */
  }
  return PLACE_TOOL_NOTE;
}
