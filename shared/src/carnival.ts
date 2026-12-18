// L2c CARNIVAL (owner L14/L14b/L14d, docs/PLAN-WHOLE-GAME.md): the pure opening rule and the ticket reward line. Time is passed in (UTC ms), no Date.now.
// Small version (KEUZE-14DEC 5): always open (CARNIVAL_ALWAYS_OPEN); with it false, every evening 18:00-23:00 UTC and all weekend (Sat + Sun). Everything is behind CARNIVAL_ENABLED (false: never open, no tickets).
import {
  CARNIVAL_ALWAYS_OPEN,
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

/** The schedule alone (ignores the flag): is the grounds' clock open at nowMs? Always true while alwaysOpen (the small version). */
export function carnivalScheduleOpen(nowMs: number, alwaysOpen: boolean = CARNIVAL_ALWAYS_OPEN): boolean {
  if (alwaysOpen) return true;
  const w = carnivalWindowOfDay(Math.floor(nowMs / DAY_MS) * DAY_MS);
  return nowMs >= w.start && nowMs < w.end;
}

/** Is the carnival open now? False whenever the flag is off. */
export function isCarnivalOpen(nowMs: number, enabled: boolean = CARNIVAL_ENABLED, alwaysOpen: boolean = CARNIVAL_ALWAYS_OPEN): boolean {
  return enabled && carnivalScheduleOpen(nowMs, alwaysOpen);
}

/** When the grounds next open (UTC ms): nowMs while open, else the next window start. null while the flag is off. */
export function nextOpening(nowMs: number, enabled: boolean = CARNIVAL_ENABLED, alwaysOpen: boolean = CARNIVAL_ALWAYS_OPEN): number | null {
  if (!enabled) return null;
  if (carnivalScheduleOpen(nowMs, alwaysOpen)) return nowMs;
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

/** L14b: tickets one commission-board hand-in adds (same number as a quest: CARNIVAL_TICKET_PER_QUEST). 0 while the flag is off.
 * Bounded per day by the board's own COMMISSION_HANDINS_PER_DAY (commissions.ts handInRefusal 'day_limit'). */
export function carnivalTicketsForCommission(enabled: boolean = CARNIVAL_ENABLED): number {
  return carnivalTicketsForQuest(enabled);
}

/** L14b: tickets one errand adds (same number as a quest). 0 while the flag is off. Bounded by the errands themselves: each errand of
 * errands.json can be done ONCE per save (errands.ts errandDone), so this is a one-time supply, not a daily one. */
export function carnivalTicketsForErrand(enabled: boolean = CARNIVAL_ENABLED): number {
  return carnivalTicketsForQuest(enabled);
}

/** The reward line a quest card shows for the ticket (null when there is none). */
export function carnivalTicketRewardLine(enabled: boolean = CARNIVAL_ENABLED): string | null {
  return carnivalTicketWords(carnivalTicketsForQuest(enabled));
}

/** '+1 carnival ticket' / '+2 carnival tickets' for a toast or a card; null for none. */
export function carnivalTicketWords(n: number): string | null {
  return n > 0 ? `+${n} carnival ticket${n === 1 ? '' : 's'}` : null;
}

// ---------- L2c CLIENT + WIRING (4 Dec) ----------

/**
 * The carnival flag of ONE page (the pure pattern of realm/lifeFlags.ts lifeFlagsOf): `?carnival=1` turns it on for that page, `?carnival=0`
 * off, anything else keeps the config value. `query` = the value of `carnival` in the address (null when absent).
 */
export function carnivalOnOf(query: string | null, flag: boolean = CARNIVAL_ENABLED): boolean {
  if (query === '1') return true;
  if (query === '0') return false;
  return flag;
}

const two = (n: number): string => String(n).padStart(2, '0');

/** HH:MM of a UTC ms in the player's zone (tzOffsetMin = Date.getTimezoneOffset(): minutes BEHIND UTC, clamped like questBoard dayInfo). */
export function carnivalClock(atMs: number, tzOffsetMin: number): string {
  const tz = Math.max(-840, Math.min(720, Number.isFinite(tzOffsetMin) ? Math.trunc(tzOffsetMin) : 0));
  const d = new Date(atMs - tz * 60_000);
  return `${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`;
}

export interface CarnivalGateSign {
  open: boolean;
  /** The words on the gate sign: 'Open' or 'Opens at 18:00' (the player's own clock). */
  sign: string;
  /** One calm line for the toast at the gate. No pressure words. */
  line: string;
}

/** What the gate sign says at nowMs. The gate stays shut while closed; the sign only names the next opening. */
export function carnivalGateSign(nowMs: number, tzOffsetMin: number, enabled: boolean = CARNIVAL_ENABLED, alwaysOpen: boolean = CARNIVAL_ALWAYS_OPEN): CarnivalGateSign {
  if (isCarnivalOpen(nowMs, enabled, alwaysOpen)) return { open: true, sign: 'Open', line: 'The carnival is open. Come on in.' };
  const next = nextOpening(nowMs, enabled, alwaysOpen);
  if (next === null) return { open: false, sign: 'Closed', line: 'The carnival is still being set up.' };
  const at = carnivalClock(next, tzOffsetMin);
  return { open: false, sign: `Opens at ${at}`, line: `The gate is shut for now. The carnival opens at ${at}.` };
}
