// The online protocol of stage A (docs/PLAN-ONLINE.md P1 + read-only visits): HTTP paths, request and response shapes, error codes,
// and the pure account rules both sides use (the server enforces them, the client may check early). No network code here.
// Every body is JSON; a refusal is { error: ApiErrorCode } with an HTTP status. Auth: header `Authorization: Bearer <token>`.

import type { AvatarLook } from '../avatar.ts';
import type { GiftError } from './gift.ts';
import { foldLookalikes } from './chatFilter.ts';
import type { BigCatchError } from '../bigCatch.ts';
import type { RoomKind } from '../room.ts';
import type { Facing } from '../types.ts';
import type { GuestErrorCode } from './guest.ts';

/** UTF-8 length in bytes (pure; shared/ has no TextEncoder or Buffer types). */
export function utf8Bytes(s: string): number {
  let n = 0;
  for (const ch of s) {
    const c = ch.codePointAt(0) ?? 0;
    n += c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
  }
  return n;
}

/** Every HTTP endpoint of the server. `visit` is a prefix: GET `${API_PATHS.visit}<code>`. */
export const API_PATHS = {
  health: '/api/health',
  register: '/api/register',
  login: '/api/login',
  logout: '/api/logout',
  save: '/api/save',
  saveMeta: '/api/save/meta',
  roomsMine: '/api/rooms/mine',
  roomsShare: '/api/rooms/share',
  roomsPublic: '/api/rooms/public',
  roomsBlock: '/api/rooms/block',
  /** GET = the players the signed-in owner sent out of the own rooms (SentOutPlayer rows, newest first). */
  roomsBlocks: '/api/rooms/blocks',
  visit: '/api/visit/',
  /** Prefix: GET `${API_PATHS.visitName}<public name>` (URL-encoded). */
  visitName: '/api/visit/name/',
  /** GET = the own public name (or null); POST { name } claims it once. */
  publicName: '/api/account/public-name',
  /** POST { password }: the signed-in player deletes the own account and everything tied to it (403 bad_password = nothing deleted). */
  accountDelete: '/api/account/delete',
  visitReport: '/api/visit/report',
  /** GET (S0 online test): 200 { tester: true, flags, publicName } for a tester; 403 not_tester otherwise (the tile shows 'Not in the test'). */
  onlineStatus: '/api/online/status',
} as const;

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 16;
export const PASSWORD_MIN = 8;
/** bcrypt only reads 72 bytes. */
export const PASSWORD_MAX_BYTES = 72;
export const RESERVED_USERNAMES: readonly string[] = ['admin', 'administrator', 'root', 'moderator', 'mod', 'system', 'support', 'pocketbarrel', 'owner', 'staff', 'null', 'undefined'];
/** S7 (27 Dec): the passwords every guesser tries first (8 characters and up, lower case). Only a NEW password is checked, never a login. */
const COMMON_PASSWORDS: ReadonlySet<string> = new Set(
  `password password1 password12 password123 password1234 password! passw0rd p@ssw0rd p@ssword 12345678 123456789 1234567890 12345678910 0123456789
  87654321 987654321 9876543210 0987654321 11223344 1122334455 12341234 123123123 123454321 147258369 159357456 789456123 456789123 123456123 12121212
  11112222 123321123 1234qwer 1q2w3e4r 1q2w3e4r5t 1qaz2wsx 1qazxsw2 q1w2e3r4 q1w2e3r4t5 qwertyui qwertyuiop qwerty12 qwerty123 qwerty1234 qwerty12345
  123qweasd qweasdzxc qazwsxedc asdfghjk asdfghjkl zxcvbnm1 zxcvbnm123 abcdefgh abcdefghi abcd1234 abc12345 abc123456 a1b2c3d4 aa123456 a1234567 a12345678
  iloveyou iloveyou1 iloveyou2 ilovegod sunshine sunshine1 princess princess1 football football1 baseball baseball1 basketball superman superman1 batman123
  spiderman starwars pokemon1 pokemon123 minecraft minecraft1 minecraft123 roblox123 fortnite fortnite1 fortnite123 trustno1 whatever computer internet
  samsung1 letmein1 letmein123 welcome1 welcome123 changeme changeme123 admin123 admin1234 administrator dragon123 monkey123 shadow123 master123 michael1
  jennifer jonathan charlie1 chocolate butterfly liverpool liverpool1 chelsea1 arsenal1 barcelona juventus realmadrid wachtwoord wachtwoord1 wachtwoord123
  welkom01 welkom123 voetbal1 voetbal123 geheim123 amsterdam feyenoord pocketbarrel pocketbarrel1 pocketbarrel123 pixelhotel`.split(/\s+/),
);

export type UsernameProblem = 'username_type' | 'username_length' | 'username_chars' | 'username_reserved';
export type PasswordProblem = 'password_type' | 'password_short' | 'password_long' | 'password_common';

/** 3 to 16 characters: letters, digits and underscore, starting with a letter; not a reserved name. Null = fine. */
export function usernameProblem(name: unknown): UsernameProblem | null {
  if (typeof name !== 'string') return 'username_type';
  if (name.length < USERNAME_MIN || name.length > USERNAME_MAX) return 'username_length';
  if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(name)) return 'username_chars';
  if (RESERVED_USERNAMES.includes(name.toLowerCase())) return 'username_reserved';
  return null;
}

/** 8 characters to 72 bytes, not one repeated character, a well-known password or the own username. No other rule: length beats complexity. Null = fine. */
export function passwordProblem(pw: unknown, username?: unknown): PasswordProblem | null {
  if (typeof pw !== 'string') return 'password_type';
  if (pw.length < PASSWORD_MIN) return 'password_short';
  if (utf8Bytes(pw) > PASSWORD_MAX_BYTES) return 'password_long';
  if (/^(.)\1+$/.test(pw) || COMMON_PASSWORDS.has(pw.toLowerCase())) return 'password_common';
  if (typeof username === 'string' && pw.toLowerCase() === username.trim().toLowerCase()) return 'password_common';
  return null;
}

// --- AU-1 / AU-2 (audit 9 Dec): rules for a NEW public name (the name over the head). Names claimed before stay valid. ---
/** Staff words: refused as the whole name or as any word of it (after spacing and digit-for-letter folding). */
const PUBLIC_NAME_STAFF_WORDS: readonly string[] = [
  ...RESERVED_USERNAMES, 'admins', 'moderators', 'mods', 'official', 'gamemaster', 'developer', 'devteam', 'pocket barrel', 'quill',
];
/** Refused anywhere inside the name ("TheAdmin", "Pocket Barrel 2", "Ad min"). */
const PUBLIC_NAME_STAFF_INSIDE: readonly string[] = ['admin', 'moderator', 'pocketbarrel', 'official'];
/** Game characters (stall sellers shared/data/stalls.json, hall figures castle.json, Quill): refused as the WHOLE name only. */
export const PUBLIC_NAME_NPC_NAMES: readonly string[] = [
  'quill', 'wenna', 'odo', 'marthe', 'dunn', 'sela', 'bram', 'pim', 'tilly', 'morwen', 'ned', 'hessa',
  'edda', 'edda quillon', 'pip', 'pip trumbell', 'rolf', 'rolf ashby', 'mae', 'mae holloway',
];
/** A NEW public name uses plain letters A-Z, digits and spaces only (AU-2: no look-alike letters from other scripts). */
export const PUBLIC_NAME_NEW_RE = /^[A-Za-z0-9 ]+$/;

const FOLD: Record<string, string> = { '0': 'o', '1': 'i', l: 'i', '2': 'z', '3': 'e', '4': 'a', '5': 's', '6': 'g', '7': 't', '8': 'b', '9': 'g' };

/**
 * The look-alike key of a name: lower case, spaces gone, digits read as letters, l = i = 1, rn = m, vv = w.
 * Two names with the same skeleton look the same ("Bob" / "B0b", "Bill" / "BiII"); also the key for reserved words.
 */
export function publicNameSkeleton(name: string): string {
  let s = foldLookalikes(name).replace(/[^a-z0-9]/g, '');
  s = [...s].map((c) => FOLD[c] ?? c).join('');
  return s.replace(/rn/g, 'm').replace(/vv/g, 'w');
}

export type NewPublicNameProblem = 'chars' | 'reserved';

/** Extra rules for a NEW public name on top of the server's cleanPublicName (length, chat filter). Null = fine. */
export function newPublicNameProblem(name: string): NewPublicNameProblem | null {
  if (!PUBLIC_NAME_NEW_RE.test(name)) return 'chars';
  const words = name.split(' ').filter((w) => w !== '');
  const forms = (s: string): string[] => [publicNameSkeleton(s), publicNameSkeleton(s.replace(/[0-9]/g, ''))].filter((f) => f !== '');
  const whole = forms(name);
  const perWord = words.flatMap(forms);
  const staff = new Set(PUBLIC_NAME_STAFF_WORDS.map(publicNameSkeleton));
  if ([...whole, ...perWord].some((f) => staff.has(f))) return 'reserved';
  const inside = PUBLIC_NAME_STAFF_INSIDE.map(publicNameSkeleton);
  if (whole.some((f) => inside.some((w) => f.includes(w)))) return 'reserved';
  const npc = new Set(PUBLIC_NAME_NPC_NAMES.map(publicNameSkeleton));
  if (whole.some((f) => npc.has(f))) return 'reserved';
  return null;
}

/** Every error code the server sends in { error }. */
export type ApiErrorCode =
  | 'bad_request' | 'bad_json' | 'too_large' | 'rate_limited' | 'unauthorized' | 'not_found' | 'server_error'
  | 'age_required' | UsernameProblem | PasswordProblem | 'username_taken' | 'bad_login' | 'bad_password' | 'banned'
  | 'no_save' | 'not_a_save' | 'too_new' | 'too_old' | 'invalid' | 'bad_time' | 'bad_state' | 'newer_on_server'
  | 'bad_title' | 'no_room' | 'no_player' | 'not_visitable' | 'bad_public_name' | 'public_name_taken' | 'public_name_set'
  | 'bad_invite' | 'not_tester'
  /** An admin closed this player's rooms for a while: the door cannot be opened now (403). */
  | 'room_locked'
  /** OPEN PUBLIC USE (7 Dec): the account cap is reached (503). */
  | 'server_full'
  /** L20 GIFTS (net/gift.ts). */
  | GiftError
  /** L2e S3 THE BIG CATCH (bigCatch.ts, server/src/bigCatch.ts). */
  | BigCatchError
  | GuestErrorCode;

export interface ApiError {
  error: ApiErrorCode;
  /** rate_limited: ms until it may be tried again (some requests only). */
  waitMs?: number;
}

// --- accounts ---
/** POST register (201) and POST login (200) bodies. `age13` must be true ("I am 13 or older"). */
export interface RegisterRequest {
  username: string;
  password: string;
  age13: true;
  /** The invite word of the online test (server env PB_INVITE); needed only while the server sets one (403 bad_invite). */
  invite?: string;
}
export interface LoginRequest {
  username: string;
  password: string;
}
/** Register and login answer: a random session token (30 days, sliding). */
export interface AuthResponse {
  token: string;
  username: string;
}
export interface HealthResponse {
  ok: true;
  time: number;
  saveVersion: number;
  /** S0: the names of the server flags that are ON (PB_WS, PB_PRESENCE, ...); names only. */
  flags: string[];
  /** S0: true while registering needs the invite word (PB_INVITE set); the register form then shows its field. Never the word itself. */
  invite: boolean;
}
/** GET /api/online/status for a tester. */
export interface OnlineStatusResponse {
  tester: true;
  flags: string[];
  publicName: string | null;
}

// --- cloud save ---
/** PUT save body = the client's save file text { version, savedAt, state } (at most 1 MB). */
export interface CloudSaveMeta {
  /** Opaque save identity including the revision. Absent on the previous server. */
  proof?: string;
  /** On GET /api/save/meta: the account was never signed in anywhere after its registration on this device, so no other device wrote the save. */
  alone?: boolean;
  revision: number;
  version: number;
  savedAt: number;
}
/** GET save answer. */
export interface CloudSaveResponse extends CloudSaveMeta {
  save: { version: number; savedAt: number; state: unknown };
}
/** A stale base or proof gets 409. */
export interface SaveConflictResponse {
  error: 'newer_on_server';
  current?: CloudSaveMeta;
}

// --- visits (read only) ---
/** Door states (O4): closed = nobody can enter; open = anyone with the code or the owner's public name; listed = open and on the Rooms board (board flag). */
export type RoomVisibility = 'closed' | 'open' | 'listed';

/** PUT rooms/share body. `title`: a string sets it, null clears it, absent keeps it. `rotate` gives a new code. */
export interface ShareRequest {
  roomId: number;
  visibility: RoomVisibility;
  title?: string | null;
  rotate?: boolean;
}
/** One own room with its share state (rooms/mine lists them as { rooms }; rooms/share answers one). */
export interface ShareRow {
  roomId: number;
  kind: string;
  visibility: RoomVisibility;
  code: string | null;
  title: string | null;
}
export interface PublicRoom {
  code: string;
  title: string | null;
  owner: string;
  kind: string;
  stars: number;
}
/** GET rooms/public?page=N&sort=new|stars answer (20 per page). */
export interface PublicRoomsPage {
  rooms: PublicRoom[];
  page: number;
  more: boolean;
}
/** POST rooms/block body: the owner keeps an account out of all their rooms (or lets it back in). */
export type BlockRequest =
  /** @deprecated 28 Dec (S8): the server refuses it (400). Still here only because client/src/api/cloudApi.test.ts builds one. */
  | { username: string; blocked: boolean }
  /** SEND OUT (27 Dec): by PUBLIC NAME, the only name a client knows of another player. 404 no_player = nobody has that name. */
  | { publicName: string; blocked: boolean }
  /** Let back in by the list's row, its id and time (works after a name reset too). 404 not_found = the list was old. */
  | { id: number; at: number; blocked: false };
/** GET rooms/blocks row: `name` = the player's public name now, null after a reset. */
export interface SentOutPlayer {
  id: number;
  /** When they were sent out (ms): with the id it names this one row. */
  at: number;
  name: string | null;
}
export type ReportKind = 'room' | 'name' | 'title' | 'other';
/** POST visit/report body (note at most 120 characters). */
export interface ReportRequest {
  code: string;
  kind: ReportKind;
  note?: string;
}

/** Bump when RoomView changes. */
export const ROOM_VIEW_VERSION = 1;

export interface RoomViewItem {
  uid: number;
  typeId: string;
  x: number;
  y: number;
  wallSide?: 'left' | 'right' | 'front';
  z?: number;
  facing: Facing;
  onItemUid: number | null;
  on?: boolean;
  /** SHOWCASES FOR VISITORS (19 Dec, optional: an older server sends none): what a curio shelf / best-catch plaque shows (FurnitureItem.shown ids). */
  shown?: (string | null)[];
  /** The plaque's species record (cm, g): only that one record, nothing else of the host's fish book. */
  rec?: { cm: number; g: number };
  /** 30 Dec (optional: an older server sends none): the fish that swim in this aquarium, their kind and length only. */
  swim?: { id: string; cm: number }[];
}

export interface RoomViewPlant {
  seed: string;
  plantedAt: number;
  readyAt: number;
  with?: string;
}

/** What a visitor gets: only what is needed to DRAW one room. Never a wallet, bag, ledger, tavern state or other rooms. */
export interface RoomView {
  v: number;
  owner: { name: string; look: AvatarLook };
  room: {
    kind: RoomKind;
    level: number;
    shape: string;
    w: number;
    h: number;
    floorStyle: string;
    floorCells: Record<string, string>;
    wallStyle: string;
    /** Block ids per cell, bottom first (key "col,row"). */
    blocks: Record<string, string[]>;
    /** Optional, parallel to blocks. Older views and unturned stacks face north. */
    blockFacings?: Record<string, number[]>;
    plants: Record<string, RoomViewPlant>;
  };
  items: RoomViewItem[];
  /** 1 to 5 (shared roomScore). */
  stars: number;
  /** The savedAt of the host's save this view was built from. */
  savedAt: number;
}

/** GET visit/<code> answer. */
export interface VisitResponse {
  code: string;
  title: string | null;
  view: RoomView;
}

/** A cheap shape check of a visit answer on the client (the server built it; this guards a wrong or old server). */
export function isVisitResponse(v: unknown): v is VisitResponse {
  if (typeof v !== 'object' || v === null) return false;
  const o = v as Record<string, unknown>;
  const view = o.view as Record<string, unknown> | undefined;
  if (typeof o.code !== 'string' || (o.title !== null && typeof o.title !== 'string') || typeof view !== 'object' || view === null) return false;
  const room = view.room as Record<string, unknown> | undefined;
  const owner = view.owner as Record<string, unknown> | undefined;
  return (
    view.v === ROOM_VIEW_VERSION && typeof owner === 'object' && owner !== null && typeof owner.name === 'string' &&
    typeof room === 'object' && room !== null && typeof room.kind === 'string' && Array.isArray(view.items) && typeof view.stars === 'number'
  );
}

/** The visit code in a page URL query (`?visit=K7QX2M`), upper-cased, or null. Same alphabet as the server (no 0 O 1 I L). */
export function visitCodeFromQuery(search: string): string | null {
  const m = /[?&]visit=([^&#]*)/.exec(search);
  if (!m) return null;
  let raw: string;
  try {
    raw = decodeURIComponent(m[1] ?? '');
  } catch {
    return null;
  }
  const s = raw.replace(/[\s-]/g, '').toUpperCase();
  return /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/.test(s) ? s : null;
}
