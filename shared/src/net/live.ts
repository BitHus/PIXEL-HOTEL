// LIVE PRESENCE PROTOCOL (S1 of docs/PLAN-ONLINE-TEST-2ACC.md; owner 4 Dec scope: ONE generic shared space for the castle square,
// the hotel and a visited room). WebSocket messages { t, ... } as JSON, at most LIVE_MSG_MAX_BYTES each. Pure: the types, one validator
// per client message `t`, and the path playback both sides use. The server owns every position: a client only asks (walk, sit) and
// draws the full path the server sends back once (avatar_path). No account id ever leaves the server: a member is a socket-scoped `sid`.

import type { AvatarLook } from '../avatar.ts';
import { getClothing, type ClothingSlot } from '../clothing.ts';
import { EMOTE_IDS, type EmoteId } from '../emotes.ts';
import { PALETTE } from '../palette.ts';
import type { Facing, Point } from '../types.ts';
import { utf8Bytes } from './protocol.ts';

/** Bumped when the message shapes change incompatibly; the server sends its own in `hello`, an older client stops. */
export const LIVE_PROTOCOL_VERSION = 1;
/** The socket path on the server (nginx forwards wss://server.pocketbarrel.com/ws). */
export const LIVE_WS_PATH = '/ws';
/** Largest message either way (bytes). */
export const LIVE_MSG_MAX_BYTES = 4096;
/** Open sockets on one server at most. */
export const LIVE_SOCKETS_MAX = 200;
/** Members in one shared space at most. */
export const LIVE_SPACE_MAX = 25;
/** Messages per second per socket (token bucket); every drop is a breach, LIVE_BREACHES_CLOSE breaches close the socket. */
export const LIVE_MSG_PER_S = 10;
export const LIVE_BREACHES_CLOSE = 3;
/** One emote per this many ms per member (a faster one is dropped quietly). */
export const LIVE_EMOTE_GAP_MS = 2000;
/** The client pings this often; the server closes a socket silent for LIVE_SILENCE_MS. */
export const LIVE_PING_MS = 25_000;
export const LIVE_SILENCE_MS = 60_000;
/** The first message must be `auth` within this time. */
export const LIVE_AUTH_MS = 5_000;
/** Reconnect waits (ms), the last one repeats. */
export const LIVE_BACKOFF_MS: readonly number[] = [1_000, 2_000, 5_000, 10_000, 30_000];
/** Walking speed in a shared space (px per second), the same as in every room (CLAUDE.md 6). */
export const LIVE_WALK_SPEED = 128;

// ---------- spaces ----------

/** A shared space: the castle square, the Grand Hotel (lobby), or a visited room (`room:<public name key>`, S2). */
export type LiveSpaceId = 'square' | 'hotel' | `room:${string}`;

/** Room keys are public names in lower case: letters, digits, spaces, 1 to 24 characters. */
const ROOM_KEY = /^[a-z0-9][a-z0-9 ]{0,23}$/;

export function parseSpaceId(v: unknown): LiveSpaceId | null {
  if (v === 'square' || v === 'hotel') return v;
  if (typeof v === 'string' && v.startsWith('room:') && ROOM_KEY.test(v.slice(5))) return v as LiveSpaceId;
  return null;
}

// ---------- members ----------

/** What every client in a space knows about a member. `sid` is socket-scoped (a new number on every connect), never the account id. */
export interface LiveMember {
  sid: number;
  /** The public name (claimed and filtered at claim, O4). */
  name: string;
  look: AvatarLook;
  /** The path the server last sent (from the start point; one point = standing) and when it started (server ms). */
  path: Point[];
  at: number;
  facing: Facing;
  /** Seat being used: furniture uid + seat index (the position is the seat spot). */
  seat: { uid: number; index: number } | null;
}

// ---------- client -> server ----------

export type LiveClientMessage =
  | { t: 'auth'; token: string; v: number }
  | { t: 'join'; space: LiveSpaceId; look: AvatarLook }
  | { t: 'leave' }
  | { t: 'walk'; x: number; y: number }
  | { t: 'sit'; uid: number; index: number }
  | { t: 'emote'; id: EmoteId }
  | { t: 'ping' };

// ---------- server -> client ----------

export type LiveErrorCode =
  | 'bad_message' | 'unauthorized' | 'guest_not_allowed' | 'not_tester' | 'no_public_name' | 'too_old'
  | 'space_closed' | 'no_space' | 'space_full' | 'not_in_space' | 'bad_path' | 'seat_taken' | 'no_seat' | 'replaced' | 'server_full'
  /** S2: the host closed the door (or blocked you) while you were inside a visited room; you are out of the space, the socket stays. */
  | 'door_closed';

export type LiveServerMessage =
  | { t: 'hello'; you: number; v: number }
  | { t: 'space_state'; space: LiveSpaceId; members: LiveMember[]; at: number }
  | { t: 'joined'; member: LiveMember }
  | { t: 'left'; sid: number }
  | { t: 'avatar_path'; sid: number; path: Point[]; at: number }
  | { t: 'sat'; sid: number; uid: number; index: number; x: number; y: number; facing: Facing }
  | { t: 'emote'; sid: number; id: EmoteId }
  | { t: 'pong'; at: number }
  | { t: 'error'; code: LiveErrorCode };

// ---------- validation ----------

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
/** World px in a shared space: the biggest map is far below this. */
const COORD_MAX = 100_000;
const isCoord = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= COORD_MAX;

/** A clothing id of the right slot (or missing / empty when allowed). Ownership cannot be checked here: the save is the player's (stage A). */
function clothingOk(v: unknown, slot: ClothingSlot, optional: boolean): boolean {
  if (v === undefined || v === '') return optional;
  if (typeof v !== 'string' || v.length > 40) return false;
  return getClothing(v)?.slot === slot;
}

/** An AvatarLook with known clothing ids and palette colours; anything else is refused. Returns a clean copy (no extra keys). */
export function parseLook(v: unknown): AvatarLook | null {
  if (!isObj(v)) return null;
  const colour = (c: unknown): c is number => isInt(c, 0, PALETTE.length - 1);
  if (!colour(v.skin) || !colour(v.hair) || !colour(v.shirt) || !colour(v.legs) || !colour(v.shoes)) return null;
  if (!clothingOk(v.hairStyle, 'hair', false) || !clothingOk(v.top, 'top', false) || !clothingOk(v.bottoms, 'bottoms', false)) return null;
  if (!clothingOk(v.hat, 'hat', true) || !clothingOk(v.outer, 'outer', true)) return null;
  const look: AvatarLook = { skin: v.skin, hair: v.hair, hairStyle: v.hairStyle as string, top: v.top as string, shirt: v.shirt, bottoms: v.bottoms as string, legs: v.legs, shoes: v.shoes };
  if (typeof v.hat === 'string' && v.hat !== '') look.hat = v.hat;
  if (typeof v.outer === 'string' && v.outer !== '') look.outer = v.outer;
  return look;
}

/** One validator per `t`: the parsed message, or null (too big, not JSON, unknown `t`, a bad field). Extra keys are dropped. */
export function parseClientMessage(text: string): LiveClientMessage | null {
  if (typeof text !== 'string' || utf8Bytes(text) > LIVE_MSG_MAX_BYTES) return null;
  let v: unknown;
  try {
    v = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isObj(v)) return null;
  switch (v.t) {
    case 'auth':
      return typeof v.token === 'string' && v.token.length > 0 && v.token.length <= 200 && isInt(v.v, 0, 1_000_000) ? { t: 'auth', token: v.token, v: v.v } : null;
    case 'join': {
      const space = parseSpaceId(v.space);
      const look = parseLook(v.look);
      return space && look ? { t: 'join', space, look } : null;
    }
    case 'leave':
      return { t: 'leave' };
    case 'walk':
      return isCoord(v.x) && isCoord(v.y) ? { t: 'walk', x: v.x, y: v.y } : null;
    case 'sit':
      return isInt(v.uid, -1_000_000_000, 1_000_000_000) && isInt(v.index, 0, 16) ? { t: 'sit', uid: v.uid, index: v.index } : null;
    case 'emote':
      return typeof v.id === 'string' && (EMOTE_IDS as readonly string[]).includes(v.id) ? { t: 'emote', id: v.id as EmoteId } : null;
    case 'ping':
      return { t: 'ping' };
    default:
      return null;
  }
}

// ---------- the token bucket (per socket) ----------

export interface LiveBucket {
  tokens: number;
  at: number;
}

/** Takes one message from a bucket of `perS` per second (burst = perS). Returns the new bucket and whether the message may pass. */
export function takeToken(b: LiveBucket, now: number, perS: number = LIVE_MSG_PER_S): { bucket: LiveBucket; ok: boolean } {
  const refill = Math.max(0, now - b.at) * (perS / 1000);
  const tokens = Math.min(perS, b.tokens + refill);
  if (tokens < 1) return { bucket: { tokens, at: now }, ok: false };
  return { bucket: { tokens: tokens - 1, at: now }, ok: true };
}

// ---------- path playback ----------

/** Where a walker is `now`, given the path it started at `at` (ms) and the speed in px/s. Before `at` = the start; past the end = the end. */
export function positionOnPath(path: readonly Point[], at: number, now: number, speed: number = LIVE_WALK_SPEED): Point {
  if (path.length === 0) return { x: 0, y: 0 };
  let budget = (Math.max(0, now - at) * speed) / 1000;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!;
    const b = path[i]!;
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    if (d >= budget) return d === 0 ? { x: b.x, y: b.y } : { x: a.x + ((b.x - a.x) * budget) / d, y: a.y + ((b.y - a.y) * budget) / d };
    budget -= d;
  }
  const last = path[path.length - 1]!;
  return { x: last.x, y: last.y };
}

/** The next reconnect wait after `tries` failed tries (0 = the first wait). */
export const backoffMs = (tries: number): number => LIVE_BACKOFF_MS[Math.min(Math.max(0, tries), LIVE_BACKOFF_MS.length - 1)]!;
