// WHAT BITES NOW at the jetty (23 Dec, vault 04 Onderzoek 'Diep - vissen' idea 2): two or three fish that can bite in the lake right now.
// Pure and read-only: it only TELLS what the cast rules already do, no odds change.
//   - the FEATURED fish of the two hot spots (fishSpots.ts): these really bite more often there, until the spots move on
//   - one fish the player never caught, while there is one: a fish whose Book hour is now goes first, then the commonest rank; the pick
//     turns with the hot spot slot, so it is not the same shape all day
// Every fish named here is in the lake's base table, so each of them CAN bite. The hour never changes the lake's odds (fishWhen.ts).
import { LAKE_PIER } from './config.ts';
import { BASE_CATCH_TYPES, getCatchType, type CatchType } from './fish.ts';
import { fishSpotsAt } from './fishSpots.ts';
import { inHours } from './fishWhen.ts';
import type { Point, Rank, SeenMap } from './types.ts';

export interface BiteNow {
  id: string;
  rank: Rank;
  /** Never caught by this player: shown as a dark shape, without its name. */
  fresh: boolean;
}

export const BITES_MAX = 3;
/** This close to the planks (px) counts as standing at the jetty. */
export const JETTY_NEAR_PX = 40;

const RANK_ORDER: readonly Rank[] = ['common', 'rare', 'ultra_rare', 'legendary'];

/** What bites in the lake at `now` (ms) and local `hour` for a player who has `seen` these things. */
export function bitesNow(now: number, hour: number, seen: SeenMap): BiteNow[] {
  const caught = (id: string): boolean => (seen[id]?.count ?? 0) > 0;
  const { spots, slot } = fishSpotsAt(now);
  const ids = [...new Set(spots.map((s) => s.featured))];
  const left = BASE_CATCH_TYPES.filter((c) => c.kind === 'fish' && !caught(c.id) && !ids.includes(c.id));
  const score = (c: CatchType): number => (c.when?.hours && inHours(hour, c.when.hours) ? 0 : 10) + RANK_ORDER.indexOf(c.rank);
  const best = Math.min(...left.map(score));
  const first = left.filter((c) => score(c) === best);
  const extra = first[slot % Math.max(1, first.length)];
  if (extra) ids.push(extra.id);
  return ids.slice(0, BITES_MAX).map((id) => ({ id, rank: getCatchType(id).rank, fresh: !caught(id) }));
}

/** True when a lake point is on the jetty or right beside it. */
export function atJetty(p: Point): boolean {
  const dx = Math.max(LAKE_PIER.x - p.x, 0, p.x - (LAKE_PIER.x + LAKE_PIER.w));
  const dy = Math.max(LAKE_PIER.y - p.y, 0, p.y - (LAKE_PIER.y + LAKE_PIER.h));
  return Math.hypot(dx, dy) <= JETTY_NEAR_PX;
}
