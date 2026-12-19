// F-C PIER BOARD (19 Dec, BIG-BEACH-2 step): the words of the small wooden board at the town park's pier. A tap on it reads ONE calm line:
// this week's weigh-in fish and the next mark's weight (or that every mark is reached), and next week's fish. The same view the fishing
// line and the strollers use (weighIn.ts weighInView); words only: nothing here pays, stores or changes the save. No money words. Pure.
import { formatWeight } from './fishWeight.ts';
import type { WeighInView } from './weighIn.ts';

/** Longest line the board reads out (one toast, two lines on a 360 px phone at most). */
export const PIER_BOARD_MAX = 110;

/** The line the pier board reads when tapped (the weigh-in off = a bare board). */
export function pierBoardText(v: WeighInView | null): string {
  if (!v) return 'Pier board: nothing pinned up this week.';
  const fish = v.targetName.toLowerCase();
  const next = v.nextWeekName.toLowerCase();
  const line = v.next
    ? `Pier board: this week's fish is the ${fish}. Next mark: over ${formatWeight(v.next.g)}. Next week: a ${next}.`
    : `Pier board: every mark on the ${fish} is reached this week. Next week: a ${next}.`;
  // Long fish names: drop next week's fish before the line grows past the cap.
  if (line.length <= PIER_BOARD_MAX) return line;
  return v.next ? `Pier board: this week's fish is the ${fish}. Next mark: over ${formatWeight(v.next.g)}.` : `Pier board: every mark on the ${fish} is reached this week.`;
}
