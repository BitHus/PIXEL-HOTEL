// L2e TOWN PARK flag for this page (docs/PLAN-TOWN-PARK.md): the kill switch TOWN_PARK_ENABLED or ?park=1 / ?park=0 in the address. Read ONCE;
// no Settings row, no save field. The rule is shared townPark.ts parkOnOf (tested there). Readers: the square (its west road), the lakeside
// (the park dressing and its gate back), the Travel pin and the place ribbon (the name).
import { lakePlaceName, parkOnOf } from '@pixel-hotel/shared';
import { squareEnabled } from './squareFlag.ts';
import { pageSearch } from '../../api/pageQuery.ts';

let cached: boolean | null = null;

/** True when the town park is on for this page (read once at the first call). It needs the castle square (its road leaves from there). */
export function parkOn(): boolean {
  if (cached === null) {
    let q: string | null = null;
    try {
      q = new URLSearchParams(pageSearch()).get('park');
    } catch {
      q = null;
    }
    cached = parkOnOf(q) && squareEnabled();
  }
  return cached;
}

/** The lakeside's name for this page: 'Town park' or 'Lake and woods'. */
export const lakeName = (): string => lakePlaceName(parkOn());

/** Tests only: forget the cached read (or set one). */
export function setParkOnForTest(on: boolean | null): void {
  cached = on;
}
