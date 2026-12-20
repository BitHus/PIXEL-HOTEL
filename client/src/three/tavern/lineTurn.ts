// CALM SCREEN 20 DEC (owner phone shot: a toast, a regular's speech line and the guide card all at once): ONE text at a time. While a
// toast shows (or the guide card is open) a regular's said line waits: its clock slides so it is read in full once the toast is gone; a
// line kept waiting longer than LINE_HUSH_MAX_MS is dropped (it was about a moment that has passed). Pure.

/** A said line: shown from `at` until `until` (ms on one clock); `said` = when it was said. */
export interface SaidLine {
  text: string;
  at: number;
  said: number;
  until: number;
}

/** The longest a line waits behind a toast or the open guide card (ms). */
export const LINE_HUSH_MAX_MS = 12_000;

/**
 * The line while `hushed` (a toast or the open guide card): not shown now, its full reading time (`readMs`) starts again after. Not
 * hushed = unchanged. Returns null when it waited too long (drop it).
 */
export function hushLine(l: SaidLine, now: number, hushed: boolean, readMs: number): SaidLine | null {
  if (!hushed) return l;
  if (now - l.said > LINE_HUSH_MAX_MS) return null;
  if (l.at > now) return l;
  return { ...l, at: now + 1, until: now + 1 + readMs };
}
