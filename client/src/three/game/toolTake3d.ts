// TOOLS 21 DEC (vault 03 Ontwerp 'Toolsysteem, spec' R4 + R6): fishing, chopping and the mine need the tool (shared/src/toolNeed.ts).
// Without it a refused tap never dies silently: ONE toast says what is missing, with a 'Take it' button that takes the free basic tier on
// the spot (api.forge of basic_rod / basic_axe / basic_pickaxe: no bars, no gems, no new GameAPI action). 26 DEC (owner: 'je moet de tools
// gebruiken'): the tool must be IN THE HAND; one that is in the bag gets a 'Hold axe' button. The rule stays the referee.
import { BASIC_TOOL, toolProblem, type GameAPI, type NeededTool } from '@pixel-hotel/shared';
import type { Toast } from '../../ui/toast.ts';

/** What the toast says when the tool is missing (one line, the place's own words). */
export const TOOL_NEED_TEXT: Readonly<Record<NeededTool, string>> = {
  rod: 'Take this fishing rod. It is free.',
  axe: 'You need an axe. A spare one waits by the trees: take it, it is free.',
  pickaxe: 'Take this pickaxe. It is free.',
  net: 'You need an insect net. One hangs by the mine door: take it, it is free.',
  weapon: 'Take this sword. It is free.',
};

/** What the toast and its button say when the tool is yours but not in your hand (true in the bag and on the bar: tester 27 Dec). */
export const TOOL_HOLD_TEXT: Readonly<Record<NeededTool, readonly [line: string, button: string]>> = {
  rod: ['You need your fishing rod in your hand.', 'Hold rod'],
  axe: ['You need your axe in your hand.', 'Hold axe'],
  pickaxe: ['You need your pickaxe in your hand.', 'Hold pickaxe'],
  net: ['You need your insect net in your hand.', 'Hold net'],
  weapon: ['You need your sword in your hand.', 'Hold sword'],
};

/** What the toast says once the tool is yours. */
export const TOOL_TAKEN_TEXT: Readonly<Record<NeededTool, string>> = {
  rod: 'Fishing rod: yours to keep. Tap water to cast.',
  axe: 'Axe: yours to keep. Tap a tree to chop it.',
  pickaxe: 'Pickaxe: yours to keep.',
  net: 'Insect net: yours to keep. Tap an insect to net it.',
  weapon: 'Sword: yours to keep. Now you can enter the crypt.',
};

export interface ToolTakeHooks {
  api: Pick<GameAPI, 'forge' | 'getPlayer'>;
  toast: Toast;
  /** The bag changed (the new tool shows in it). */
  afterTake?(slot: NeededTool): void;
  /** 1 JAN: goes on with what was tapped, once the button put a tool you already had in the hand (the cast to that water). */
  goOn?(): void;
}

let inHand: (slot: NeededTool) => Promise<boolean> = () => Promise.resolve(false);
/** The bag tells once how a tool goes into the hand (main.ts, inventory3d.ts holdSlot). */
export function setHandFor(hold: typeof inHand): void {
  inHand = hold;
}

/** True when the tool for `slot` is not in the hand (or not owned at all): the action is refused. */
export async function lacksTool(api: Pick<GameAPI, 'getPlayer'>, slot: NeededTool): Promise<boolean> {
  return toolProblem(await api.getPlayer(), slot) !== null;
}

/** The hint while it is still being read is not said again; within the repeat time a later try gets the short form (24 Dec: it kept coming back). */
export const OFFER_QUIET_MS = 6000;
export const OFFER_SHORT_MS = 90_000;
const TOOL_SHORT_TEXT: Readonly<Record<NeededTool, string>> = { rod: 'No rod yet.', axe: 'No axe yet.', pickaxe: 'No pickaxe yet.', weapon: 'No sword yet.', net: 'No net yet.' };

/** What to say on a refusal now: the whole hint, its short form, or nothing. `fullAt` / `lastAt` = when each was last said (ms). */
export function offerForm(fullAt: number, lastAt: number, now: number): 'full' | 'short' | null {
  if (now - lastAt < OFFER_QUIET_MS) return null;
  return now - fullAt < OFFER_SHORT_MS ? 'short' : 'full';
}
const offered = new Map<NeededTool, { full: number; last: number }>();

/** The hint toast with its button: 'Take it' (you have none yet) or 'Hold axe' (it is in your bag). `always` = a door: every try is answered. */
export function offerTool(h: ToolTakeHooks, slot: NeededTool, always = false, now: number = performance.now()): void {
  const was = offered.get(slot) ?? { full: -Infinity, last: -Infinity };
  const form = always ? 'full' : offerForm(was.full, was.last, now);
  if (!form) return;
  offered.set(slot, { full: form === 'full' ? now : was.full, last: now });
  void (async () => {
    const problem = toolProblem(await h.api.getPlayer(), slot);
    if (!problem) return;
    const [line, button] = TOOL_HOLD_TEXT[slot];
    const text = problem === 'not_held' ? line : form === 'full' ? TOOL_NEED_TEXT[slot] : TOOL_SHORT_TEXT[slot];
    h.toast(text, {
      label: problem === 'not_held' ? button : 'Take it',
      topic: 'tool-offer',
      run() {
        void (async () => {
          const mine = async (): Promise<boolean> => toolProblem(await h.api.getPlayer(), slot) !== 'missing';
          if (!(await mine())) await h.api.forge(BASIC_TOOL[slot]);
          if (!(await mine())) return h.toast('Could not take it. Try again.');
          offered.delete(slot);
          await inHand(slot);
          if (problem === 'missing') h.toast(TOOL_TAKEN_TEXT[slot]);
          h.afterTake?.(slot);
          if (problem === 'not_held') h.goOn?.();
        })();
      },
    });
  })();
}

/**
 * NO QUESTION (owner 30 Dec, the mine): the tool of `slot` goes into the hand at once, without a button to tap. One you never had is the free
 * basic one, taken in the same go. False = it could not be taken (said so).
 */
export async function swapTool(h: ToolTakeHooks, slot: NeededTool): Promise<boolean> {
  if (await inHand(slot)) return true;
  await h.api.forge(BASIC_TOOL[slot]);
  if (!(await inHand(slot))) {
    h.toast('Could not take it. Try again.');
    return false;
  }
  h.toast(TOOL_TAKEN_TEXT[slot]);
  h.afterTake?.(slot);
  return true;
}

/** What a tap asks of the hand: the tool of a slot, then `go`. `busy` = a switch is under way; `drop` = a tap that needs no tool came after it. */
export interface ToolSwitch<T extends NeededTool> {
  (slot: T, go: () => void): void;
  readonly busy: boolean;
  drop(): void;
}

/** Switching tools by the tap itself: the tool comes into the hand, then what was tapped is done. One switch at a time (two at once could end with
 *  the wrong tool in the hand); a tap meanwhile (held digs ask every frame) replaces the one before, so the LAST thing you tapped is what happens.
 *  `ready` = the tool is in the hand and may be used. */
export function toolSwitch<T extends NeededTool>(swap: (slot: T) => Promise<boolean>, ready: (slot: T) => boolean, failed: () => void): ToolSwitch<T> {
  let want: { slot: T; go: () => void } | null = null;
  let busy = false;
  async function run(): Promise<void> {
    busy = true;
    let ok = false;
    let mine = want;
    while (want) {
      mine = want;
      ok = ready(mine.slot) || (await swap(mine.slot).catch(() => false));
      if (want === mine) break;
    }
    busy = false;
    if (!want || !mine) return; // dropped
    want = null;
    if (ok && ready(mine.slot)) mine.go();
    else failed();
  }
  const ask = (slot: T, go: () => void): void => {
    if (want?.slot === slot) want.go = go;
    else want = { slot, go };
    if (!busy) void run();
  };
  return Object.defineProperty(Object.assign(ask, { drop: () => void (want = null) }), 'busy', { get: () => busy }) as unknown as ToolSwitch<T>;
}

/** On the way in (the mine, the crypt): true = the tool is not in the hand; the toast's button takes it and `afterTake` goes on. */
export async function needsTool(h: ToolTakeHooks, slot: NeededTool): Promise<boolean> {
  if (!(await lacksTool(h.api, slot))) return false;
  offerTool(h, slot, true);
  return true;
}
