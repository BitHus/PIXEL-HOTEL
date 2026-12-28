// LIVE PRESENCE PROTOCOL (S1 of docs/PLAN-ONLINE-TEST-2ACC.md; owner 4 Dec scope: ONE generic shared space for the castle square,
// the hotel and a visited room). WebSocket messages { t, ... } as JSON, at most LIVE_MSG_MAX_BYTES each. Pure: the types, one validator
// per client message `t`, and the path playback both sides use. The server owns every position: a client only asks (walk, sit) and
// draws the full path the server sends back once (avatar_path). No account id ever leaves the server: a member is a socket-scoped `sid`.

import type { AvatarLook } from '../avatar.ts';
import { getClothing, type ClothingSlot } from '../clothing.ts';
import { EMOTE_IDS, type EmoteId } from '../emotes.ts';
import { PALETTE } from '../palette.ts';
import type { Facing, Point } from '../types.ts';
import type { OpenDoor } from './doors.ts';
import type { PublicProfile } from './profile.ts';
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
/** Close codes (4000+ = ours); an `error` message with the reason goes first. `silent` with 'unauthorized' = no sign in within LIVE_AUTH_MS (a slow phone), not a bad session. */
export const LIVE_CLOSE = { policy: 4001, breach: 4002, silent: 4003, replaced: 4004, off: 4005, idle: 4006 } as const;
/** Other clothes while in a space: at most one 'look' message per this long (ms); a faster one is dropped. */
export const LIVE_LOOK_GAP_MS = 500;
/** Reconnect waits (ms), the last one repeats. */
export const LIVE_BACKOFF_MS: readonly number[] = [1_000, 2_000, 5_000, 10_000, 30_000];
/** Walking speed in a shared space (px per second), the same as in every room (CLAUDE.md 6). */
export const LIVE_WALK_SPEED = 128;
/** OPEN PUBLIC USE (7 Dec): sockets per client IP at most, and new sockets per IP per minute. */
export const LIVE_SOCKETS_PER_IP = 4;
export const LIVE_UPGRADES_PER_IP_MIN = 20;
/** A socket that sent nothing but pings for this long is closed (code 'idle'); the client reconnects on the next action. */
export const LIVE_IDLE_MS = 30 * 60_000;

// ---------- WATCH THE SQUARE (owner L20, 8 Dec; server switch PB_WATCH, default OFF) ----------
// A player WITHOUT an account (or without a public name) may SEE the others in the castle square and the Grand Hotel entrance:
// read-only, no token, no name, never a member (nobody sees the watcher), sends no position, gets no chat, no names, no profiles.

/** Watch sockets on the whole server at most (members keep the rest of LIVE_SOCKETS_MAX). */
export const LIVE_WATCH_MAX = 40;
/** Watch sockets per client IP at most (on top of the general per-IP socket cap). */
export const LIVE_WATCH_PER_IP = 2;
/** A watch socket is closed this long after its last `watch` message (code 'idle'); the client watches again on the next place change or own action. */
export const LIVE_WATCH_IDLE_MS = 15 * 60_000;
/** One `watch` (space change) per this many ms per socket; a faster one is dropped quietly. */
export const LIVE_WATCH_GAP_MS = 2_000;
/** The spaces a watcher may see (never a player room). 'park' (L2e S2) only while the server has PB_PARK. */
export type LiveWatchSpace = 'square' | 'hotel' | 'park';
export const isWatchSpace = (v: unknown): v is LiveWatchSpace => v === 'square' || v === 'hotel' || v === 'park';

// ---------- NEWCOMERS VISIBLE (owner 17 Dec, ROADMAP 'NEWCOMERS VISIBLE'; server switch PB_NEWCOMERS, default OFF) ----------
// A watcher (no account / no public name) may send its LOOK with `watch`; while the server has PB_NEWCOMERS it then also stands in the
// space as a NEWCOMER member: others see the figure (name '' + newcomer true, drawn with the label "Newcomer"), it may walk and sit,
// nothing else (no name, no chat, no card, no gifts, no visits, never in the doors list). An older server drops the look (a plain
// watcher); an older client never sends one. Own caps, apart from account players (who keep their LIVE_SPACE_MAX places).

/** Newcomer members on the whole server at most (config PB_NEWCOMER_MAX). */
export const LIVE_NEWCOMER_MAX = 30;
/** Newcomer members per client IP at most (config PB_NEWCOMER_PER_IP). */
export const LIVE_NEWCOMER_PER_IP = 2;
/** Newcomer members per space at most (on top of the LIVE_SPACE_MAX account places: a newcomer never takes an account player's place). */
export const LIVE_NEWCOMER_SPACE_MAX = 12;
/** The label drawn over a newcomer (no name is ever sent). */
export const NEWCOMER_LABEL = 'Newcomer';

// ---------- S3 chat (server switch PB_CHAT, default OFF) ----------

/** SLOW MODE: one line per this many ms per member, and at most LIVE_CHAT_WINDOW_MAX lines in LIVE_CHAT_WINDOW_MS. */
export const LIVE_CHAT_GAP_MS = 1_500;
export const LIVE_CHAT_WINDOW_MAX = 6;
export const LIVE_CHAT_WINDOW_MS = 10_000;
/** The same line this many times in a row is refused (the 3rd identical line). */
export const LIVE_CHAT_REPEAT_MAX = 3;
/** S13: after this many filtered lines within LIVE_CHAT_FILTERED_MS an account waits ('slow'), so the filter cannot be tried out freely. */
export const LIVE_CHAT_FILTERED_MAX = 5;
export const LIVE_CHAT_FILTERED_MS = 30_000;
/** A report keeps this many lines of the space as context. */
export const LIVE_CHAT_CONTEXT = 10;
/** The chat log is kept this long (only for reports), then pruned. */
export const LIVE_CHAT_LOG_MS = 7 * 86_400_000;
/** AUTO-MUTE: this many reports from different accounts within the window mute the target for LIVE_AUTOMUTE_MS. */
export const LIVE_AUTOMUTE_REPORTS = 3;
export const LIVE_AUTOMUTE_WINDOW_MS = 86_400_000;
export const LIVE_AUTOMUTE_MS = 10 * 60_000;
/** S5 (audit 27 Dec): only a reporter whose account is at least this old counts for the auto-mute (a bully makes three accounts in a minute). */
export const LIVE_REPORTER_AGE_MS = 86_400_000;
/** Reports per account per minute and per day; mutes kept per account. */
export const LIVE_REPORTS_PER_MIN = 5;
export const LIVE_REPORTS_PER_DAY = 20;
/** S9: the reported text of a HANDLED report is removed this long after the report was made. */
export const LIVE_REPORT_DONE_KEEP_MS = 30 * 86_400_000;
/** AU-3: a member who LEFT the space can still be reported or muted by the members there for this long (by its old sid; server memory only, no text kept). */
export const LIVE_REPORT_LEFT_MS = 5 * 60_000;
/** AU-3: at most this many recently-left members are remembered per space (oldest dropped). */
export const LIVE_LEFT_KEEP_MAX = 30;
export const LIVE_MUTES_MAX = 500;
/** Raw chat text longer than this is a bad message (the filter cuts to CHAT_TEXT_MAX characters later). */
export const LIVE_CHAT_RAW_MAX = 600;

export const CHAT_REPORT_KINDS = ['rude', 'spam', 'unsafe', 'name', 'other'] as const;
export type ChatReportKind = (typeof CHAT_REPORT_KINDS)[number];
/** Why a chat line was not sent (to the sender only). */
export type ChatRefusal = 'off' | 'not_in_space' | 'filtered' | 'slow' | 'repeat' | 'muted'
  /** 28 Dec: no chat in a visited room while its host is not in it (nobody there can send a visitor out). An older client shows its default line. */
  | 'host_away';

// ---------- spaces ----------

/** A shared space: the castle square, the Grand Hotel (lobby), the town park (L2e S2, server flag PB_PARK; an older server refuses
 * the id, so a client joins it only while /api/health lists PB_PARK), or a visited room (`room:<public name key>`, S2). */
export type LiveSpaceId = 'square' | 'hotel' | 'park' | `room:${string}`;

/** Room keys are public names in lower case: letters, digits, spaces, 1 to 24 characters. */
const ROOM_KEY = /^[a-z0-9][a-z0-9 ]{0,23}$/;

export function parseSpaceId(v: unknown): LiveSpaceId | null {
  if (v === 'square' || v === 'hotel' || v === 'park') return v;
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
  /** NEWCOMERS VISIBLE: a player without an account or public name (name is ''); absent = an account player. */
  newcomer?: true;
}

// ---------- client -> server ----------

export type LiveClientMessage =
  | { t: 'auth'; token: string; v: number }
  /** WATCH (PB_WATCH): instead of auth as the FIRST message (no token), or later to change the watched space. Read-only. */
  | { t: 'watch'; space: LiveWatchSpace; v: number; look?: AvatarLook }
  | { t: 'join'; space: LiveSpaceId; look: AvatarLook }
  /** 27 Dec: other clothes, without leaving the space. Only to a server whose hello says look: true. */
  | { t: 'look'; look: AvatarLook }
  | { t: 'leave' }
  | { t: 'walk'; x: number; y: number }
  | { t: 'sit'; uid: number; index: number }
  | { t: 'emote'; id: EmoteId }
  | { t: 'ping' }
  /** S3: one public line to the space (filtered on the server). */
  | { t: 'chat'; text: string }
  /** S3: mute (on) or unmute a member for me; kept on the server across reconnects. */
  | { t: 'mute'; sid: number; on: boolean }
  /** S3: report a member (and optionally one of its lines); the server keeps the last lines of the space. */
  | { t: 'report'; sid: number; kind: ChatReportKind; lineId?: number }
  /** F8 PLAYER CARD: the public profile of a member in my space (net/profile.ts). */
  | { t: 'profile'; sid: number }
  /** OPEN DOORS (PB_DOORS): the listed rooms open now (net/doors.ts); one per LIVE_DOORS_GAP_MS. Members only (a watcher may not ask). */
  | { t: 'doors' };

// ---------- server -> client ----------

export type LiveErrorCode =
  | 'bad_message' | 'unauthorized' | 'guest_not_allowed' | 'not_tester' | 'no_public_name' | 'too_old'
  | 'space_closed' | 'no_space' | 'space_full' | 'not_in_space' | 'bad_path' | 'seat_taken' | 'no_seat' | 'replaced' | 'server_full'
  /** S2: the host closed the door (or blocked you) while you were inside a visited room; you are out of the space, the socket stays. */
  | 'door_closed'
  /** 7 Dec: no action but pings for LIVE_IDLE_MS; reconnect on the next action (not final). */
  | 'idle'
  /** S3: mute / report of a sid that is not online here. */
  | 'no_member'
  /** F8: too many profile requests (LIVE_PROFILES_PER_MIN); not final. */
  | 'busy';

export type LiveServerMessage =
  /** watch: true = a read-only watch socket (no member, no requests but watch / leave / ping). */
  | { t: 'hello'; you: number; v: number; watch?: true; newcomer?: true; look?: true }
  | { t: 'space_state'; space: LiveSpaceId; members: LiveMember[]; at: number }
  | { t: 'joined'; member: LiveMember }
  | { t: 'left'; sid: number }
  | { t: 'avatar_path'; sid: number; path: Point[]; at: number }
  | { t: 'sat'; sid: number; uid: number; index: number; x: number; y: number; facing: Facing }
  | { t: 'emote'; sid: number; id: EmoteId }
  | { t: 'pong'; at: number }
  | { t: 'error'; code: LiveErrorCode; joinThrottled?: true }
  /** S3: a public line in the space (never sent to members who muted the speaker). lineId = the server's log id (for a report). */
  | { t: 'chat'; sid: number; lineId: number; name: string; text: string; at: number }
  /** S3: your line was not sent (to you only). `until` = when a moderation mute ends. */
  | { t: 'chat_refused'; reason: ChatRefusal; until?: number }
  /** S3: you have (un)muted this member (after a mute, and when a muted member is in or joins your space). */
  | { t: 'mute_state'; sid: number; on: boolean }
  /** S3: your report was stored. */
  | { t: 'reported'; sid: number }
  /** Your report was NOT stored: too many of them; again after `waitMs`. */
  | { t: 'report_refused'; sid: number; waitMs: number }
  /** F8: the public profile of member sid (a whitelist built from the stored save; net/profile.ts). */
  | { t: 'profile'; sid: number; profile: PublicProfile }
  /** OPEN DOORS: on false = PB_DOORS is off (rows empty). Rows: public name + people inside, nothing else (net/doors.ts). */
  | { t: 'doors'; on: boolean; rows: OpenDoor[] };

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
  // EI-R2: the new optional slots (an older client sends none of them).
  if (!clothingOk(v.back, 'back', true) || !clothingOk(v.hand, 'hand', true) || !clothingOk(v.face, 'face', true) || !clothingOk(v.shoesStyle, 'shoes', true)) return null;
  const look: AvatarLook = { skin: v.skin, hair: v.hair, hairStyle: v.hairStyle as string, top: v.top as string, shirt: v.shirt, bottoms: v.bottoms as string, legs: v.legs, shoes: v.shoes };
  if (typeof v.hat === 'string' && v.hat !== '') look.hat = v.hat;
  if (typeof v.outer === 'string' && v.outer !== '') look.outer = v.outer;
  for (const f of ['back', 'hand', 'face', 'shoesStyle'] as const) if (typeof v[f] === 'string' && v[f] !== '') look[f] = v[f] as string;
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
    case 'watch': {
      if (!isWatchSpace(v.space) || !isInt(v.v, 0, 1_000_000)) return null;
      // NEWCOMERS: a look that does not pass is dropped (the socket stays a plain watcher), never a breach.
      const look = v.look === undefined ? null : parseLook(v.look);
      return look ? { t: 'watch', space: v.space, v: v.v, look } : { t: 'watch', space: v.space, v: v.v };
    }
    case 'join': {
      const space = parseSpaceId(v.space);
      const look = parseLook(v.look);
      return space && look ? { t: 'join', space, look } : null;
    }
    case 'look': {
      const look = parseLook(v.look);
      return look ? { t: 'look', look } : null;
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
    case 'chat':
      return typeof v.text === 'string' && v.text.length > 0 && v.text.length <= LIVE_CHAT_RAW_MAX ? { t: 'chat', text: v.text } : null;
    case 'mute':
      return isInt(v.sid, 1, 2 ** 31) && typeof v.on === 'boolean' ? { t: 'mute', sid: v.sid, on: v.on } : null;
    case 'profile':
      return isInt(v.sid, 1, 2 ** 31) ? { t: 'profile', sid: v.sid } : null;
    case 'doors':
      return { t: 'doors' };
    case 'report': {
      if (!isInt(v.sid, 1, 2 ** 31) || typeof v.kind !== 'string' || !(CHAT_REPORT_KINDS as readonly string[]).includes(v.kind)) return null;
      if (v.lineId !== undefined && !isInt(v.lineId, 1, Number.MAX_SAFE_INTEGER)) return null;
      const r: Extract<LiveClientMessage, { t: 'report' }> = { t: 'report', sid: v.sid, kind: v.kind as ChatReportKind };
      if (v.lineId !== undefined) r.lineId = v.lineId as number;
      return r;
    }
    default:
      return null;
  }
}

// ---------- what a watcher receives ----------

/**
 * WATCH: the copy of a space message a read-only watcher gets, or null (not for watchers). Positions, paths, seats, emotes and leaves
 * pass; every NAME is blanked (no account = no harvesting who is online by name); chat, mutes, reports and profiles never go out.
 */
export function watcherView(m: LiveServerMessage): LiveServerMessage | null {
  switch (m.t) {
    case 'space_state':
      return { ...m, members: m.members.map((x) => ({ ...x, name: '' })) };
    case 'joined':
      return { t: 'joined', member: { ...m.member, name: '' } };
    case 'left':
    case 'avatar_path':
    case 'sat':
    case 'emote':
    case 'pong':
    case 'error':
    case 'hello':
      return m;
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

/** O3: the shortest jittered reconnect wait (ms), so a flood of drops never reconnects in the same instant. */
export const LIVE_BACKOFF_MIN_MS = 250;
/** O3 FULL JITTER (client only): a random wait between LIVE_BACKOFF_MIN_MS and backoffMs(tries); `r` in [0, 1) comes from the caller. */
export function backoffJitterMs(tries: number, r: number): number {
  const cap = backoffMs(tries);
  const k = Number.isFinite(r) ? Math.min(Math.max(r, 0), 1) : 1;
  return Math.max(LIVE_BACKOFF_MIN_MS, Math.floor(k * cap));
}

/** O3 GHOSTS: the others stay as they were this long after the own connection dropped (ms), then go see-through ... */
export const LIVE_GHOST_FADE_MS = 5_000;
/** ... and this long after the drop they are gone (no frozen ghosts; a reconnect brings them back from the server). */
export const LIVE_GHOST_GONE_MS = 20_000;
export type GhostStage = 'live' | 'faded' | 'gone';
/** How the others are shown `now` when the own connection dropped at `lostAt` (null = connected). */
export function ghostStage(lostAt: number | null, now: number): GhostStage {
  if (lostAt === null) return 'live';
  const gone = now - lostAt;
  if (gone >= LIVE_GHOST_GONE_MS) return 'gone';
  return gone >= LIVE_GHOST_FADE_MS ? 'faded' : 'live';
}
