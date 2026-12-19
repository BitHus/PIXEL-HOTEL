// THE STARTING TOWN LIFE (castle square; docs/PLAN-CASTLE-SQUARE.md 1.4, owner 3 Dec "a town with NPCs, markets and life"): who the browsing
// townsfolk are today (names), what they say now and then (idle lines, a short chat between two of them) and when a seller calls out or a
// townsfolk waves as you pass (noticeStep). Lines are data (shared/data/townLines.json). Looks only: nothing here pays, stores or sells.
// Pure: the day index, step counters and the time are passed in; the same inputs always give the same answer.

import data from '../data/townLines.json';
import {
  TOWN_IDLE_AT_SHARE, TOWN_IDLE_TALK_PCT, TOWN_NOTICE_COOLDOWN_MS, TOWN_NOTICE_GAP_MS, TOWN_NOTICE_RANGE_PX, TOWN_PAIR_RANGE_PX,
} from './config.ts';
import type { PlazaKey } from './plazaHours.ts';
import type { StallId } from './square.ts';
import type { Point } from './types.ts';

export interface TownLines {
  names: string[];
  idle: string[];
  /** TOWN 19 DEC B: idle lines that fit only one part of the day (the plaza hour rows). */
  idleAt: Partial<Record<PlazaKey, string[]>>;
  pairs: [string, string][];
  barks: { any: string[] } & Partial<Record<StallId, string[]>>;
}

export const TOWN_LINES = data as unknown as TownLines;

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** The name of browsing townsfolk `folk` on a day: different names for the figures of one day. */
export function folkName(day: number, folk: number): string {
  const names = TOWN_LINES.names;
  const start = hash(`name|${day}`) % names.length;
  return names[(start + folk) % names.length]!;
}

/** What townsfolk `folk` says on arriving at its `step`-th stop of the day, or null (most stops are quiet: TOWN_IDLE_TALK_PCT).
 * TOWN 19 DEC B: `at` = the plaza hour row now (plazaHourAt(hour).key); then about one line in three (TOWN_IDLE_AT_SHARE) fits the
 * hour (idleAt: 'There goes the lamplighter' at dusk, never 'Lovely morning' at night). No `at` = the all-day lines only. */
export function folkIdleLine(day: number, folk: number, step: number, at?: PlazaKey): string | null {
  const h = hash(`idle|${day}|${folk}|${step}`);
  if (h % 100 >= TOWN_IDLE_TALK_PCT) return null;
  const hourLines = at ? TOWN_LINES.idleAt[at] : undefined;
  if (hourLines?.length && (h >>> 20) % TOWN_IDLE_AT_SHARE === 0) return hourLines[(h >>> 8) % hourLines.length]!;
  const idle = TOWN_LINES.idle;
  return idle[(h >>> 8) % idle.length]!;
}

/** Two townsfolk close together chat: the line and its answer. `n` counts the chats of the day (so it is not the same one each time). */
export function folkChat(day: number, a: number, b: number, n: number): [string, string] {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const pairs = TOWN_LINES.pairs;
  const p = pairs[hash(`chat|${day}|${lo}|${hi}|${n}`) % pairs.length]!;
  return [p[0], p[1]];
}

/** True when two figures stand close enough to chat. */
export const canChat = (a: Point, b: Point): boolean => Math.hypot(a.x - b.x, a.y - b.y) <= TOWN_PAIR_RANGE_PX;

/** What a seller calls out as you pass: on some calls a line of its own stall, else a friendly one every seller may say. */
export function barkLine(stall: StallId, day: number, n: number): string {
  const h = hash(`bark|${stall}|${day}|${n}`);
  const own = TOWN_LINES.barks[stall] ?? [];
  if (own.length > 0 && h % 2 === 0) return own[(h >>> 1) % own.length]!;
  const any = TOWN_LINES.barks.any;
  return any[(h >>> 1) % any.length]!;
}

// ---------- noticing the player ----------

/** Who noticed you when (key = a seller's stall id or 'folk:<i>'), who is near now, and the last notice on the square. */
export interface NoticeState {
  last: Record<string, number>;
  near: string[];
  lastAny: number;
}

export const noticeStart = (): NoticeState => ({ last: {}, near: [], lastAny: -Infinity });

/** One look around: the closest figure you just came near (it was not near on the previous look) that has not noticed you within
 * TOWN_NOTICE_COOLDOWN_MS notices you, at most one per TOWN_NOTICE_GAP_MS on the whole square. A figure you stand next to never repeats. */
export function noticeStep(state: NoticeState, who: readonly { key: string; at: Point }[], me: Point, nowMs: number): { state: NoticeState; noticed: string | null } {
  const dist = (p: Point): number => Math.hypot(p.x - me.x, p.y - me.y);
  const inRange = who.filter((w) => dist(w.at) <= TOWN_NOTICE_RANGE_PX).sort((a, b) => dist(a.at) - dist(b.at));
  const near = inRange.map((w) => w.key);
  let noticed: string | null = null;
  if (nowMs - state.lastAny >= TOWN_NOTICE_GAP_MS) {
    const fresh = inRange.find((w) => !state.near.includes(w.key) && nowMs - (state.last[w.key] ?? -Infinity) >= TOWN_NOTICE_COOLDOWN_MS);
    if (fresh) noticed = fresh.key;
  }
  if (noticed === null) return { state: { ...state, near }, noticed };
  return { state: { last: { ...state.last, [noticed]: nowMs }, near, lastAny: nowMs }, noticed };
}
