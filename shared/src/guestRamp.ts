// GUEST RAMP (spec 21 Dec, vault 'Spelbalans en economie' 'Gasten-aanloop'). Pure, no rng, no save field.
// The tavern starts with ONE guest at a time and grows in visible steps: served guests, renown rank, level, skill. Three knobs:
//   A the guest limit  (how many at once)          rampGuestLimit
//   B the arrival interval and the group size      rampIntervalBase, rampGroupMax
//   C the breather     (how many open orders)      rampOpenMax, openGuests
// GUEST_RAMP_ENABLED false = the rules of before (guestMaxOf by level).

import { GUEST_DAWDLE_BELOW, GUEST_DAWDLE_MS, GUEST_BASE_INTERVAL_MS, GUEST_EMPTY_WAIT_MS, GUEST_LEARN_INTERVAL_MS, GUEST_OPEN_MAX, GUEST_RAMP_ENABLED, GUEST_RAMP_FIRST, GUEST_RAMP_GROUP_MAX, GUEST_RAMP_INTERVAL_MS, GUEST_RAMP_LEVELS, GUEST_RAMP_START, NIGHT_OPEN_PLUS, CUSTOMER_FIRST_ID } from './config.ts';
import { firstGuestsPatient } from './firstGuests.ts';
import { rankGuestSteps, rankSeats, renownRankOf } from './renown.ts';
import { effective, type Bonuses } from './stats.ts';
import type { Guest } from './tavern.ts';
import type { SeenMap } from './types.ts';
import { guestMaxOf } from './skillRules.ts';

export interface RampState {
  seen: SeenMap;
  renown: number;
  level: number;
  bonuses?: Bonuses;
}

/** The tavern is still learning: fewer than FIRST_GUESTS_PATIENT guests served (and no old renown). */
export const rampLearning = (r: Pick<RampState, 'seen' | 'renown'>): boolean => firstGuestsPatient(r.seen, r.renown);

/** The renown rank (0, 1, 2...) the ramp tables use, capped at the last column. */
const col = (renown: number, table: readonly unknown[]): number => Math.min(renownRankOf(renown), table.length - 1);

/** A: the most guests in the tavern at once, before the seats cap it. */
export function rampGuestLimit(r: RampState, on = GUEST_RAMP_ENABLED): number {
  if (!on) return guestMaxOf(r.bonuses, rankSeats(r.renown), r.level);
  if (rampLearning(r)) return GUEST_RAMP_FIRST;
  const levelSteps = GUEST_RAMP_LEVELS.filter((l) => r.level >= l).length;
  return effective(GUEST_RAMP_START + levelSteps, 'seatsPlus', r.bonuses) + rankGuestSteps(r.renown);
}

/** B: the base interval between groups for this renown (before appeal and skills). */
export const rampIntervalBase = (renown: number, on = GUEST_RAMP_ENABLED, learning = false): number => (on ? learning ? GUEST_LEARN_INTERVAL_MS : GUEST_RAMP_INTERVAL_MS[col(renown, GUEST_RAMP_INTERVAL_MS)]! : GUEST_BASE_INTERVAL_MS);

/** PACE (23 Dec): at rank 0 an EMPTY tavern never keeps the player waiting: the guest clock is at most GUEST_EMPTY_WAIT_MS then. */
export const rampClock = (leftMs: number, r: Pick<RampState, 'renown'>, guests: number, on = GUEST_RAMP_ENABLED): number =>
  on && guests === 0 && renownRankOf(r.renown) === 0 ? Math.min(leftMs, GUEST_EMPTY_WAIT_MS) : leftMs;

/** B: the biggest group that may come (the group roll is clamped to it). */
export const rampGroupMax = (renown: number, learning = false, on = GUEST_RAMP_ENABLED): number => (on ? (learning ? 1 : GUEST_RAMP_GROUP_MAX[col(renown, GUEST_RAMP_GROUP_MAX)]!) : Infinity);

/** C: no new group while this many guests have not started eating (Infinity = no breather). */
export function rampOpenMax(r: Pick<RampState, 'seen' | 'renown'>, night = false, on = GUEST_RAMP_ENABLED): number {
  if (!on) return Infinity;
  const rank = renownRankOf(r.renown);
  if (rank >= GUEST_OPEN_MAX.length) return Infinity;
  const base = rampLearning(r) ? GUEST_OPEN_MAX[0]! : GUEST_OPEN_MAX[rank]!;
  return base + (night ? NIGHT_OPEN_PLUS : 0);
}

/** Guests who still need something from the player or the door: not eating, not drinking, not leaving, not refused. */
export function openGuests(guests: readonly Pick<Guest, 'phase'>[]): number {
  return guests.filter((c) => c.phase !== 'eat' && c.phase !== 'bar_drink' && c.phase !== 'leave' && c.phase !== 'no_menu').length;
}

/** What an away player (or the catch-up) allows to wait with an open order: AWAY_ORDERS_MAX, or the breather of the phase when that is lower. */
export const rampAwayMax = (awayMax: number, r: Pick<RampState, 'seen' | 'renown'>, on = GUEST_RAMP_ENABLED): number => Math.min(awayMax, rampOpenMax(r, false, on));

/** A dawdler: a guest who used to refuse the price (tolerance under 1.0). They order later but always order; never the very first guest of a new tavern. */
export const isDawdler = (c: Pick<Guest, 'tolerance' | 'id'>, renown: number, on = GUEST_RAMP_ENABLED): boolean => on && c.tolerance < GUEST_DAWDLE_BELOW && !(c.id === CUSTOMER_FIRST_ID && renown === 0);

/** The extra wait before a dawdler orders (ms, by the guest id: no rng, so the random streams stay as they were). */
export function dawdleMs(id: number): number {
  const [lo, hi] = GUEST_DAWDLE_MS;
  return lo + (Math.imul(Math.abs(id) + 7, 0x9e3779b1) >>> 0) % (hi - lo + 1);
}
