// OPEN DOORS, the pure client part (PLAN-NEXT-8DEC job 6; server flag PB_DOORS): when to ask the server, what an answer leaves, and the
// Today board's live numbers. Asked only by a member (signed-in account with a public name) standing in the square or the Grand Hotel
// entrance: every DOORS_POLL_MS, or at once (after LIVE_DOORS_GAP_MS) when a list opens; an answer 'off' waits DOORS_OFF_WAIT_MS.
import { DOORS_OFF_WAIT_MS, DOORS_POLL_MS, LIVE_DOORS_GAP_MS, landingRoomId, liveRoomKey, parseOpenDoors, type LiveSpaceId, type OpenDoor, type TodayExtras } from '@pixel-hotel/shared';

export interface DoorsState {
  /** null = not asked yet; false = the server has PB_DOORS off. */
  on: boolean | null;
  rows: OpenDoor[];
  askedAt: number;
  offUntil: number;
  /** Visitors and players on a landing can see the last reply, marked as old, for two minutes. */
  cacheUntil: number;
}

const VISIT_CACHE_MS = 120_000;
export const newDoorsState = (): DoorsState => ({ on: null, rows: [], askedAt: -Infinity, offUntil: 0, cacheUntil: 0 });

/** The spaces the list is asked from (the places where people meet). */
export const doorsSpace = (joined: LiveSpaceId | null): boolean => joined === 'square' || joined === 'hotel';
export const hotelLanding = (id: number): boolean => id === landingRoomId(1) || id === landingRoomId(2);

type Person = { sid: number; name: string };

/** Session only. Remember public name keys after a successful visit, never a room snapshot or a previous listing. */
export type RecentVisit = { member: string; host: string };

export function recentVisit(member: string | null, host: string): RecentVisit | null {
  const me = member && liveRoomKey(member);
  const key = liveRoomKey(host);
  return me && key && me !== key ? { member: me, host: key } : null;
}

/** Only promote a unique row from the current member's fresh list. Entry still goes through the normal visit request. */
export function visitAgain(recent: RecentVisit | null, member: string | null, doors: DoorsState,
  joined: LiveSpaceId | null, until: number, now: number): OpenDoor | null {
  if (!recent || !member || recent.member !== liveRoomKey(member) || !doors.on || !doorsSpace(joined) || now >= until) return null;
  const rows = doors.rows.filter(r => liveRoomKey(r.name) === recent.host);
  return rows.length === 1 ? rows[0]! : null;
}

/** A public name is unique. Check the current presence sid too in case the row outlived its owner. */
export function listedHere(person: Person, people: readonly (Person & { self: boolean })[], doors: DoorsState,
  joined: LiveSpaceId | null, member: boolean, until: number, now: number): boolean {
  if (!member || !doorsSpace(joined) || !doors.on || now >= until) return false;
  const key = liveRoomKey(person.name);
  const here = people.filter(p => liveRoomKey(p.name) === key);
  const listed = doors.rows.filter(r => liveRoomKey(r.name) === key);
  return here.length === 1 && !here[0]!.self && here[0]!.sid === person.sid && here[0]!.name === person.name
    && listed.length === 1 && listed[0]!.name === person.name;
}

/** Ask now? `wanted` = a list is open on screen (ask as soon as the server allows). */
export function doorsAskDue(s: DoorsState, o: { member: boolean; joined: LiveSpaceId | null; now: number; wanted: boolean }): boolean {
  if (!o.member || !doorsSpace(o.joined) || o.now < s.offUntil) return false;
  return o.now - s.askedAt >= (o.wanted ? LIVE_DOORS_GAP_MS : DOORS_POLL_MS);
}

/** The state after a server answer (rows checked again on the client). */
export function applyDoors(s: DoorsState, m: { on: unknown; rows: unknown }, now: number): DoorsState {
  const on = m.on === true;
  return { on, rows: on ? parseOpenDoors(m.rows) : [], askedAt: s.askedAt, offUntil: on ? 0 : now + DOORS_OFF_WAIT_MS, cacheUntil: on ? now + VISIT_CACHE_MS : 0 };
}

/** The square Today board's live numbers: open doors (only while the list is on) and other players in the square now. */
export function todayExtrasOf(s: DoorsState, around: number): TodayExtras {
  const x: TodayExtras = {};
  if (s.on === true && s.rows.length > 0) x.doorsOpen = s.rows.length;
  if (Number.isInteger(around) && around > 0) x.playersAround = around;
  return x;
}

export interface RoomDoors {
  member: boolean;
  available: boolean;
  rows: readonly OpenDoor[];
  stale: boolean;
  again: string | null;
}

/** Only a fresh list in a meeting space grants a Visit again shortcut. Cached rows are display only,
 *  and tapping a name still requires server approval. */
export function roomDoors(s: DoorsState, o: {
  member: string | null; connected: boolean; joined: LiveSpaceId | null; visiting: boolean; landing?: boolean;
  recent: RecentVisit | null; now: number; until: number;
}): RoomDoors {
  const member = !!o.member;
  const fresh = !o.visiting && !o.landing && doorsSpace(o.joined) && o.now < o.until;
  const cached = (o.visiting || !!o.landing) && o.now < s.cacheUntil;
  const available = member && o.connected && s.on === true && (fresh || cached);
  const again = available && fresh ? visitAgain(o.recent, o.member, s, o.joined, o.until, o.now) : null;
  return { member, available, rows: available ? s.rows : [], stale: available && cached && s.rows.length > 0, again: again?.name ?? null };
}
