// EF10 EVENT FRAME (docs/RESEARCH-EVENTS-FIVE-GAMES.md 4.2). One data table (shared/data/events.json) says which events run when and
// what each one turns on; a new event is then a data row + its models. Pure: time is passed in (UTC ms), nothing reads a clock.
// OFF (config EVENT_FRAME_ENABLED false): built BESIDE the live Midwinter path (events/midwinter.ts); nothing in the game reads the frame
// yet, and while the flag is off it answers "no event" for every date. Midwinter Lights is row 1 and the tests prove the frame gives
// exactly its live window. Switch-over (January) = midwinter.ts asks the frame instead of its own config window.
import data from '../../data/events.json';
import { EVENT_FRAME_ENABLED } from '../config.ts';

export type EventKind = 'week' | 'day' | 'fair';
/** The play hooks an event can listen to (the existing loops; P2: events ride the old loops). */
export type EventHook = 'serve' | 'serveTag' | 'lanternLit' | 'treeFelled';

export interface EventTask {
  id: string;
  on: EventHook;
  /** serveTag: the riddle tag the served item must carry. */
  tag?: string;
  goal: number;
}

export interface EventEarn {
  on: EventHook;
  tag?: string;
  n: number;
}

export interface EventStallRow {
  item: string;
  /** In tickets (the event's ticket item), never gems, gold or money. */
  price: number;
  /** How many ONE player may buy this event (the hidden limit). */
  stock: number;
}

export interface EventDef {
  id: string;
  name: string;
  /** "{year}" becomes the year the window starts in ("Midwinter Lights 2026"). */
  label: string;
  kind: EventKind;
  /** Kill switch per row. */
  enabled: boolean;
  /** Month-day UTC, both inclusive; to < from wraps the new year. */
  window: { from: string; to: string };
  /** The first and last year a window may START in (to missing = every year from `from`). */
  years: { from: number; to?: number };
  /** seasons.json id (the outdoor look). */
  season?: string;
  /** squareFestivals.json season (the square's dressing). */
  dressing?: string;
  host?: { name: string; role: string; at: string };
  /** Event-only recipes (drinks.json `event` = this row's id). */
  recipes: string[];
  /** Items a loop hands out while the event runs. */
  drops: { on: EventHook; item: string; n: number }[];
  tasks: EventTask[];
  /** The fixed reward for finishing every task. */
  rewards: { furniture: string[]; materials: Record<string, number> };
  ticket?: { item: string; earn: EventEarn[]; streak?: { gapMs: number; every: number; bonus: number } };
  stall: EventStallRow[];
}

export const EVENT_DEFS: readonly EventDef[] = (data as unknown as { events: EventDef[] }).events;

const DAY_MS = 86_400_000;

/** "MM-DD" -> month (1-12) and day, or null when not a real day of every year (02-29 is refused: it does not exist every year). */
export function parseMonthDay(s: string): { m: number; d: number } | null {
  const hit = /^(\d\d)-(\d\d)$/.exec(s);
  if (!hit) return null;
  const m = Number(hit[1]);
  const d = Number(hit[2]);
  if (m < 1 || m > 12 || d < 1) return null;
  const probe = new Date(Date.UTC(2027, m - 1, d)); // 2027: not a leap year
  return probe.getUTCMonth() === m - 1 && probe.getUTCDate() === d ? { m, d } : null;
}

/** True when the window runs past 31 Dec into the next year. */
export function windowWraps(def: Pick<EventDef, 'window'>): boolean {
  const a = parseMonthDay(def.window.from)!;
  const b = parseMonthDay(def.window.to)!;
  return b.m < a.m || (b.m === a.m && b.d < a.d);
}

/** The window that starts in `startYear`: [startMs, endMs) in UTC ms (endMs = 00:00 of the day after `to`). */
export function eventWindowFor(def: Pick<EventDef, 'window'>, startYear: number): { startMs: number; endMs: number } {
  const a = parseMonthDay(def.window.from)!;
  const b = parseMonthDay(def.window.to)!;
  const endYear = windowWraps(def) ? startYear + 1 : startYear;
  return { startMs: Date.UTC(startYear, a.m - 1, a.d), endMs: Date.UTC(endYear, b.m - 1, b.d) + DAY_MS };
}

function yearAllowed(def: Pick<EventDef, 'years'>, y: number): boolean {
  return y >= def.years.from && (def.years.to === undefined || y <= def.years.to);
}

/** The window of `def` that holds `at` (ignoring every switch), with the year it started in; null when none does. */
export function eventWindowAt(def: Pick<EventDef, 'window' | 'years'>, at: number): { startMs: number; endMs: number; year: number } | null {
  const y = new Date(at).getUTCFullYear();
  for (const start of [y - 1, y]) {
    if (!yearAllowed(def, start)) continue;
    const w = eventWindowFor(def, start);
    if (at >= w.startMs && at < w.endMs) return { ...w, year: start };
  }
  return null;
}

export interface FrameOptions {
  /** The frame's master switch (default EVENT_FRAME_ENABLED). Tests pass true to see what the frame WOULD do. */
  frame?: boolean;
  /** Debug / URL overrides (e.g. ?season=midwinter): these ids run whatever the date, never past a kill switch. */
  force?: readonly string[];
}

/** Does `def` run at `at`? Master switch and row switch first, then the override or the dated window. */
export function eventActive(def: EventDef, at: number, opts: FrameOptions = {}): boolean {
  if (!(opts.frame ?? EVENT_FRAME_ENABLED) || !def.enabled) return false;
  return (opts.force ?? []).includes(def.id) || eventWindowAt(def, at) !== null;
}

/** Every event that runs at `at`, in data order. */
export function activeEvents(at: number, opts: FrameOptions = {}, defs: readonly EventDef[] = EVENT_DEFS): EventDef[] {
  return defs.filter((d) => eventActive(d, at, opts));
}

export function getEventDef(id: string, defs: readonly EventDef[] = EVENT_DEFS): EventDef | undefined {
  return defs.find((d) => d.id === id);
}

/** The label with its year: the year the window starts in ("Midwinter Lights 2026"). */
export function eventLabel(def: Pick<EventDef, 'label'>, startYear: number): string {
  return def.label.replace('{year}', String(startYear));
}

/** What a running event turns on (the hooks the game reads once the frame is switched on). */
export interface EventEnables {
  season: string | null;
  dressing: string | null;
  recipes: string[];
  tasks: EventTask[];
  ticket: string | null;
  stall: string[];
  host: string | null;
}

export function eventEnables(def: EventDef): EventEnables {
  return {
    season: def.season ?? null,
    dressing: def.dressing ?? null,
    recipes: [...def.recipes],
    tasks: def.tasks.map((t) => ({ ...t })),
    ticket: def.ticket?.item ?? null,
    stall: def.stall.map((r) => r.item),
    host: def.host?.name ?? null,
  };
}

/** Every LIMITED id of a row (rewards, stall, ticket, recipes, drops): Book keepsakes (book.ts isBookKeepsake, EF16). */
export function eventLimitedIds(def: EventDef): string[] {
  return [
    ...def.rewards.furniture,
    ...Object.keys(def.rewards.materials),
    ...def.stall.map((r) => r.item),
    ...(def.ticket ? [def.ticket.item] : []),
    ...def.recipes,
    ...def.drops.map((d) => d.item),
  ];
}

export interface EventView {
  id: string;
  name: string;
  label: string;
  kind: EventKind;
  startMs: number;
  endMs: number;
  enables: EventEnables;
}

/** The running events with their dated label and window (a forced one outside its dates shows the next window that may start). */
export function eventViews(at: number, opts: FrameOptions = {}, defs: readonly EventDef[] = EVENT_DEFS): EventView[] {
  return activeEvents(at, opts, defs).map((def) => {
    const w = eventWindowAt(def, at) ?? { ...eventWindowFor(def, Math.max(def.years.from, new Date(at).getUTCFullYear())), year: Math.max(def.years.from, new Date(at).getUTCFullYear()) };
    return { id: def.id, name: def.name, label: eventLabel(def, w.year), kind: def.kind, startMs: w.startMs, endMs: w.endMs, enables: eventEnables(def) };
  });
}
