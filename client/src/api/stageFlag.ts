// STAGED DISCOVERY flag for this page: the config kill switch STAGING_ENABLED, or ?stage=0 (everything open, e2e and testers) / ?stage=1.
// Read ONCE; no save field. The rule is shared staging.ts stagingOnOf (tested there). Reader: LocalGameAPI getStaging.
import { stagingOnOf } from '@pixel-hotel/shared';
import { pageSearch } from './pageQuery.ts';

let cached: boolean | null = null;

/** True when staged discovery is on for this page (read once at the first call). */
export function stagingOn(): boolean {
  if (cached === null) {
    let q: string | null = null;
    try {
      q = new URLSearchParams(pageSearch()).get('stage');
    } catch {
      q = null;
    }
    cached = stagingOnOf(q);
  }
  return cached;
}

/** Tests only: forget the cached read (or set one). */
export function setStagingOnForTest(on: boolean | null): void {
  cached = on;
}
