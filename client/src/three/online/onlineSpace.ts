// ONLINE S1 CLIENT, the pure part (no three.js, no DOM, no clock: `now` is passed in): which shared space the player stands in, the
// walk sender that keeps under the server's 10 msg/s, which remote people are drawn (nearest first, capped), how a remote figure
// follows its server position, which seat a sit spot belongs to, and the tile texts. The renderer (remoteAvatars3d.ts) and the
// wiring (onlineTile3d.ts) only call these.
import {
  EMOTE_ID_LABELS, HOTEL_LOBBY_ID, LIVE_FIXED_SEAT_UID, LIVE_SPACE_MAX, parseSpaceId, SQUARE_ROOM_ID, seatSpots, VISIT_ROOM_ID, type EmoteId, type LiveErrorCode, type LiveSpaceDef, type LiveSpaceId, type Point,
} from '@pixel-hotel/shared';

/** S2: the visited room shown now (its public name key, or null) and the player's own public name key + whether the own suite is shown. */
export interface RoomPresence {
  visitKey: string | null;
  ownKey: string | null;
  ownSuite: boolean;
  /** L2e S2: the room shown is the town park (the lakeside while the park is on) AND the server has PB_PARK (an older server refuses
   * the 'park' id, so the client never joins it before /api/health says so). */
  park?: boolean;
}

/**
 * The live space of the room shown now: the castle square, the Grand Hotel lobby, a visited suite (`room:<host key>`, S2) or the own
 * suite (`room:<own key>`: the host is in the own room space, so visitors and host see each other); null anywhere else (the tavern,
 * farm, landings, the realm, runs).
 */
export function liveSpaceForRoom(roomId: number, away: boolean, rooms: RoomPresence | null = null): LiveSpaceId | null {
  if (away) return null;
  if (roomId === SQUARE_ROOM_ID) return 'square';
  if (roomId === HOTEL_LOBBY_ID) return 'hotel';
  if (roomId === VISIT_ROOM_ID) return rooms?.visitKey ? parseSpaceId(`room:${rooms.visitKey}`) : null;
  if (rooms?.ownSuite && rooms.ownKey && roomId >= 0) return parseSpaceId(`room:${rooms.ownKey}`);
  if (rooms?.park) return 'park';
  return null;
}

/** The toast of a visit by name that did not open (unknown, closed door, blocked all read the same: no name guessing). */
export function visitErrorText(error: string): string {
  if (error === 'network') return 'No connection to the server';
  if (error === 'unauthorized') return 'Sign in first (Menu, Account)';
  if (error === 'rate_limited') return 'Too many tries. Wait a minute';
  return 'No room by that name';
}

/** Only undo local actions in the space that is still on screen. */
export function refusalAction(space: LiveSpaceId | null, visitKey: string | null, error: { code: LiveErrorCode; joinThrottled?: true }): 'leave' | 'stand' | null {
  // The host's own furniture may be newer than the server's saved layout.
  if (space && (error.code === 'seat_taken' || error.code === 'no_seat')) {
    if (space.startsWith('room:') && (visitKey ? space !== `room:${visitKey}` : error.code === 'no_seat')) return null;
    return 'stand';
  }
  if (visitKey && space === `room:${visitKey}` &&
      (error.code === 'door_closed' || (error.code === 'no_space' && !error.joinThrottled))) return 'leave';
  return null;
}

/** S2: errors that are quiet inside a room space (the host's own walks are planned on the live room, the server knows the saved one; no_space = the own suite has no cloud save yet). */
export function quietInRoom(code: LiveErrorCode): boolean {
  return code === 'bad_path' || code === 'no_seat' || code === 'seat_taken' || code === 'no_space';
}

/** The emote id of an own 'emote' chat line (the wheel logs EMOTE_ID_LABELS[k]); null for any other text. */
export function emoteIdFromLabel(text: string): EmoteId | null {
  for (const [id, label] of Object.entries(EMOTE_ID_LABELS) as [EmoteId, string][]) if (label === text) return id;
  return null;
}

/** Smallest gap between two walk messages (ms): at most 5 a second, the server allows 10 (pings, sits and emotes share the rest). */
export const WALK_SEND_GAP_MS = 200;
/** A new walk target closer than this to the last one sent is not sent again (px). */
export const WALK_SAME_PX = 2;

/** Latest-wins walk sender: push targets as they come, tick() answers the one to send now (or null). */
export class WalkThrottle {
  private pending: Point | null = null;
  private last: Point | null = null;
  private sentAt = -Infinity;

  constructor(private readonly gapMs = WALK_SEND_GAP_MS) {}

  push(p: Point): void {
    this.pending = { x: p.x, y: p.y };
  }

  /** Forget the last target (a new join: the server put us on its arrival spot). */
  reset(): void {
    this.pending = null;
    this.last = null;
    this.sentAt = -Infinity;
  }

  /** The last target sent (or null). */
  get lastSent(): Point | null {
    return this.last;
  }

  tick(now: number): Point | null {
    const p = this.pending;
    if (!p || now - this.sentAt < this.gapMs) return null;
    this.pending = null;
    if (this.last && Math.hypot(p.x - this.last.x, p.y - this.last.y) < WALK_SAME_PX) return null;
    this.last = p;
    this.sentAt = now;
    return p;
  }
}

/** Remote figures drawn at most: the space cap on a computer, fewer on a phone (triangle budget). */
export const REMOTE_DRAW_MAX = LIVE_SPACE_MAX;
export const REMOTE_DRAW_MAX_PHONE = 12;

/** The ones to draw: never self, nearest to `own` first (ties by sid), at most `max`. */
export function pickDrawn<T extends { sid: number; x: number; y: number; self: boolean }>(list: readonly T[], own: Point, max: number): T[] {
  return list
    .filter((a) => !a.self)
    .map((a) => ({ a, d: Math.hypot(a.x - own.x, a.y - own.y) }))
    .sort((p, q) => p.d - q.d || p.a.sid - q.a.sid)
    .slice(0, Math.max(0, max))
    .map((p) => p.a);
}

/** Further than this from its server position a figure jumps there (a reconnect, a long lag) instead of walking (px). */
export const REMOTE_SNAP_PX = 160;
/** Closer than this it counts as there (px). */
export const REMOTE_THERE_PX = 0.5;
/** The figure walks a little faster than the server pace, so a lag closes by itself (x LIVE_WALK_SPEED). */
export const REMOTE_CATCH_UP = 1.15;

/** How a drawn figure follows its server position this frame. */
export function remoteMove(cur: Point, target: Point): 'snap' | 'walk' | 'stay' {
  const d = Math.hypot(target.x - cur.x, target.y - cur.y);
  if (d > REMOTE_SNAP_PX) return 'snap';
  return d > REMOTE_THERE_PX ? 'walk' : 'stay';
}

/** The furniture uid of a seat spot in the space (the own avatar sat there): the piece whose seat `index` lies on that spot; null = none. */
export function seatUidAt(def: LiveSpaceDef, spot: Point & { index?: number }): number | null {
  if (typeof spot.index !== 'number') return null;
  if (def.seats) {
    // L2e S2 park benches: FIXED seats (no furniture), sent as LIVE_FIXED_SEAT_UID + the seat index.
    const f = def.seats[spot.index];
    return f && Math.abs(f.x - spot.x) < 1 && Math.abs(f.y - spot.y) < 1 ? LIVE_FIXED_SEAT_UID : null;
  }
  for (const item of def.items) {
    let type: ReturnType<LiveSpaceDef['lookup']> | undefined;
    try {
      type = def.lookup(item.typeId);
    } catch {
      continue;
    }
    if (!type) continue;
    const s = seatSpots(item, type)[spot.index];
    if (s && Math.abs(s.x - spot.x) < 1 && Math.abs(s.y - spot.y) < 1) return item.uid;
  }
  return null;
}

/** The tile's toast for a refusal. */
export function onlineErrorText(code: LiveErrorCode): string {
  switch (code) {
    case 'not_tester':
      return 'Online is not open for your account yet';
    case 'no_public_name':
      return 'Choose a public name first (Menu, Online)';
    case 'space_closed':
      return 'Online is closed right now. You play on your own';
    case 'guest_not_allowed':
      return 'Make an account to go online (Menu, Online)';
    case 'unauthorized':
      return 'Sign in again (Menu, Account)';
    case 'too_old':
      return 'This game is too old for the server. Reload';
    case 'replaced':
      return 'Online in another tab or on another device now';
    case 'space_full':
      return 'This place is full right now';
    case 'server_full':
      return 'The server is full. Try again soon';
    case 'door_closed':
      return 'The door of this room was closed';
    case 'busy':
      return 'Wait a moment, then try again';
    case 'no_member':
      return 'That player is not here any more';
    case 'seat_taken':
      return 'Someone sits there already';
    default:
      return `Online: ${code.replace(/_/g, ' ')}`;
  }
}

/**
 * ONLINE GATE (owner 7 Dec late: the square and the Grand Hotel entrance are ALWAYS shared once signed in, no toggle): may this device
 * join a live space now? signed_out / guest = solo as before; held = the server gave a final refusal for THIS session (no name yet,
 * not open, too old, replaced, unauthorized): no reconnect loop until the session changes or the name is claimed.
 */
export type OnlineGate = 'signed_out' | 'guest' | 'held' | 'ready';
export function onlineGate(s: { token: string | null; guest: boolean; heldFor: string | null }): OnlineGate {
  if (!s.token) return 'signed_out';
  if (s.guest) return 'guest';
  if (s.heldFor !== null && s.heldFor === s.token) return 'held';
  return 'ready';
}

/** The Menu tile label: 'Go online' while there is no account on this device, else 'Online'. */
export function onlineTileLabel(gate: OnlineGate): string {
  return gate === 'signed_out' || gate === 'guest' ? 'Go online' : 'Online';
}

/** The status line on the Online card. */
export function onlineStatusText(gate: OnlineGate, status: 'off' | 'connecting' | 'open' | 'waiting' | 'stopped', name: string | null, last: LiveErrorCode | null, inSpace: boolean, park = false): string {
  if (gate === 'signed_out' || gate === 'guest') return 'You play on your own. Make an account (or log in) to meet other players.';
  if (!name) return 'Choose a public name to go online.';
  if (gate === 'held' && last) return onlineErrorText(last);
  if (!inSpace) return `Online as ${name}. Go to the castle square${park ? ', the Grand Hotel entrance or the town park' : ' or the Grand Hotel entrance'} to meet others.`;
  if (status === 'open') return `Online as ${name}. Others here can see you.`;
  return `Online as ${name}: connecting...`;
}

/** L2e S2: is this point a FIXED seat of the space (a park bench seat, off the walk grid)? The own walk onto it is not sent as a walk
 * (the server would refuse a target off the map): the sit that follows carries it. */
export function onFixedSeat(def: LiveSpaceDef | null, p: Point): boolean {
  return !!def?.seats?.some((f) => Math.abs(f.x - p.x) < 1 && Math.abs(f.y - p.y) < 1);
}

/** L2e S2: did the server's health flags open the live park (PB_WS + PB_PRESENCE + PB_PARK)? */
export function parkOnByHealth(health: unknown): boolean {
  const flags = (health as { flags?: unknown } | null)?.flags;
  return Array.isArray(flags) && ['PB_WS', 'PB_PRESENCE', 'PB_PARK'].every((f) => flags.includes(f));
}

/** L2e S2: the seat indexes of a fixed-seat space held by OTHER players now (the townsfolk and the own avatar keep off them). */
export function heldFixedSeats(list: readonly { self: boolean; seated: boolean; seat: { uid: number; index: number } | null }[]): Set<number> {
  const out = new Set<number>();
  for (const a of list) if (!a.self && a.seated && a.seat && a.seat.uid === LIVE_FIXED_SEAT_UID) out.add(a.seat.index);
  return out;
}
