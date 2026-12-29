// TUT-2 part 3 (OA-15): daily quests, event quests and achievements.
// Progress is COUNTED from the ledger (entries with a reason, at >= the start of the day / event / ever), so no counters are saved:
// GameState.quests.claimed holds only what was paid. Dailies: dailyCount picked by a pure seeded rule from the date passed in; no streaks,
// no penalty, no countdown, nothing to buy (CLAUDE.md 13). Rewards are small gems (ECON-1, were gold) through applyChange reason 'quest'.

import questData from '../data/quests.json';
import { FOLD_BUCKET_MS, HINTS, STARTER_DAILY_DAYS, midwinterWindow } from './config.ts';
import { midwinterOpen, midwinterYear } from './events/midwinter.ts';
import type { GameState } from './gameState.ts';
import { applyChange } from './ledger.ts';
import { carnivalTicketsForQuest } from './carnival.ts';
import { CARNIVAL_ENABLED } from './config.ts';
import { grantXp } from './xp.ts';
import { entryDead, entryMade } from './ledgerFold.ts';
import type { StageId } from './staging.ts';

export type QuestMeasure = 'count' | 'made';
export interface QuestDef {
  id: string;
  text: string;
  reasons: string[];
  /** 'count' (default) = ledger entries; 'made' = entries that put something in the bag (a collected batch). */
  measure?: QuestMeasure;
  target: number;
  gems: number;
  area?: string;
  minLevel?: number;
  /** A run that ended in death or an Abandon does not count (only 'left' runs). */
  notDead?: boolean;
  /** LW2: only entries whose note contains this count (e.g. '@realm@' = on the land). Folded counters keep no notes, so they never count. */
  note?: string;
  /** LW2: the quest is drawn only while this feature is on ('finds' = LW3 daily wild finds). */
  needs?: 'finds';
}

/**
 * LW2 LAND JOBS: what the daily pool may hold. `land` = the area 'land' quests join (LAND_JOBS_ENABLED or ?life=1, and the realm is the gen 2
 * island); `finds` = quests that need the daily wild finds join too. Missing = neither (the pool of before LW2, so old days keep their picks).
 */
export interface DailyPoolOpts {
  land?: boolean;
  finds?: boolean;
  /** LF8: a starter day (isStarterDay): the pool is QUEST_DATA.starter, things the guide taught; `land` and `finds` do not apply then. */
  starter?: boolean;
  /**
   * AD7 #2 STAGED DISCOVERY: the staged things this save shows (staging.ts unlocked), passed ONLY for a staged save (undefined = all open,
   * the picks of before). A daily or event quest whose place is not open yet is swapped for one the player can do (questOpen).
   */
  open?: readonly StageId[];
}

/**
 * AD7 #2: the places a ledger reason can happen in (any one open is enough: trees fall and fish bite in the park AND on the land).
 * A reason not listed happens in the tavern, the square or the hotel, which are always open.
 */
const REASON_PLACES: Readonly<Record<string, readonly StageId[]>> = {
  dungeon_bank: ['crypt'],
  mine_bank: ['mine'],
  craft: ['workshop'],
  fish: ['lake', 'land'],
  chop: ['lake', 'land'],
  plant: ['land'],
  harvest: ['land'],
  splice: ['land'],
  block_break: ['land'],
  wild_find: ['land'],
};

/** AD7 #2: can this quest be done with these staged things open? Area 'land' needs the land; every reason needs one of its places open. */
export function questOpen(q: QuestDef, open: readonly StageId[]): boolean {
  if (q.area === 'land' && !open.includes('land')) return false;
  return q.reasons.every((r) => {
    const places = REASON_PLACES[r];
    return !places || places.some((p) => open.includes(p));
  });
}

/** The daily pool for these options (area 'land' only with `land`, a `needs: 'finds'` quest only with `finds` too; the starter pool on a starter day). */
export function dailyPool(opts: DailyPoolOpts = {}): QuestDef[] {
  if (opts.starter === true) return [...QUEST_DATA.starter];
  return QUEST_DATA.daily.filter((q) => (q.area !== 'land' || opts.land === true) && (q.needs !== 'finds' || opts.finds === true));
}

/** LW2: the pool options of a state: land jobs only on the gen 2 island. `flags` = the page's LIVELY WORLDS flags (jobs, finds). */
export function dailyPoolOf(state: Pick<GameState, 'realm'>, flags: { jobs: boolean; finds: boolean }): DailyPoolOpts {
  const land = flags.jobs && state.realm.gen === 2;
  return { land, finds: land && flags.finds };
}

/**
 * LF8: when the save began: the earliest 'start' ledger entry (createNewPlayer writes one), else the earliest folded hour that holds a
 * 'start' (kept FOLD_HOURS_KEEP), else null (unknown = an old save, never a starter day).
 */
export function saveStartMs(state: Pick<GameState, 'ledger' | 'quests'>): number | null {
  let best = Number.POSITIVE_INFINITY;
  for (const e of state.ledger) if (e.reason === 'start' && e.at < best) best = e.at;
  if (best !== Number.POSITIVE_INFINITY) return best;
  for (const [h, per] of Object.entries(state.quests.foldedHours ?? {})) {
    if (per.start && Number(h) * FOLD_BUCKET_MS < best) best = Number(h) * FOLD_BUCKET_MS;
  }
  return best === Number.POSITIVE_INFINITY ? null : best;
}

/** LF8 STARTER DAILIES: true on the save's first STARTER_DAILY_DAYS local days (the day the save began is day 1). Pure: the day is passed in. */
export function isStarterDay(state: Pick<GameState, 'ledger' | 'quests'>, day: DayInfo): boolean {
  const start = saveStartMs(state);
  if (start === null) return false;
  // Whole local days from the save's start day to today (0 = started today; a start in the future counts as today).
  const daysIn = Math.max(0, Math.ceil((day.startMs - start) / 86_400_000));
  return daysIn < STARTER_DAILY_DAYS;
}
export interface EventDef {
  id: string;
  name: string;
  /** 'MM-DD' (local except Long Nights, which follows midwinterWindow); `to` before `from` wraps over New Year. */
  from: string;
  to: string;
  blurb: string;
  twist: string;
  quests: QuestDef[];
}
export interface QuestData {
  dailyCount: number;
  dailyGemsMax: number;
  daily: QuestDef[];
  /** LF8: the pool of a save's first days (isStarterDay). */
  starter: QuestDef[];
  events: EventDef[];
  achievements: QuestDef[];
}
export const QUEST_DATA = questData as QuestData;

/** The local day: its key 'YYYY-MM-DD' and the ms its midnight started. Pure: the time and the zone offset (Date.getTimezoneOffset, minutes) are passed in. */
export interface DayInfo {
  key: string;
  startMs: number;
  /** Same local day can straddle two UTC dates. Keep the instant for festival quests. */
  nowMs: number;
}
export function dayInfo(nowMs: number, tzOffsetMinRaw: number): DayInfo {
  const tzOffsetMin = Math.max(-840, Math.min(720, Math.round(Number.isFinite(tzOffsetMinRaw) ? tzOffsetMinRaw : 0))); // real zones only
  const local = nowMs - tzOffsetMin * 60_000;
  const dayStartLocal = Math.floor(local / 86_400_000) * 86_400_000;
  return { key: new Date(dayStartLocal).toISOString().slice(0, 10), startMs: dayStartLocal + tzOffsetMin * 60_000, nowMs };
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** The pool in a seeded order for one day key (a pure shuffle by hash). */
function shuffled(pool: readonly QuestDef[], key: string): QuestDef[] {
  return pool
    .map((q) => ({ q, k: hash(`${key}|${q.id}`) }))
    .sort((a, b) => a.k - b.k || (a.q.id < b.q.id ? -1 : 1))
    .map((x) => x.q);
}

/** Days are chained in blocks of this many: a block's first day has nothing to avoid, every later day avoids the two days before it (one rule, no hidden state). */
export const DAILY_BLOCK_DAYS = 30;
/** Dated daily claims stay in the save this many days. */
export const CLAIM_KEEP_DAYS = 14;
const dayIndex = (key: string): number => Math.floor(Date.parse(`${key}T00:00:00Z`) / 86_400_000);

function pickDay(pool: readonly QuestDef[], dayKey: string, recent: ReadonlySet<string>): QuestDef[] {
  const order = shuffled(pool, dayKey);
  const fresh = order.filter((q) => !recent.has(q.id));
  const picked: QuestDef[] = [];
  const areas = new Set<string>();
  const take = (list: QuestDef[], distinct: boolean): void => {
    for (const q of list) {
      if (picked.length >= QUEST_DATA.dailyCount) return;
      if (picked.includes(q) || (distinct && areas.has(q.area ?? q.id))) continue;
      areas.add(q.area ?? q.id);
      picked.push(q);
    }
  };
  // Fresh ones first (other areas, then any), only then what came on the last two days.
  take(fresh, true);
  take(fresh, false);
  take(order, true);
  take(order, false);
  return picked;
}

/**
 * The day's quests: the same date and level always give the same ones; each comes from another area; what was picked on the two days before
 * is left out (inside a DAILY_BLOCK_DAYS block). Pure: only the date and the level go in. Missing a day costs nothing.
 */
export function dailyQuests(dayKey: string, level: number, opts: DailyPoolOpts = {}): QuestDef[] {
  return dailySlots(dayKey, level, opts).map((s) => s.quest);
}

/** One daily slot: its quest and (staged saves only) the slot's fixed stand-in, the quest it shows while its own place is locked. */
export interface DailySlot {
  quest: QuestDef;
  standIn: QuestDef | null;
}

/** dailyQuests with each slot's stand-in (AD7 #2). Same rule; the stand-ins never depend on what is open, so a slot's stand-in is fixed all day. */
export function dailySlots(dayKey: string, level: number, opts: DailyPoolOpts = {}): DailySlot[] {
  // The history chain uses the WHOLE pool (level-free, stage-free), so a level-up or a newly opened place never re-rolls the day; a quest the
  // player cannot do yet is swapped at the end.
  const pool = dailyPool(opts);
  const idx = dayIndex(dayKey);
  const start = idx - (((idx % DAILY_BLOCK_DAYS) + DAILY_BLOCK_DAYS) % DAILY_BLOCK_DAYS);
  const history: string[][] = [];
  let out: QuestDef[] = [];
  for (let d = start; d <= idx; d++) {
    const key = new Date(d * 86_400_000).toISOString().slice(0, 10);
    const recent = new Set([...(history[history.length - 1] ?? []), ...(history[history.length - 2] ?? [])]);
    out = pickDay(pool, key, recent);
    history.push(out.map((q) => q.id));
  }
  // AD7 #2: slot i's stand-in = the i-th quest every save can do (no staged place), in a fixed order for the day, never one already picked.
  const open = opts.open;
  const standIns = open ? shuffled(pool.filter((q) => questOpen(q, [])), `${dayKey}|stand-in`).filter((q) => !out.includes(q)) : [];
  const slots = out.map((q, i) => ({ q, standIn: open ? (standIns[i] ?? null) : null }));
  const firstPass = slots.map((s) => (!open || questOpen(s.q, open) ? s.q : s.standIn));
  const can = (q: QuestDef | null): boolean => q !== null && (q.minLevel ?? 1) <= level;
  if (firstPass.every(can)) return firstPass.map((q, i) => ({ quest: q!, standIn: slots[i]!.standIn }));
  const spare = shuffled(pool, dayKey).filter((q) => (q.minLevel ?? 1) <= level && (!open || questOpen(q, open)) && !out.includes(q) && !firstPass.includes(q));
  const result = firstPass.map((q) => (can(q) ? q : null));
  for (let i = 0; i < result.length; i++) {
    if (result[i]) continue;
    const pick = spare.find((s) => !result.some((r) => r?.area === s.area)) ?? spare[0];
    if (pick) spare.splice(spare.indexOf(pick), 1);
    result[i] = pick ?? null;
  }
  return result.flatMap((q, i) => (q ? [{ quest: q, standIn: slots[i]!.standIn }] : []));
}

interface EventRun {
  event: EventDef;
  startKey: string;
  startMs: number;
  progressStartMs?: number;
  endMs: number;
}

/** Claims are per run. A bare calendar key refers to midnight UTC. */
export function activeEvent(day: DayInfo | string): EventRun | null {
  const { key: dayKey, nowMs, startMs } = typeof day === 'string' ? dayInfo(Date.parse(`${day}T00:00:00Z`), 0) : day;
  const md = dayKey.slice(5);
  const year = Number(dayKey.slice(0, 4));
  const localMidnight = (key: string) => startMs + (dayIndex(key) - dayIndex(dayKey)) * 86_400_000;
  for (const event of QUEST_DATA.events) {
    if (event.id === 'midwinter_lights') {
      if (!midwinterOpen(nowMs)) continue;
      const festivalYear = midwinterYear(nowMs);
      const window = midwinterWindow(festivalYear);
      const startKey = new Date(window.startMs).toISOString().slice(0, 10);
      // The 2026 run switched to UTC mid-event. Keep work from either opening without changing festival hours.
      const progressStartMs = festivalYear === 2026 ? Math.min(window.startMs, localMidnight(startKey)) : window.startMs;
      return { event, startKey, ...window, progressStartMs };
    }
    const wraps = event.to < event.from;
    const inside = wraps ? md >= event.from || md <= event.to : md >= event.from && md <= event.to;
    if (!inside) continue;
    const startYear = wraps && md <= event.to ? year - 1 : year;
    const startKey = `${startYear}-${event.from}`;
    const lastKey = `${wraps ? startYear + 1 : startYear}-${event.to}`;
    return { event, startKey, startMs: localMidnight(startKey), endMs: localMidnight(lastKey) + 86_400_000 };
  }
  return null;
}

/** How far a quest is: ledger entries since `sinceMs` with its reasons (the 'quest' and 'debug' reasons are never listed in the data). */
export function questProgress(state: GameState, q: QuestDef, sinceMs: number, untilMs = Number.POSITIVE_INFINITY): number {
  let n = 0;
  const take = (per: Record<string, { n: number; made: number }> | undefined): void => {
    for (const reason of q.reasons) {
      const f = per?.[reason];
      if (!f) continue;
      const dead = per?.[`${reason}:dead`];
      n += Math.max(0, q.measure === 'made' ? f.made - (q.notDead ? (dead?.made ?? 0) : 0) : f.n - (q.notDead ? (dead?.n ?? 0) : 0));
    }
  };
  // Ever-counting quests (achievements) also take the counters of the entries folded out of the ledger (LW2: not for a note filter).
  if (q.note !== undefined) {
    /* folded counters keep no notes */
  } else if (sinceMs <= 0) take(state.quests.folded);
  else {
    // Dated quests (dailies, events) take the folded hours that lie wholly inside their window (FIXLIST studies 1).
    for (const [h, per] of Object.entries(state.quests.foldedHours ?? {})) {
      const from = Number(h) * FOLD_BUCKET_MS;
      if (from >= sinceMs && from + FOLD_BUCKET_MS <= untilMs) take(per);
    }
  }
  for (const e of state.ledger) {
    if (e.at < sinceMs || e.at >= untilMs || !q.reasons.includes(e.reason)) continue;
    if (q.note !== undefined && !(e.note ?? '').includes(q.note)) continue;
    if (q.measure === 'made' && !entryMade(e)) continue;
    if (q.notDead && entryDead(e)) continue;
    n++;
  }
  return Math.min(n, q.target);
}

export type QuestKind = 'daily' | 'event' | 'achievement';
export interface QuestRow {
  /** The id that goes in GameState.quests.claimed (dated for dailies and events). */
  claimId: string;
  kind: QuestKind;
  text: string;
  progress: number;
  target: number;
  gems: number;
  claimed: boolean;
  /** Done and not taken yet. */
  ready: boolean;
  /** LW2: a land job's direction line ("north-east of your door"; filled by the API from realm/landJobs.ts landJobWhere). */
  where?: string;
  /** AD7 #7: a row of yesterday (a daily) or of an event that just ended, done and not taken yet: it waits one more day. */
  late?: boolean;
}

/** LW2: the quest id of a daily claim id ('daily:YYYY-MM-DD:<id>'), or null for other rows. */
export const dailyQuestIdOf = (claimId: string): string | null => (claimId.startsWith('daily:') ? claimId.split(':').slice(2).join(':') : null);
export interface QuestBoard {
  daily: QuestRow[];
  event: { id: string; name: string; blurb: string; twist: string; rows: QuestRow[] } | null;
  achievements: QuestRow[];
  /** Rows ready to take (the Quest button's dot). */
  ready: number;
}

const claimedOf = (state: GameState): string[] => state.quests?.claimed ?? [];

function row(state: GameState, kind: QuestKind, claimId: string, q: QuestDef, since: number, until = Number.POSITIVE_INFINITY): QuestRow {
  const claimed = claimedOf(state).includes(claimId);
  const progress = claimed ? q.target : questProgress(state, q, since, until);
  return { claimId, kind, text: q.text, progress, target: q.target, gems: q.gems, claimed, ready: !claimed && progress >= q.target };
}

/** The achievement for a first-run hint (HINTS): done when the hint is; the hint card paid it already, so never claimable (no save loss). */
function hintRows(state: GameState): QuestRow[] {
  return HINTS.map((text, i) => ({ claimId: `first_${i}`, kind: 'achievement' as const, text, progress: state.hintsDone > i ? 1 : 0, target: 1, gems: 0, claimed: state.hintsDone > i, ready: false }));
}

/** The daily rows of one day. AD7 #2: a staged slot whose place just opened keeps its stand-in when the stand-in is already done or taken
 * and the slot's own quest has not been started (opening a place never takes away a finished goal). */
function dailyRows(state: GameState, d: DayInfo, pool: DailyPoolOpts): QuestRow[] {
  const until = d.startMs + 86_400_000;
  const mk = (q: QuestDef): QuestRow => row(state, 'daily', `daily:${d.key}:${q.id}`, q, d.startMs, until);
  return dailySlots(d.key, state.player.level, pool).map((s) => {
    const own = mk(s.quest);
    if (!s.standIn || s.standIn === s.quest || own.claimed || own.progress > 0) return own;
    const stand = mk(s.standIn);
    return stand.ready || stand.claimed ? stand : own;
  });
}

/** The local day before `day` (its key and midnight; a 23 or 25 hour day is fine: only the key and its start are used). */
function dayBefore(day: DayInfo): DayInfo {
  const key = new Date(Date.parse(`${day.key}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  return { key, startMs: day.startMs - 86_400_000, nowMs: day.nowMs - 86_400_000 };
}

/** An event's rows for the run that began on startKey (AD7 #2: a staged save sees only the quests it can do; a taken one always shows). */
function eventRows(state: GameState, run: EventRun, open: readonly StageId[] | undefined): QuestRow[] {
  const { event: ev, startKey, progressStartMs = run.startMs, endMs } = run;
  return ev.quests
    .map((q) => ({ q, r: row(state, 'event', `event:${ev.id}:${startKey}:${q.id}`, q, progressStartMs, endMs) }))
    .filter(({ q, r }) => !open || questOpen(q, open) || r.claimed || r.ready)
    .map(({ r }) => r);
}

export function questBoard(state: GameState, day: DayInfo, pool: DailyPoolOpts = {}): QuestBoard {
  const today = dailyRows(state, day, pool);
  // AD7 #7: yesterday's dailies that were DONE but not taken wait one more day (a finish at night is claimed in the morning).
  const yday = dayBefore(day);
  const yPool = pool.starter === undefined ? pool : { ...pool, starter: isStarterDay(state, yday) };
  const late = dailyRows(state, yday, yPool)
    .filter((r) => r.ready)
    .map((r) => ({ ...r, late: true }));
  const daily = [...today, ...late];
  const active = activeEvent(day);
  let event: QuestBoard['event'] = active
    ? { id: active.event.id, name: active.event.name, blurb: active.event.blurb, twist: active.event.twist, rows: eventRows(state, active, pool.open) }
    : null;
  // AD7 #7: an event that ended yesterday keeps its done, untaken rows for one more day.
  const ended = activeEvent(yday);
  if (ended && ended.event.id !== active?.event.id) {
    const rows = eventRows(state, ended, pool.open)
      .filter((r) => r.ready)
      .map((r) => ({ ...r, late: true }));
    if (rows.length > 0) {
      event = event
        ? { ...event, rows: [...event.rows, ...rows] }
        : { id: ended.event.id, name: ended.event.name, blurb: 'The event has ended. Collect the rewards you earned.', twist: ended.event.twist, rows };
    }
  }
  const achievements = [...hintRows(state), ...QUEST_DATA.achievements.map((q) => row(state, 'achievement', `ach:${q.id}`, q, 0))];
  const ready = [...daily, ...(event?.rows ?? []), ...achievements].filter((r) => r.ready).length;
  return { daily, event, achievements, ready };
}

/** AD7 #1: the board without the old 2D first-run hint rows (first_*; never claimable, so nothing to take is lost). The 3D Quests panel uses it. */
export function withoutHintRows(board: QuestBoard): QuestBoard {
  return { ...board, achievements: board.achievements.filter((r) => !r.claimId.startsWith('first_')) };
}

/** Takes the reward of one ready row: gems (and, with the carnival on, its carnival tickets) through the ledger (reason 'quest'). Null when it is not ready, not on the board, or already taken. Old dated daily claims are dropped. */
export function claimQuest(state: GameState, claimId: string, day: DayInfo, at: number, pool: DailyPoolOpts = {}, carnival: boolean = CARNIVAL_ENABLED): GameState | null {
  const board = questBoard(state, day, pool);
  const target = [...board.daily, ...(board.event?.rows ?? []), ...board.achievements].find((r) => r.claimId === claimId);
  if (!target || !target.ready) return null;
  // L14b: with the carnival on, every quest reward taken also adds its carnival tickets (a bag item) in the SAME ledger entry. 0 while off.
  const tickets = carnivalTicketsForQuest(carnival);
  const paid = applyChange(state, { reason: 'quest', gems: target.gems, ...(tickets > 0 ? { materials: { carnival_ticket: tickets } } : {}), note: claimId }, at);
  if (!paid) return null;
  // Only dated claims CLAIM_KEEP_DAYS or more days older than today are dropped (day indices; a clock or zone flip back to a recent day finds
  // its claim kept. 27 DEC: two weeks, it was three days: four days ahead, one claim and back paid the old day again).
  const today = dayIndex(day.key);
  const keep = (id: string): boolean => {
    const m = /^daily:(\d{4}-\d{2}-\d{2}):/.exec(id);
    return !m || dayIndex(m[1]!) > today - CLAIM_KEEP_DAYS;
  };
  // SK-2: xp for every quest or achievement reward taken.
  return grantXp({ ...paid, quests: { ...paid.quests, claimed: [...claimedOf(paid).filter(keep), claimId] } }, { t: 'claim' }, at);
}
