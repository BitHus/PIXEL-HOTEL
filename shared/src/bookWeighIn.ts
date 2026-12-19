// BOOK WEIGH-IN RECORD (19 Dec): the Book's Fish tab remembers the weekly weigh-ins (weighIn.ts) as one calm show-off line. Pure, read
// only: it reads the marks weighIn.ts already keeps in Player.seen ('weighcm:<week>' = best cm that week, 'weighin:<week>' = marks paid),
// writes nothing, pays nothing (no SAVE field, no ledger).

import { WEIGH_IN_ENABLED, WEIGH_IN_MARKS } from './config.ts';
import type { SeenMap } from './types.ts';
import { type WeighMarkId, weighCmKey, weighInTarget, weighInView, weighPaidKey } from './weighIn.ts';

export interface WeighInBest {
  week: number;
  name: string;
  cm: number;
  /** The highest mark that week, or null when no mark was reached. */
  mark: WeighMarkId | null;
}

export interface WeighInRecord {
  /** Weeks in which the week's fish was weighed in at least once. */
  weeks: number;
  /** The best week: the highest mark, then the catch nearest the top of its fish's size range, then the latest week. */
  best: WeighInBest | null;
}

const CM_KEY = /^weighcm:(-?\d+)$/;

/** Every weigh-in week the save remembers, summed up. */
export function weighInRecord(seen: SeenMap): WeighInRecord {
  let weeks = 0;
  let best: (WeighInBest & { paid: number; share: number }) | null = null;
  for (const key of Object.keys(seen)) {
    const m = CM_KEY.exec(key);
    if (!m) continue;
    const week = Number(m[1]);
    const cm = seen[weighCmKey(week)]?.count ?? 0;
    if (!(cm > 0)) continue;
    weeks++;
    const paid = Math.min(WEIGH_IN_MARKS.length, Math.max(0, seen[weighPaidKey(week)]?.count ?? 0));
    const fish = weighInTarget(week);
    const lo = fish.minCm ?? 0;
    const hi = fish.maxCm ?? lo;
    const share = hi > lo ? (cm - lo) / (hi - lo) : 0;
    const better = !best || paid > best.paid || (paid === best.paid && (share > best.share || (share === best.share && week > best.week)));
    if (better) best = { week, name: fish.name, cm, mark: paid > 0 ? WEIGH_IN_MARKS[paid - 1]!.id : null, paid, share };
  }
  return { weeks, best: best ? { week: best.week, name: best.name, cm: best.cm, mark: best.mark } : null };
}

/** BOOK NEXT WEIGH-IN (19 Dec): the Fish tab's look-ahead ('Next week's weigh-in fish: the copper trout.'); null while it is off. */
export function weighInNextLine(seen: SeenMap, at: number): string | null {
  const v = weighInView(seen, at);
  return v ? `Next week's weigh-in fish: the ${v.nextWeekName.toLowerCase()}.` : null;
}

/** The Fish tab's line ('Weigh-ins: 3 weeks. Best: Perch, 41 cm, gold mark.'), or null before the first weigh-in / while it is off. */
export function weighInBookLine(seen: SeenMap): string | null {
  if (!WEIGH_IN_ENABLED) return null;
  const r = weighInRecord(seen);
  if (r.weeks === 0 || !r.best) return null;
  const b = r.best;
  return `Weigh-ins: ${r.weeks} ${r.weeks === 1 ? 'week' : 'weeks'}. Best: ${b.name}, ${b.cm} cm${b.mark ? `, ${b.mark} mark` : ''}.`;
}
