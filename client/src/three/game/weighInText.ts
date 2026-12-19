// F-C THE WEEKLY WEIGH-IN, words only (the rule is shared/src/weighIn.ts): the wait line under the fishing bar and the catch card's
// last line. Pure, no three.js.
import { formatWeight, type FishUpdate, type WeighInView } from '@pixel-hotel/shared';

const MARK_NAME = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold' } as const;

/** While the line waits: this week's fish and the next mark ('' once every mark is reached or the weigh-in is off). */
export function weighInWaitText(v: WeighInView | null): string {
  if (!v || !v.next) return '';
  const best = v.bestG > 0 ? ` (best ${formatWeight(v.bestG)})` : '';
  return `Weigh-in: a ${v.targetName.toLowerCase()} over ${formatWeight(v.next.g)}${best}`;
}

/** Once every mark of the week is reached: next week's fish, shown ahead ('' while a mark is open or the weigh-in is off). */
export function weighInDoneText(v: WeighInView | null): string {
  return v && !v.next ? `Weigh-in done. Next week: a ${v.nextWeekName.toLowerCase()}` : '';
}

/** The catch card's line for this week's fish: a mark passed (with its prize) first, else a new best of the week; null = nothing new. */
export function weighInCatchText(w: FishUpdate['weighIn']): string | null {
  if (!w) return null;
  const last = w.marks[w.marks.length - 1];
  if (last) return `Weigh-in: ${MARK_NAME[last.id]} mark! +${w.marks.map((m) => m.prize).join(', ')}`;
  return w.best ? `Weigh-in: ${formatWeight(w.bestG)}, your best this week` : null;
}
