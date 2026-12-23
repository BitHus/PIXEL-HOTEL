// The Midwinter card's words about its two ends: the festival's (no new tickets after it) and the stall's, a week later (left-over tickets).
// Pure words; the moments come from the rules (MidwinterView.endMs, MidwinterStallView.endMs = the first ms after).
import type { MidwinterStallView } from '@pixel-hotel/shared';

export const dateText = (ms: number): string => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
/** MW8: the end moment in the player's own time ("Wed 6 Jan, 01:00"). */
export const localEnd = (ms: number): string =>
  new Date(ms).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** MW4: what is left in the bag once the stall is shut too. */
export const MIDWINTER_LEFTOVER_LINE = 'Left-over Midwinter tickets and pine boughs stay in your bag as keepsakes of Midwinter Lights 2026.';

/** The one warning on the festival's last day. */
export function endsSoonLine(endMs: number, stallEndMs: number): string {
  return `Midwinter Lights ends ${localEnd(endMs)}. The stall takes your tickets until ${localEnd(stallEndMs)} (your time).`;
}

/** The one warning on the stall's last day. */
export function stallEndsSoonLine(stallEndMs: number): string {
  return `The Midwinter stall closes ${localEnd(stallEndMs)} (your time). Spend your left-over tickets first.`;
}

/** After the festival: the stall's last moment while there are tickets to spend, else what the left-overs are. */
export function endedLine(s: Pick<MidwinterStallView, 'leftover' | 'endMs'>): string {
  return `Midwinter Lights has ended. ${s.leftover ? `The stall takes your left-over tickets until ${localEnd(s.endMs)} (your time).` : MIDWINTER_LEFTOVER_LINE}`;
}
