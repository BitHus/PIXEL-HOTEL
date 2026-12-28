// LIVE SMOKE 8 DEC LS3: on a fresh game the guide said "Pour ale" and pinned the tap stand before any guest had ordered, so a tap on the
// pinned stand opened the Taps loading panel instead of a pour. Until the very first order shows (and nothing was served yet) the pour
// step says to wait for the first guest and points at nothing. Pure.

/** FIRST MINUTES 20 DEC: one short sentence (the pill shows it too; was 13 words + a 4-word pill label). */
export const FIRST_GUEST_WAIT_LINE = 'Wait a moment: your first guest comes in';

export interface FirstGuestView {
  open: boolean;
  guests: readonly { phase: string; order: unknown }[];
  tray: readonly unknown[];
  renown: { renown: number };
}

// `hint` (28 DEC): the Hint button told to tap an order card that was not there yet.
const reopen = { line: 'Tap the dark lantern to let guests in', hint: 'Your tavern is closed, so nobody comes in. Tap the dark lantern at the top: lit means open.' };
const wait = { line: FIRST_GUEST_WAIT_LINE, hint: 'Nothing to do yet: a guest walks in and sits down. Then an order card shows up on your screen.' };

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
