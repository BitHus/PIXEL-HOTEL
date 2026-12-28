// PARK TALK (19 Dec, town life): the town park's strolling townsfolk (client outdoors/parkLife3d.ts) say a line now and then when they
// reach the pier, a bench or a spot on the grass, and answer when you tap them: half the time a park line, half the time a TK1 line about
// YOU (townTalk.ts). Lines are data (shared/data/townLines.json `park`). Pure: day, figure, counters and the seed are passed in. Looks and
// text only: nothing here pays, stores or changes the save.
import data from '../data/townLines.json';
import { TOWN_IDLE_TALK_PCT } from './config.ts';
import { type TownTalkFacts, townTalkLine } from './townTalk.ts';

/** The kinds of stop a park stroller says an idle line at. */
export type ParkTalkStop = 'pier' | 'bench' | 'stroll' | 'fire';

export interface ParkLines {
  pier: string[];
  bench: string[];
  stroll: string[];
  fire: string[];
  tap: string[];
}

export const PARK_LINES = (data as unknown as { park: ParkLines }).park;

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** What park stroller `who` says on reaching its `n`-th stop of the day (a `stop` kind), or null: most stops are quiet, as on the square
 *  (TOWN_IDLE_TALK_PCT). */
export function parkIdleLine(day: number, who: number, n: number, stop: ParkTalkStop): string | null {
  const h = hash(`park|${day}|${who}|${n}|${stop}`);
  if (h % 100 >= TOWN_IDLE_TALK_PCT) return null;
  const list = PARK_LINES[stop];
  return list[(h >>> 8) % list.length]!;
}

/** A tap on a park stroller: one line, never the one said last (`lastId`). With `facts` (what the town knows about you) every other pick
 *  by the seed is a TK1 line about you; without them always a park line. Ids of park lines are 'park:<i>'. */
export function parkTapLine(facts: TownTalkFacts | null, seed: number, lastId: string | null = null): { id: string; text: string } {
  const h = hash(`parktap|${seed}`);
  if (facts && h % 2 === 0) return townTalkLine(facts, seed, lastId);
  const all = PARK_LINES.tap.map((text, i) => ({ id: `park:${i}`, text }));
  const pool = all.filter((l) => l.id !== lastId);
  const from = pool.length > 0 ? pool : all;
  return from[(h >>> 1) % from.length]!;
}
