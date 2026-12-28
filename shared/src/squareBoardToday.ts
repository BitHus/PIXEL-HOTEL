// THE SQUARE'S TODAY BOARD (docs/PLAN-NEXT-8DEC.md 3 job 9; RT6 today lines + RT7 rumour, docs/RESEARCH-RETURN-D2D7-7DEC.md). Pure, display
// only: nothing here pays, takes or saves anything (no save field). ONE board by the fountain = everyone's today: the town's festival,
// Today's crypt twist, today's mine seam, the finds on your land, this week's craving, your next trip (tripLine.ts) and one rumour of the
// day. Each line shows only once STAGED DISCOVERY (staging.ts) has opened its thing, so a newcomer reads one short line, not a list.
// Lines that need live data (open doors in the Grand Hotel, the big catch meter, players around) come in as `extras`: absent = no line.
// Time is passed in; the same moment gives the same board (the rumour is picked by the UTC day).

import boardData from '../data/squareBoard.json';
import { DAILY_CRYPT_ENABLED } from './config/dailyCrypt.ts';
import { DAILY_FINDS_ENABLED } from './config/realmLife.ts';
import { cravings, weekIndexOf } from './cravings.ts';
import { dailyCryptDay, dailyTwist } from './dungeon/dailyTwists.ts';
import { seamAt, seamLine, type MineSeam } from './dungeon/mineSeam.ts';
import type { GameState } from './gameState.ts';
import { getMaterialType } from './materials.ts';
import { dailyFindsView, utcDay } from './realm/dailyFinds.ts';
import { isFestival, squareFestivalAt } from './squareFestival.ts';
import type { StageId } from './staging.ts';
import { pickTripGoal, tripProgress, type TripPlace } from './tripLine.ts';

/** The board's line kinds, in the order they are shown. */
export const TODAY_LINE_IDS = ['festival', 'crypt', 'seam', 'finds', 'craving', 'trip', 'rumour', 'doors', 'catch', 'around'] as const;
export type TodayLineId = (typeof TODAY_LINE_IDS)[number];
type RumourTopic = 'crypt' | 'seam' | 'finds' | 'craving';

export interface TodayLine {
  id: TodayLineId;
  title: string;
  text: string;
}

/** Live numbers the client may pass in (online, later systems). Absent or out of range = no line. */
export interface TodayExtras {
  /** Rooms with an open door in the Grand Hotel now. */
  doorsOpen?: number;
  /** The big catch meter: fish landed today of the goal (job 7, not built). */
  bigCatch?: { have: number; goal: number };
  /** Other players on the square now. */
  playersAround?: number;
}

export interface TownToday {
  lines: TodayLine[];
  /** The newcomer's one line when no own line is open yet (null when there is at least one). */
  empty: string | null;
}

/** Everything the board reads, as plain facts (townToday builds them from a save). */
export interface TodayFacts {
  atMs: number;
  /** The staged things open for this save (staging.ts unlocked). */
  open: readonly StageId[];
  festivalLine: string | null;
  crypt: { name: string; line: string } | null;
  seam: MineSeam | null;
  /** Today's finds still in the ground on your land (null = no land yet or finds off). */
  finds: number | null;
  craving: { drink: string; dish: string };
  trip: { place: TripPlace; text: string } | null;
  extras: TodayExtras;
}

const D = boardData as { titles: Record<TodayLineId, string>; rumours: Record<RumourTopic, string[]>; empty: string };

const nameOf = (id: string): string => {
  try {
    return getMaterialType(id as never).name;
  } catch {
    return id;
  }
};

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

const SEAM_ORE: Record<string, string> = { iron: 'iron', mithril: 'mithril', coal: 'coal', copper: 'copper' };
const whole = (n: number | undefined): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0;
const lower1 = (s: string): string => s.charAt(0).toLowerCase() + s.slice(1);

/** The rumour of the day (RT7): one topic among those OPEN for this save, one template, both picked by the UTC day. Null = nothing to say. */
export function rumourLine(f: TodayFacts): string | null {
  const day = utcDay(f.atMs);
  const topics: { t: RumourTopic; fill: Record<string, string> }[] = [];
  if (f.crypt && f.open.includes('crypt')) topics.push({ t: 'crypt', fill: { twist: lower1(f.crypt.name) } });
  if (f.seam && f.open.includes('mine')) topics.push({ t: 'seam', fill: { seam: SEAM_ORE[f.seam.kind] ?? f.seam.kind, depth: String(f.seam.depth) } });
  if (f.finds !== null && f.finds > 0 && f.open.includes('land')) topics.push({ t: 'finds', fill: { finds: String(f.finds) } });
  if (f.open.includes('cravings')) topics.push({ t: 'craving', fill: { drink: f.craving.drink, dish: f.craving.dish } });
  if (topics.length === 0) return null;
  const h = hash(`rumour|${day}`);
  const pick = topics[h % topics.length]!;
  const list = D.rumours[pick.t];
  let text = list[(h >>> 8) % list.length]!;
  for (const [k, v] of Object.entries(pick.fill)) text = text.replaceAll(`{${k}}`, v);
  return text;
}

/** THE BOARD from plain facts. Lines in TODAY_LINE_IDS order; each only when its thing is open (always-open: festival, doors, around). */
export function townTodayFrom(f: TodayFacts): TownToday {
  const lines: TodayLine[] = [];
  const add = (id: TodayLineId, text: string | null): void => {
    if (text) lines.push({ id, title: D.titles[id], text });
  };
  const open = (id: StageId): boolean => f.open.includes(id);
  add('festival', f.festivalLine);
  if (open('crypt') && f.crypt) add('crypt', `${f.crypt.name}. ${f.crypt.line}`);
  if (open('mine')) add('seam', seamLine(f.seam)?.replace(/^Today: (\w)/, (_, c: string) => c.toUpperCase()) ?? null);
  if (open('land') && f.finds !== null && f.finds > 0) add('finds', `${f.finds} ${f.finds === 1 ? 'find' : 'finds'} still in the ground today.`);
  if (open('cravings')) add('craving', `Guests crave ${f.craving.drink} and ${f.craving.dish}.`);
  if (f.trip && open(f.trip.place)) add('trip', `${f.trip.place === 'mine' ? 'Mine' : 'Crypt'}: ${f.trip.text}.`);
  add('rumour', rumourLine(f));
  const own = lines.length;
  const x = f.extras;
  if (whole(x.doorsOpen) && x.doorsOpen > 0) add('doors', `${x.doorsOpen} ${x.doorsOpen === 1 ? 'door is' : 'doors are'} open in the Grand Hotel.`);
  if (x.bigCatch && open('lake') && whole(x.bigCatch.have) && whole(x.bigCatch.goal) && x.bigCatch.goal > 0)
    add('catch', `${Math.min(x.bigCatch.have, x.bigCatch.goal)} of ${x.bigCatch.goal} fish landed today.`);
  if (whole(x.playersAround) && x.playersAround > 0) add('around', `${x.playersAround} ${x.playersAround === 1 ? 'player is' : 'players are'} on the square.`);
  const festivalOnly = own === (f.festivalLine ? 1 : 0);
  return { lines, empty: festivalOnly ? D.empty : null };
}

/** The facts of a save at a moment (`open` = staging.ts unlocked(state), passed in so the page switch ?stage= is the caller's). */
export function todayFacts(state: GameState, atMs: number, open: readonly StageId[], extras: TodayExtras = {}, seasonForce: string | null = null): TodayFacts {
  const p = state.player;
  const festival = squareFestivalAt(atMs, seasonForce);
  const twist = DAILY_CRYPT_ENABLED ? dailyTwist(dailyCryptDay(atMs)) : null;
  const week = cravings(weekIndexOf(atMs), p);
  const tripFor = (place: TripPlace): { place: TripPlace; text: string } | null => {
    const tp = { materials: p.materials, gear: p.gear ?? [], unlockedStyles: p.unlockedStyles ?? [] };
    const goal = pickTripGoal(tp, place);
    return goal ? { place, text: tripProgress(tp, goal).text } : null;
  };
  // The mine's goal first once the mine is open (forge pieces), else the crypt's (crypt-loot recipes).
  const trip = (open.includes('mine') ? tripFor('mine') : null) ?? (open.includes('crypt') ? tripFor('crypt') : null);
  const realm = state.realm;
  const finds = DAILY_FINDS_ENABLED && realm && typeof realm.seed === 'number' ? dailyFindsView(state, atMs).length : null;
  return {
    atMs,
    open,
    festivalLine: isFestival(festival) ? festival!.line : null,
    crypt: twist ? { name: twist.name, line: twist.line } : null,
    seam: seamAt(atMs),
    finds,
    craving: { drink: nameOf(week.drink), dish: nameOf(week.dish) },
    trip,
    extras,
  };
}

/** THE BOARD of a save at a moment. */
export function townToday(state: GameState, atMs: number, open: readonly StageId[], extras: TodayExtras = {}, seasonForce: string | null = null): TownToday {
  return townTodayFrom(todayFacts(state, atMs, open, extras, seasonForce));
}
