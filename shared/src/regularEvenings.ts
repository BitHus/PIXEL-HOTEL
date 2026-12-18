// PLAN-TAVERN-FEEL Slice B: REGULARS HAVE EVENINGS (docs/PLAN-TAVERN-FEEL.md section 3). Pure: the time is passed in, no rng, no money.
// Every regular has two evenings a week (regulars.json `days`, 0 Sun .. 6 Sat, UTC like cravings.ts; friends share one). On their evening
// they come first in the existing rotation (regulars.ts pickRegular `tonight`): the count of regulars per hour does not change. They say
// an evening line coming in and, now and then, name their next evening going out. The Regulars fold shows who comes tonight and each met
// regular's evenings. Guardrails: no streak, no "you missed them", nothing counts visits per week, no reward for a full evening.
import data from '../data/regulars.json';
import { REGULAR_BIG_EVENING, REGULAR_EVENING_HOUR_UTC, REGULAR_SEE_YOU_EVERY } from './config.ts';
import { REGULARS, regularVisits, type Regular } from './regulars.ts';
import type { SeenMap } from './types.ts';

const DAY_MS = 86_400_000;
export const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
export const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

const EVENING = (data as unknown as { evening: { arrive: string[]; leave: string[] } }).evening;

/** The UTC weekday (0 Sun .. 6 Sat) of a time. */
export function weekdayOf(atMs: number): number {
  return (((Math.floor(atMs / DAY_MS) + 4) % 7) + 7) % 7; // 1 Jan 1970 was a Thursday
}

/** The regular's evenings (sorted, no doubles). */
export function eveningsOf(r: Pick<Regular, 'days'>): number[] {
  return [...new Set((r.days ?? []).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => a - b);
}

/** Is this weekday the regular's evening? On the big evening (config, when set) every MET regular counts. */
export function isEvening(r: Regular, weekday: number, met: boolean, big: number | null = REGULAR_BIG_EVENING): boolean {
  return eveningsOf(r).includes(weekday) || (big !== null && weekday === big && met);
}

/** The ids of the regulars whose evening it is at this time (guests.ts passes them to pickRegular). `seen` only matters for the big evening. */
export function regularsTonight(atMs: number, seen: SeenMap = {}, big: number | null = REGULAR_BIG_EVENING): string[] {
  const d = weekdayOf(atMs);
  return REGULARS.filter((r) => isEvening(r, d, regularVisits(seen, r.id) > 0, big)).map((r) => r.id);
}

/** The MET regulars of a weekday, for the fold (unmet ones are never listed: no grey checklist). */
export function regularsOn(weekday: number, seen: SeenMap, big: number | null = REGULAR_BIG_EVENING): Regular[] {
  return REGULARS.filter((r) => regularVisits(seen, r.id) > 0 && isEvening(r, weekday, true, big));
}

/** The regular's next evening after the day of atMs (never today), as a weekday; null when they have none. */
export function nextEvening(r: Pick<Regular, 'days'>, atMs: number): number | null {
  const days = eveningsOf(r);
  if (days.length === 0) return null;
  const today = weekdayOf(atMs);
  for (let i = 1; i <= 7; i++) if (days.includes((today + i) % 7)) return (today + i) % 7;
  return null;
}

/** The evening hello; `n` (the visit count) picks it, so the same visit says the same. */
export function eveningArriveLine(n: number): string {
  return EVENING.arrive[Math.abs(Math.floor(n)) % EVENING.arrive.length] ?? '';
}

/** "See you Thursday." on every REGULAR_SEE_YOU_EVERY-th visit, else null (and null for a regular without evenings). */
export function seeYouLine(r: Pick<Regular, 'days'>, atMs: number, n: number): string | null {
  const k = Math.abs(Math.floor(n));
  if (REGULAR_SEE_YOU_EVERY <= 0 || k % REGULAR_SEE_YOU_EVERY !== 0) return null;
  const d = nextEvening(r, atMs);
  if (d === null) return null;
  const t = EVENING.leave[Math.floor(k / REGULAR_SEE_YOU_EVERY) % EVENING.leave.length] ?? '';
  return t ? t.replace('{day}', WEEKDAY_NAMES[d]!) : null;
}

/** The fold's line: "Tonight: Hob Wicket, Tam Rook" (met regulars of today only), or null when none of them. */
export function tonightLine(atMs: number, seen: SeenMap, big: number | null = REGULAR_BIG_EVENING): string | null {
  const names = regularsOn(weekdayOf(atMs), seen, big).map((r) => r.name);
  return names.length > 0 ? `Tonight: ${names.join(', ')}` : null;
}

/** "Mon, Thu" for a regular's row. */
export function eveningsLabel(r: Pick<Regular, 'days'>): string {
  return eveningsOf(r).map((d) => WEEKDAY_SHORT[d]).join(', ');
}

/**
 * IDEAS B11 ASKED AFTER YOU (welcome back card, awaySummary.ts): the latest regular's evening (REGULAR_EVENING_HOUR_UTC on one of their days)
 * that passed while the game was closed, as ONE met regular (unmet ones never: no checklist). Several met regulars that evening: the day
 * number picks one, so the same gap always names the same face. Looks back at most 7 days. Warm only: nothing was missed or lost, it pays
 * nothing and nothing counts. Null when no evening of a met regular fell in (lastSeenMs, nowMs].
 */
export function askedAfterYou(seen: SeenMap, lastSeenMs: number, nowMs: number, big: number | null = REGULAR_BIG_EVENING): { regular: Regular; weekday: number } | null {
  if (!(nowMs > lastSeenMs)) return null;
  const today = Math.floor(nowMs / DAY_MS);
  for (let day = today; day >= today - 7; day--) {
    const at = day * DAY_MS + REGULAR_EVENING_HOUR_UTC * 3_600_000;
    if (at > nowMs) continue;
    if (at <= lastSeenMs) break;
    const met = regularsOn(weekdayOf(at), seen, big);
    if (met.length > 0) return { regular: met[((day % met.length) + met.length) % met.length]!, weekday: weekdayOf(at) };
  }
  return null;
}

/** The welcome back line for askedAfterYou. */
export function askedAfterYouLine(name: string, weekday: number): string {
  return `${name} came by on ${WEEKDAY_NAMES[((weekday % 7) + 7) % 7]} evening and asked after you.`;
}
