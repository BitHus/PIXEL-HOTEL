// SQ10 THE GREAT HALL flag for this page: the kill switch CASTLE_HALL_ENABLED, or ?hall=1 / ?hall=0 (?castle= works too). Read ONCE; no
// Settings row, no save field. The rule is shared castle.ts castleOnOf (tested there). It needs the castle square (the gate is there).
import { castleOnOf } from '@pixel-hotel/shared';
import { squareEnabled } from '../square/squareFlag.ts';
import { pageSearch } from '../../api/pageQuery.ts';

let cached: boolean | null = null;

/** True when the great hall is on for this page (read once at the first call). */
export function hallOn(): boolean {
  if (cached === null) {
    let q: string | null = null;
    try {
      const p = new URLSearchParams(pageSearch());
      q = p ? (p.get('hall') ?? p.get('castle')) : null;
    } catch {
      q = null;
    }
    cached = castleOnOf(q) && squareEnabled();
  }
  return cached;
}

/** Tests only: forget the cached read (or set one). */
export function setHallOnForTest(on: boolean | null): void {
  cached = on;
}
