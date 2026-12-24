// D-TR7 + EE6 + EV2 TAVERN CALENDAR WALL + WEEKLY ROUND-UP (ROADMAP WAVE D; docs/NOTES.md TAVERN CALENDAR WALL). Pure, read only, no payout.
// The wall shows CALENDAR_WEEKS weeks (Monday 00:00 UTC, as cravings.ts): each week's craved drink + dish and the festivals that touch it
// (the dated events: Midwinter Lights from config MIDWINTER_START_MS / END_MS behind MIDWINTER_ENABLED, plus every season of seasons.json that
// has no event of its own). The round-up line (Monday recap) reads last week from the ledger: tables paid (reason 'tavern', the folded hours
// wholly inside the week count too) and the coins of the live entries, and names last week's and this week's cravings.
import { type RecipeKnower } from './recipeKnown.ts';
import { CALENDAR_WEEKS, FOLD_BUCKET_MS, MIDWINTER_ENABLED, MIDWINTER_END_MS, MIDWINTER_START_MS } from './config.ts';
import { cravings, weekIndexOf, weekStartMs, type WeekCravings } from './cravings.ts';
import { MIDWINTER } from './events/midwinter.ts';
import type { GameState } from './gameState.ts';
import { MATERIAL_TYPES } from './materials.ts';
import { SEASONS, inSeasonWindow } from './seasons.ts';

const DAY_MS = 86_400_000;
const WEEK_MS = 7 * DAY_MS;
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Tue 15 Dec" (UTC). */
export function dayLabel(atMs: number): string {
  const d = new Date(atMs);
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

export interface Festival {
  id: string;
  name: string;
  /** True on a UTC day (the day's 00:00 ms). */
  onDay: (dayMs: number) => boolean;
}

/** The festivals the wall knows: the dated events (switched on) and the seasons without an event of their own. */
export function festivals(): Festival[] {
  const out: Festival[] = [];
  if (MIDWINTER_ENABLED) out.push({ id: MIDWINTER.id, name: MIDWINTER.name, onDay: (d) => d + DAY_MS > MIDWINTER_START_MS && d < MIDWINTER_END_MS });
  for (const s of SEASONS) if (!s.event) out.push({ id: `season:${s.id}`, name: s.name, onDay: (d) => inSeasonWindow(s, d) });
  return out;
}

export interface WeekFestival {
  id: string;
  name: string;
  /** "all week", "from Tue 15 Dec", "until Tue 5 Jan" or "Mon 1 to Wed 3 Mar" style. */
  when: string;
}

export interface CalendarWeek extends WeekCravings {
  festivals: WeekFestival[];
}

/** The festivals that touch the week starting at weekStart (ms), with the days they run that week. */
export function weekFestivals(weekStart: number, list: readonly Festival[] = festivals()): WeekFestival[] {
  const out: WeekFestival[] = [];
  for (const f of list) {
    const days = Array.from({ length: 7 }, (_, i) => weekStart + i * DAY_MS).filter((d) => f.onDay(d));
    if (days.length === 0) continue;
    const first = days[0]!;
    const last = days[days.length - 1]!;
    const when =
      days.length === 7 ? 'all week' : first === weekStart ? `until ${dayLabel(last)}` : last === weekStart + 6 * DAY_MS ? `from ${dayLabel(first)}` : first === last ? `on ${dayLabel(first)}` : `${dayLabel(first)} to ${dayLabel(last)}`;
    out.push({ id: f.id, name: f.name, when });
  }
  return out;
}

/** One wall line: "Midwinter Lights from Tue 15 Dec" / "Midwinter Lights all week". */
export function festivalLine(f: Pick<WeekFestival, 'name' | 'when'>): string {
  return `${f.name} ${f.when}`;
}

/** The calendar wall: this week first, CALENDAR_WEEKS in all; each week's cravings and festivals. */
export function calendarWall(atMs: number, weeks = CALENDAR_WEEKS, list: readonly Festival[] = festivals(), who?: RecipeKnower): CalendarWeek[] {
  const now = weekIndexOf(atMs);
  return Array.from({ length: weeks }, (_, i) => {
    const c = cravings(now + i, who);
    return { ...c, festivals: weekFestivals(c.startMs, list) };
  });
}

/** "Root ale" (falls back to the id). */
const nameOf = (id: string): string => MATERIAL_TYPES.find((m) => m.id === id)?.name ?? id;

export interface WeeklyRoundUp {
  /** Last week's index. */
  week: number;
  /** Tables that paid last week (ledger 'tavern' entries). */
  tablesPaid: number;
  /** The coins (gems) those tables paid, from the entries still in the ledger. */
  coins: number;
  lastCravings: WeekCravings;
  thisCravings: WeekCravings;
  /** The one-line Monday recap for the wall. */
  line: string;
}

/** Last week's tavern in one line (EE6). Read only. */
export function weeklyRoundUp(state: Pick<GameState, 'ledger' | 'quests'> & Partial<Pick<GameState, 'player'>>, atMs: number): WeeklyRoundUp {
  const thisWeek = weekIndexOf(atMs);
  const from = weekStartMs(thisWeek - 1);
  const until = from + WEEK_MS;
  let tablesPaid = 0;
  let coins = 0;
  for (const [h, per] of Object.entries(state.quests.foldedHours ?? {})) {
    const s = Number(h) * FOLD_BUCKET_MS;
    if (s >= from && s + FOLD_BUCKET_MS <= until) tablesPaid += per.tavern?.n ?? 0;
  }
  for (const e of state.ledger) {
    if (e.reason !== 'tavern' || e.at < from || e.at >= until) continue;
    tablesPaid++;
    coins += Math.max(0, e.gemsDelta ?? 0);
  }
  const lastCravings = cravings(thisWeek - 1, state.player);
  const thisCravings = cravings(thisWeek, state.player);
  const now = `This week guests crave ${nameOf(thisCravings.drink)} + ${thisCravings.taste ? `something ${thisCravings.taste}` : nameOf(thisCravings.dish)}.`;
  const line =
    tablesPaid > 0
      ? `Last week: ${tablesPaid} ${tablesPaid === 1 ? 'table' : 'tables'} paid${coins > 0 ? `, ${coins} gems` : ''}. ${now}`
      : `A quiet week last week. ${now}`;
  return { week: thisWeek - 1, tablesPaid, coins, lastCravings, thisCravings, line };
}
