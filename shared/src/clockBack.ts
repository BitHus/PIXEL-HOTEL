// A CLOCK THAT RAN AHEAD (27 Dec, audit saves-en-geld.md 7 and 8): once-a-day things remember the day they were used. A day a little later than
// today still counts as used (moving the clock back never pays twice), but a day far ahead was a wrong device clock: an honest player whose
// clock once stood a month ahead must not find everything closed for that month. Pure: days and times are passed in.

/** A remembered day at most this many days after today counts as used; one further ahead is read as a clock mistake. */
export const CLOCK_AHEAD_DAYS = 2;
const DAY_MS = 86_400_000;

/** True when a thing last used on `seenDay` (a day number) is used up today. */
export const dayUsed = (seenDay: number | undefined, today: number): boolean => seenDay !== undefined && seenDay >= today && seenDay <= today + CLOCK_AHEAD_DAYS;

/** True when a day key (YYYY-MM-DD) lies too far after today to be believed. */
export const keyTooFarAhead = (key: string, todayKey: string): boolean =>
  key > todayKey && !(Date.parse(`${key}T00:00:00Z`) - Date.parse(`${todayKey}T00:00:00Z`) <= CLOCK_AHEAD_DAYS * DAY_MS);

/** The day that counts: today, or the latest believable day already seen. */
export function latestDayKey(todayKey: string, seen: readonly (string | undefined)[]): string {
  let d = todayKey;
  for (const k of seen) if (k !== undefined && k > d && !keyTooFarAhead(k, todayKey)) d = k;
  return d;
}
