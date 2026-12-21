// W0 / W1a BIG WORLD dev word (vault 02 Spelwereld 'Grote wereld' 10): ?world=big walks the roads out of the castle square's gates and
// moves the hand-over to South Beach and the fair grounds to the END of those roads (shared townRoads.ts). A trial word: read through
// pageSearch, so it counts only on the dev server and local hosts (api/pageQuery.ts URL WORDS); no Settings row, no save field, no server
// change (the live square still ends at the gates: townRoads.test.ts W0 SERVER PRESENCE BOUNDS). Read ONCE per page.
import { pageSearch } from '../../api/pageQuery.ts';

/** Pure: true only for the exact word `big`. */
export const bigWorldOf = (q: string | null): boolean => q === 'big';

let cached: boolean | null = null;

/** True when the big world is on for this page. */
export function bigWorld(): boolean {
  if (cached === null) {
    try {
      cached = bigWorldOf(new URLSearchParams(pageSearch()).get('world'));
    } catch {
      cached = false;
    }
  }
  return cached;
}

/** Tests only: forget the cached read (or set one). */
export function setBigWorldForTest(on: boolean | null): void {
  cached = on;
}
