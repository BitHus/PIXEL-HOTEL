// LIVE SMOKE 8 DEC LS3: on a fresh game the guide said "Pour ale" and pinned the tap stand before any guest had ordered, so a tap on the
// pinned stand opened the Taps loading panel instead of a pour. Until the very first order shows (and nothing was served yet) the pour
// step says to wait for the first guest and points at nothing. Pure.

export const FIRST_GUEST_WAIT_LINE = 'Wait for your first guest: they come in and order in a moment';
/** The folded guide pill's short label while the first guest has not ordered (round 3: the pill kept saying 'Pour ale'). */
export const FIRST_GUEST_WAIT_SHORT = 'Wait for a guest';

export interface FirstGuestView {
  open: boolean;
  guests: readonly { phase: string; order: unknown }[];
  tray: readonly unknown[];
  renown: { renown: number };
}

const reopen = { line: 'Tap CLOSED to let your first guest in', short: 'Tap CLOSED to open' };
const wait = { line: FIRST_GUEST_WAIT_LINE, short: FIRST_GUEST_WAIT_SHORT };

export function firstGuestHint(stepId: string | null, inTavern: boolean, view: FirstGuestView | null) {
  if (!view || !firstGuestWaiting(stepId, inTavern, view)) return null;
  return view.open ? wait : reopen;
}

/** True while the pour step waits for the first order of a new tavern (in the tavern, nothing served, no order, nothing on the tray). */
export function firstGuestWaiting(stepId: string | null, inTavern: boolean, view: FirstGuestView | null): boolean {
  if (stepId !== 'pour' || !inTavern || !view) return false;
  if (view.renown.renown > 0 || view.tray.length > 0) return false;
  return !view.guests.some((g) => (g.phase === 'order' || g.phase === 'bar_wait') && g.order !== null);
}
