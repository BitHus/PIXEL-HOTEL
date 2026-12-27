// Where a run's result button goes back to ('Back to the ...'): the Worlds name of the room under the run.
// TESTER 19 DEC: from the park it said 'Back to the lakeside' while the rest of the game says 'Park' (parkFlag.ts lakeName).
import type { PlaceKey } from '../core/placeBeat.ts';

/** The words after 'Back to the' for a room kind or a place that is no saved room (S27b-3: from the square it said 'room'); `lakeName` = the lakeside's name on this page ('Park' or 'Lake and woods'). */
export function runBackTo(kind: PlaceKey, lakeName: string): string {
  if (kind === 'shop') return 'tavern';
  if (kind === 'hotel' || kind === 'visit') return 'room';
  if (kind === 'grand') return 'Grand Hotel';
  if (kind === 'lakeside') return lakeName.toLowerCase();
  return kind;
}
