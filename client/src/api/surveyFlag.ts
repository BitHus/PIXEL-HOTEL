// DC2 SURVEYOR'S TASKS flag for this page: the config kill switch SURVEYOR_ENABLED (off) or the trial switch in the address, ?survey=1
// (on) / ?survey=0 (off). Read ONCE; no Settings row, no save field. The rule is shared realm/surveyor.ts surveyOnOf (tested there).
import { surveyOnOf } from '@pixel-hotel/shared';
import { pageSearch } from './pageQuery.ts';

let cached: boolean | null = null;

/** True when the Surveyor is on for this page (read once at the first call). */
export function surveyOn(): boolean {
  if (cached === null) {
    let q: string | null = null;
    try {
      q = new URLSearchParams(pageSearch()).get('survey');
    } catch {
      q = null;
    }
    cached = surveyOnOf(q);
  }
  return cached;
}

/** Tests only: forget the cached read (or set one). */
export function setSurveyOnForTest(on: boolean | null): void {
  cached = on;
}
