// Where a run's result button goes back to ('Back to the ...'): the Worlds name of the room under the run.
// TESTER 19 DEC: from the park it said 'Back to the lakeside' while the rest of the game says 'Town park' (parkFlag.ts lakeName).
import type { RoomKind } from '@pixel-hotel/shared';

/** The words after 'Back to the' for a room kind; `lakeName` = the lakeside's name on this page ('Town park' or 'Lake and woods'). */
export function runBackTo(kind: RoomKind, lakeName: string): string {
  if (kind === 'shop') return 'tavern';
  if (kind === 'hotel') return 'room';
  if (kind === 'lakeside') return lakeName.toLowerCase();
  return kind;
}
