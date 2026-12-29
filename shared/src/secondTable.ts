// THE FIRST GOAL: COMPANY AT THE TABLE (blind playtest 23 Dec: "one table looks empty"; vault 'Vergelijking per spelmoment' 4: the second and third
// chair belong at the SAME table, that is a conversation; four tables with one guest are a waiting room). It was 'a second table'; a second table
// with a seat still counts, and the names and the Player.seen key stay. After SECOND_TABLE_AFTER_SERVED guests a guest says it out loud and
// Try next shows it; the player EARNS the gems and buys two chairs. The first guest to see it says so: SECOND_TABLE_RENOWN renown, once. No
// gift, no gems. Player.seen holds the state (no SAVE bump). An older save (no Player.staged) or one past rank 0 never gets the goal. Pure.
import { SECOND_TABLE_AFTER_SERVED, SECOND_TABLE_KEY, SECOND_TABLE_RENOWN } from './config/pace.ts';
import { WAITING_BENCH_ID } from './config/tavernDeep.ts';
import { catalogPrice } from './economy.ts';
import { servedTotal } from './firstGuests.ts';
import { getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { addRenown, renownRankOf } from './renown.ts';
import { addSeen } from './seen.ts';
import type { TavernSeat } from './tavern.ts';
import type { FurnitureItem, SeenMap } from './types.ts';

export const SECOND_TABLE_ASK = 'Good ale! With more chairs at this table I would bring friends.';
export const SECOND_TABLE_THANKS = `Room for company! Now it feels like a real tavern. (+${SECOND_TABLE_RENOWN} renown)`;

/** This many seats at one table is company. */
export const COMPANY_SEATS = 3;
/** What `chairs` plain chairs cost. */
export const secondTableCost = (chairs: number): number => catalogPrice('chair') * chairs;

/** The tables with at least `min` seats (the bar is not a table). */
export function seatedTables(items: readonly FurnitureItem[], seats: readonly TavernSeat[], min = 1): number {
  const bar = (uid: number): boolean => {
    const it = items.find((i) => i.uid === uid);
    return !it || getFurnitureType(it.typeId).servedFromBehind === true;
  };
  return [...new Set(seats.map((s) => s.tableUid))].filter((uid) => !bar(uid) && seats.filter((s) => s.tableUid === uid).length >= min).length;
}

/** Reached: one table with company, or a second table with a seat. */
const companyBuilt = (items: readonly FurnitureItem[], seats: readonly TavernSeat[]): boolean => seatedTables(items, seats, COMPANY_SEATS) >= 1 || seatedTables(items, seats) >= 2;

/** 28 DEC (Try next asked 30 gems for two chairs when one stood there already): the seats still missing at the fullest table, and how many of
 *  them the player still has to buy (a seat in the bag counts). Null = the goal is not open, or it stands already
 *  and only waits for a guest to say thanks. */
export function chairsMissing(seen: SeenMap, items: readonly FurnitureItem[], seats: readonly TavernSeat[]): { missing: number; buy: number } | null {
  if (!secondTableOpen(seen) || companyBuilt(items, seats)) return null;
  let full = 0;
  while (full < COMPANY_SEATS && seatedTables(items, seats, full + 1) > 0) full++;
  const missing = COMPANY_SEATS - full;
  let inBag = 0;
  for (const item of items) {
    if (item.roomId !== null || item.typeId === WAITING_BENCH_ID) continue;
    const type = getFurnitureType(item.typeId);
    if (type.placeIn === 'shop' || type.placeIn === 'both') inBag += type.seats.filter(s => s.pose === 'sit').length;
  }
  return { missing, buy: Math.max(0, missing - inBag) };
}

/** The goal is open now (asked for, not reached yet). */
export const secondTableOpen = (seen: SeenMap): boolean => seen[SECOND_TABLE_KEY]?.count === 0;

/** One step: opens the goal or closes it, said by a guest who sits with a drink. Null = nothing changes. */
export function stepSecondTable(state: GameState, items: readonly FurnitureItem[], seats: readonly TavernSeat[], at: number): { state: GameState; guestId: number; text: string } | null {
  const seen = state.player.seen;
  const mark = seen[SECOND_TABLE_KEY];
  if (state.player.staged !== true || (mark && mark.count > 0)) return null;
  if (!mark && (servedTotal(seen) < SECOND_TABLE_AFTER_SERVED || renownRankOf(state.tavern.renown ?? 0) > 0)) return null;
  // Regulars, visitors and riddles keep their own words.
  const by = state.tavern.guests.find((g) => (g.phase === 'eat' || g.phase === 'bar_drink') && !g.regular && !g.visitor);
  if (!by) return null;
  const built = companyBuilt(items, seats);
  if (!mark && !built) return { state: { ...state, player: { ...state.player, seen: addSeen(seen, SECOND_TABLE_KEY, 0, at) } }, guestId: by.id, text: SECOND_TABLE_ASK };
  if (!built) return null;
  return { state: { ...state, player: { ...state.player, seen: addSeen(seen, SECOND_TABLE_KEY, 1, at) }, tavern: addRenown(state.tavern, SECOND_TABLE_RENOWN) }, guestId: by.id, text: SECOND_TABLE_THANKS };
}
