// L2c CARNIVAL (owner L14/L14b/L14d, docs/PLAN-WHOLE-GAME.md): the pure opening rule and the ticket reward line. Time is passed in (UTC ms), no Date.now.
// Open every evening 18:00-23:00 UTC and all weekend (Sat + Sun). Everything is behind CARNIVAL_ENABLED (false: never open, no tickets).
import {
  CARNIVAL_ENABLED,
  CARNIVAL_EVENING_END_HOUR,
  CARNIVAL_EVENING_START_HOUR,
  CARNIVAL_TICKET_PER_QUEST,
  CARNIVAL_WEEKEND_DAYS,
} from './config.ts';

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

/** The opening window (UTC ms, end exclusive) of the UTC day starting at dayStart. */
export function carnivalWindowOfDay(dayStart: number): { start: number; end: number } {
  const weekend = CARNIVAL_WEEKEND_DAYS.includes(new Date(dayStart).getUTCDay());
  if (weekend) return { start: dayStart, end: dayStart + DAY_MS };
  return { start: dayStart + CARNIVAL_EVENING_START_HOUR * HOUR_MS, end: dayStart + CARNIVAL_EVENING_END_HOUR * HOUR_MS };
}

/** The schedule alone (ignores the flag): is the grounds' clock open at nowMs? */
export function carnivalScheduleOpen(nowMs: number): boolean {
  const w = carnivalWindowOfDay(Math.floor(nowMs / DAY_MS) * DAY_MS);
  return nowMs >= w.start && nowMs < w.end;
}

/** Is the carnival open now? False whenever the flag is off. */
export function isCarnivalOpen(nowMs: number, enabled: boolean = CARNIVAL_ENABLED): boolean {
  return enabled && carnivalScheduleOpen(nowMs);
}

/** When the grounds next open (UTC ms): nowMs while open, else the next window start. null while the flag is off. */
export function nextOpening(nowMs: number, enabled: boolean = CARNIVAL_ENABLED): number | null {
  if (!enabled) return null;
  if (carnivalScheduleOpen(nowMs)) return nowMs;
  const today = Math.floor(nowMs / DAY_MS) * DAY_MS;
  for (let d = 0; d <= 8; d++) {
    const w = carnivalWindowOfDay(today + d * DAY_MS);
    if (w.end > nowMs && w.start > nowMs) return w.start;
  }
  return null;
}

/** L14b: carnival tickets one finished quest / board request adds (a plain bag item, never gems or gold). 0 while the flag is off. */
export function carnivalTicketsForQuest(enabled: boolean = CARNIVAL_ENABLED): number {
  return enabled ? CARNIVAL_TICKET_PER_QUEST : 0;
}

/** The reward line a quest card shows for the ticket (null when there is none). */
export function carnivalTicketRewardLine(enabled: boolean = CARNIVAL_ENABLED): string | null {
  const n = carnivalTicketsForQuest(enabled);
  return n > 0 ? `+${n} carnival ticket${n === 1 ? '' : 's'}` : null;
}
