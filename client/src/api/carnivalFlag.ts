// L2c CARNIVAL flag for this page: the config kill switch CARNIVAL_ENABLED (off) or the trial switch in the address, ?carnival=1 (on) /
// ?carnival=0 (off). Read ONCE; no Settings row, no save field. The rule is shared carnival.ts carnivalOnOf (tested there).
// Readers: LocalGameAPI (tickets from quests, booths, prizes) and three/ (the town's road to the grounds).
import { carnivalOnOf } from '@pixel-hotel/shared';
import { pageSearch } from './pageQuery.ts';

let cached: boolean | null = null;

/** True when the carnival is on for this page (read once at the first call). */
export function carnivalOn(): boolean {
  if (cached === null) {
    let q: string | null = null;
    try {
      q = new URLSearchParams(pageSearch()).get('carnival');
    } catch {
      q = null;
    }
    cached = carnivalOnOf(q);
  }
  return cached;
}

/** Tests only: forget the cached read (or set one). */
export function setCarnivalOnForTest(on: boolean | null): void {
  cached = on;
}
