// Visits, stage A (PLAN-ONLINE P2, sections 3 and 7): every room is PRIVATE until its owner shares it (no row here = private). Sharing gives a
// 6-character visit code; 'public' also lists the room on the Rooms board. A visitor only ever gets the stored ROOM VIEW (roomView.ts), which the
// server builds from the host's accepted save, never from anything a client says about a room. Block and report are stored for later moderation.

import { newPublicNameProblem, publicNameAllowed, publicNameSkeleton, type GameState, type SentOutPlayer } from '@pixel-hotel/shared';
import { randomInt } from 'node:crypto';
import { gunzipSync, gzipSync } from 'node:zlib';
import { isBanned } from './accounts.ts';
import type { Db } from './db.ts';
import type { VisitedRoom } from './recentVisits.ts';
import { buildRoomView, FALLBACK_NAME, VISITABLE_KINDS, type RoomView } from './roomView.ts';
import { getSave, readSaveSafely } from './saves.ts';

/** No 0/O, 1/I/L: 31 characters, 31^6 = about 887 million codes. */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 6;
export const TITLE_MAX = 24;
export const PUBLIC_PAGE_SIZE = 20;
export const PUBLIC_PAGE_MAX = 50;
export const REPORT_NOTE_MAX = 120;
/** Notes of merged reports together (addReport). */
export const REPORT_NOTES_MAX = 300;
export const REPORT_KINDS = ['room', 'name', 'title', 'other'] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];
export type Visibility = 'closed' | 'open' | 'listed';
export const VISIBILITIES: readonly Visibility[] = ['closed', 'open', 'listed'];

const CODE_RE = new RegExp(`^[${CODE_ALPHABET}]{${CODE_LENGTH}}$`);

export function newVisitCode(rand: (max: number) => number = randomInt): string {
  let s = '';
  for (let i = 0; i < CODE_LENGTH; i++) s += CODE_ALPHABET[rand(CODE_ALPHABET.length)];
  return s;
}

/** A typed code in its stored form (upper case, spaces and dashes dropped), or null when it cannot be a code. */
export function normalizeCode(v: unknown): string | null {
  if (typeof v !== 'string' || v.length > 16) return null;
  const s = v.replace(/[\s-]/g, '').toUpperCase();
  return CODE_RE.test(s) ? s : null;
}

/** A room title: letters, digits, spaces and ' - ! . , & only, at most TITLE_MAX, and it must pass the O3 chat filter (no blocked word, link or contact). Null = not allowed. */
export function cleanTitle(v: unknown): string | null {
  if (typeof v !== 'string' || v.length > TITLE_MAX * 4) return null;
  const s = v.trim().replace(/\s+/g, ' ');
  if (s.length === 0 || s.length > TITLE_MAX) return null;
  if (!/^[\p{L}\p{N} '\-!.,&]+$/u.test(s)) return null;
  return publicNameAllowed(s, TITLE_MAX) ? s : null;
}

export interface ShareRow {
  roomId: number;
  kind: string;
  visibility: Visibility;
  code: string | null;
  title: string | null;
}

interface DbShare {
  room_id: number;
  visibility: 'open' | 'listed';
  code: string;
  title: string | null;
}

export function loadState(db: Db, accountId: number): { state: GameState; savedAt: number } | null {
  const s = getSave(db, accountId);
  const r = s ? readSaveSafely(s.text) : null;
  return s && r?.ok && r.state.playerCreated ? { state: r.state, savedAt: s.meta.savedAt } : null;
}

const pack = (view: RoomView): Buffer => gzipSync(Buffer.from(JSON.stringify(view), 'utf8'));

/** The owner's own rooms that can be shared, with their share state. Empty without a save. */
export function listMyRooms(db: Db, accountId: number): ShareRow[] {
  const loaded = loadState(db, accountId);
  if (!loaded) return [];
  const rows = db.prepare('SELECT room_id, visibility, code, title FROM room_shares WHERE account_id = ?').all(accountId) as DbShare[];
  return loaded.state.rooms
    .filter((r) => VISITABLE_KINDS.includes(r.kind))
    .map((r) => {
      const s = rows.find((x) => x.room_id === r.id);
      return { roomId: r.id, kind: r.kind, visibility: s?.visibility ?? 'closed', code: s?.code ?? null, title: s?.title ?? null };
    });
}

export type ShareResult = { ok: true; room: ShareRow } | { ok: false; error: 'bad_request' | 'bad_title' | 'no_save' | 'no_room' | 'not_visitable' | 'room_locked' };

/**
 * Sets one own room's door: 'closed' (row deleted), 'open' (visit code + public name) or 'listed' (open + the Rooms board). `rotate` gives a new code; going
 * from listed back to open also does (the old code was on the board). `title`: a string sets it, null clears it, absent keeps it.
 */
export function setShare(db: Db, accountId: number, input: Record<string, unknown>, now: number, rand?: (max: number) => number): ShareResult {
  const { roomId, visibility, title, rotate } = input;
  if (typeof roomId !== 'number' || !Number.isInteger(roomId) || roomId < 0 || roomId > 1_000_000) return { ok: false, error: 'bad_request' };
  if (typeof visibility !== 'string' || !(VISIBILITIES as readonly string[]).includes(visibility)) return { ok: false, error: 'bad_request' };
  if (rotate !== undefined && typeof rotate !== 'boolean') return { ok: false, error: 'bad_request' };
  let newTitle: string | null | undefined;
  if (title === null) newTitle = null;
  else if (title !== undefined) {
    newTitle = cleanTitle(title);
    if (newTitle === null) return { ok: false, error: 'bad_title' };
  }
  const loaded = loadState(db, accountId);
  if (!loaded) return { ok: false, error: 'no_save' };
  const room = loaded.state.rooms.find((r) => r.id === roomId);
  if (!room) return { ok: false, error: 'no_room' };
  const view = buildRoomView(loaded.state, roomId, loaded.savedAt);
  if (!view) return { ok: false, error: 'not_visitable' };

  if (visibility === 'closed') {
    db.prepare('DELETE FROM room_shares WHERE account_id = ? AND room_id = ?').run(accountId, roomId);
    return { ok: true, room: { roomId, kind: room.kind, visibility: 'closed', code: null, title: null } };
  }
  if (roomsLocked(db, accountId, now)) return { ok: false, error: 'room_locked' };
  const cur = db.prepare('SELECT room_id, visibility, code, title FROM room_shares WHERE account_id = ? AND room_id = ?').get(accountId, roomId) as DbShare | undefined;
  const fresh = !cur || rotate === true || (cur.visibility === 'listed' && visibility === 'open');
  const keptTitle = newTitle === undefined ? (cur?.title ?? null) : newTitle;
  for (let attempt = 0; ; attempt++) {
    const code = cur && !fresh ? cur.code : newVisitCode(rand);
    try {
      db.prepare(
        `INSERT INTO room_shares (account_id, room_id, visibility, code, title, kind, owner_name, stars, view, shared_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(account_id, room_id) DO UPDATE SET visibility = excluded.visibility, code = excluded.code, title = excluded.title,
           kind = excluded.kind, owner_name = excluded.owner_name, stars = excluded.stars, view = excluded.view, updated_at = excluded.updated_at`,
      ).run(accountId, roomId, visibility, code, keptTitle, room.kind, view.owner.name, view.stars, pack(view), now, now);
      return { ok: true, room: { roomId, kind: room.kind, visibility: visibility as Visibility, code, title: keptTitle } };
    } catch (e) {
      // A code collision (UNIQUE): draw again, a few times.
      if (!fresh || attempt >= 5) throw e;
    }
  }
}

/** After an accepted save: rebuild the stored view of every shared room of that account; a room that is gone stops being shared.
 *  A save that cannot be read right now says nothing about the room: the door, code and title stay with the last good view. */
export function refreshShares(db: Db, accountId: number, now: number): void {
  const rows = db.prepare('SELECT room_id FROM room_shares WHERE account_id = ?').all(accountId) as { room_id: number }[];
  if (rows.length === 0) return;
  const loaded = loadState(db, accountId);
  if (!loaded) return;
  for (const r of rows) {
    const view = buildRoomView(loaded.state, r.room_id, loaded.savedAt);
    if (!view && loaded.state.rooms.some((x) => x.id === r.room_id && isVisitableKind(x.kind))) continue; // a shape this build cannot draw
    if (!view) db.prepare('DELETE FROM room_shares WHERE account_id = ? AND room_id = ?').run(accountId, r.room_id);
    else db.prepare('UPDATE room_shares SET kind = ?, owner_name = ?, stars = ?, view = ?, updated_at = ? WHERE account_id = ? AND room_id = ?').run(view.room.kind, view.owner.name, view.stars, pack(view), now, accountId, r.room_id);
  }
}

export interface VisitResult {
  code: string;
  title: string | null;
  view: RoomView;
}

/** An admin closed this player's rooms (admin.ts closeRooms). */
const roomsLocked = (db: Db, accountId: number, now: number): boolean =>
  ((db.prepare('SELECT rooms_closed_until AS u FROM accounts WHERE id = ?').get(accountId) as { u: number | null } | undefined)?.u ?? 0) > now;

/** SAFETY (28 Dec): may this host have visitors now? A ban ends the sessions but keeps the share row, so every way in asks this (the door is as it was when the ban ends). */
export function hostOpen(db: Db, hostId: number, now: number): boolean {
  const row = db.prepare('SELECT banned_until AS b FROM accounts WHERE id = ?').get(hostId) as { b: number | null } | undefined;
  return row !== undefined && !isBanned(row.b, now) && !roomsLocked(db, hostId, now);
}

/** S14: the host's name for others: the PUBLIC name (the one in the save follows no staff-name rule: "Admin"); without one the save's name when it passes that rule. */
const hostName = (db: Db, hostId: number, saveName: string): string =>
  getPublicName(db, hostId) ?? (newPublicNameProblem(saveName) === 'reserved' ? FALLBACK_NAME : saveName);

/** The view as a visitor gets it. savedAt is 0: it told every visitor when the host last played. */
function servedView(db: Db, hostId: number, view: RoomView): RoomView {
  return { ...view, owner: { ...view.owner, name: hostName(db, hostId, view.owner.name) }, savedAt: 0 };
}

/** The room behind a code for this visitor, or null: unknown code, a room made private, a deleted or banned host, or a visitor the host blocked (all look the same). */
export function visitByCode(db: Db, visitorId: number, code: string, now: number): VisitResult | null {
  const row = db.prepare('SELECT account_id, code, title, kind, view FROM room_shares WHERE code = ?').get(code) as { account_id: number; code: string; title: string | null; kind: string; view: Buffer } | undefined;
  // Owner 19 Nov scope: a stored share of a kind that is not visitable (an old row, a tavern, kitchen, cellar, farm...) is never served.
  if (!row || !isVisitableKind(row.kind) || !hostOpen(db, row.account_id, now)) return null;
  if (row.account_id !== visitorId && isBlocked(db, row.account_id, visitorId)) return null;
  const view = JSON.parse(gunzipSync(row.view).toString('utf8')) as RoomView;
  if (!isVisitableKind(view.room?.kind)) return null;
  return { code: row.code, title: row.title, view: servedView(db, row.account_id, view) };
}

/** True for the room kinds a visitor may see (VISITABLE_KINDS; owner 19 Nov: hotel room only until the garden and public spaces are decided). */
export function isVisitableKind(kind: unknown): boolean {
  return typeof kind === 'string' && (VISITABLE_KINDS as readonly string[]).includes(kind);
}

const KIND_SQL = `kind IN (${VISITABLE_KINDS.map(() => '?').join(', ')})`;

export interface PublicRoom {
  code: string;
  title: string | null;
  owner: string;
  kind: string;
  stars: number;
}

/** One page of the Rooms board (public rooms only; rooms of hosts who blocked the viewer are left out). */
export function listPublic(db: Db, viewerId: number, page: number, sort: 'new' | 'stars', now: number): { rooms: PublicRoom[]; page: number; more: boolean } {
  // By when the door was first opened, not by updated_at: that is the host's last save, so the order would tell who played last.
  const order = sort === 'stars' ? 'stars DESC, shared_at DESC' : 'shared_at DESC';
  const rows = db.prepare(
    `SELECT account_id AS host, code, title, owner_name AS owner, kind, stars FROM room_shares s
     WHERE visibility = 'listed' AND ${KIND_SQL} AND NOT EXISTS (SELECT 1 FROM visit_blocks b WHERE b.owner_id = s.account_id AND b.blocked_id = ?)
       AND NOT EXISTS (SELECT 1 FROM accounts a WHERE a.id = s.account_id AND a.banned_until > ?)
     ORDER BY ${order}, code LIMIT ? OFFSET ?`,
  ).all(...VISITABLE_KINDS, viewerId, now, PUBLIC_PAGE_SIZE + 1, page * PUBLIC_PAGE_SIZE) as (PublicRoom & { host: number })[];
  return { rooms: rows.slice(0, PUBLIC_PAGE_SIZE).map(({ host, ...r }) => ({ ...r, owner: hostName(db, host, r.owner) })), page, more: rows.length > PUBLIC_PAGE_SIZE };
}

/** SEND OUT (27 Dec): the owner blocks (or unblocks) a player from all their rooms, by PUBLIC NAME only (S8: a login name would show, in listBlocks, whose it is). An unknown name says so: the host must not think somebody is out who is not. */
export function setBlockByPublicName(db: Db, ownerId: number, rawName: unknown, blocked: unknown, now: number): 'ok' | 'bad_request' | 'no_player' {
  if (typeof rawName !== 'string' || rawName.length > PUBLIC_NAME_MAX || typeof blocked !== 'boolean') return 'bad_request';
  // Straight on the stored key, not through cleanPublicName: a name claimed under older rules must still be sendable out.
  const target = db.prepare('SELECT id FROM accounts WHERE public_name_key = ?').get(publicNameKey(rawName.trim())) as { id: number } | undefined;
  if (!target) return 'no_player';
  if (target.id === ownerId) return 'bad_request';
  if (blocked) db.prepare('INSERT OR IGNORE INTO visit_blocks (owner_id, blocked_id, created_at) VALUES (?, ?, ?)').run(ownerId, target.id, now);
  else db.prepare('DELETE FROM visit_blocks WHERE owner_id = ? AND blocked_id = ?').run(ownerId, target.id);
  return 'ok';
}

/** Lets a player back in by the row of listBlocks; only ever the owner's own row. SQLite uses a row id again, so the time it was made must match too:
 *  a list from before never lets somebody else in ('not_found'). */
export function unblockById(db: Db, ownerId: number, id: unknown, at: unknown): 'ok' | 'bad_request' | 'not_found' {
  if (!Number.isSafeInteger(id) || !Number.isSafeInteger(at)) return 'bad_request';
  return db.prepare('DELETE FROM visit_blocks WHERE rowid = ? AND owner_id = ? AND created_at = ?').run(id, ownerId, at).changes > 0 ? 'ok' : 'not_found';
}

/** The players this owner sent out, newest first: the row id, when, and the public name now (null after a reset). Never a login name or account id. */
export function listBlocks(db: Db, ownerId: number): SentOutPlayer[] {
  return db.prepare('SELECT b.rowid AS id, b.created_at AS at, a.public_name AS name FROM visit_blocks b JOIN accounts a ON a.id = b.blocked_id WHERE b.owner_id = ? ORDER BY b.created_at DESC, b.rowid DESC').all(ownerId) as SentOutPlayer[];
}

export function isBlocked(db: Db, ownerId: number, visitorId: number): boolean {
  return db.prepare('SELECT 1 FROM visit_blocks WHERE owner_id = ? AND blocked_id = ?').get(ownerId, visitorId) !== undefined;
}

export type ReportResult = { ok: true } | { ok: false; error: 'bad_request' | 'no_room' };

/** Whose room a visit code opens now (server only: never sent to a client). */
export function roomOfCode(db: Db, code: string): VisitedRoom | null {
  const row = db.prepare('SELECT account_id, room_id, kind FROM room_shares WHERE code = ?').get(code) as { account_id: number; room_id: number; kind: string } | undefined;
  return row && isVisitableKind(row.kind) ? { code, targetId: row.account_id, roomId: row.room_id } : null;
}

/**
 * Stores a report about a shared room (read later by an admin tool). The note is trimmed and stripped of control characters.
 * SAFETY (28 Dec): `visited` finds a room this reporter was in (recentVisits.ts), so an owner cannot dodge a report by closing the door,
 * changing the code or sending the visitor out. A code the reporter never opened still says no_room then.
 * D8: a second report of the same room and kind within a day is added to the open one (while the notes fit), not a new line for the admin.
 */
export function addReport(db: Db, reporterId: number, input: Record<string, unknown>, now: number, visited: (code: string) => VisitedRoom | null = () => null): ReportResult {
  const code = normalizeCode(input.code);
  const kind = input.kind;
  if (!code || typeof kind !== 'string' || !(REPORT_KINDS as readonly string[]).includes(kind)) return { ok: false, error: 'bad_request' };
  if (input.note !== undefined && (typeof input.note !== 'string' || input.note.length > REPORT_NOTE_MAX)) return { ok: false, error: 'bad_request' };
  const note = typeof input.note === 'string' ? [...input.note].map((c) => (c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127 ? ' ' : c)).join('').trim() : '';
  const been = visited(code);
  const room = been ?? roomOfCode(db, code);
  if (!room || room.targetId === reporterId || (!been && isBlocked(db, room.targetId, reporterId))) return { ok: false, error: 'no_room' };
  if (!db.prepare('SELECT 1 FROM accounts WHERE id = ?').get(room.targetId)) return { ok: false, error: 'no_room' }; // the owner's account is gone
  const open = db
    .prepare("SELECT id, note FROM reports WHERE reporter_id = ? AND target_id = ? AND room_id = ? AND kind = ? AND status = 'open' AND created_at > ? ORDER BY id DESC LIMIT 1")
    .get(reporterId, room.targetId, room.roomId, kind, now - 86_400_000) as { id: number; note: string } | undefined;
  if (open) {
    const notes = open.note === '' ? [] : open.note.split(' | ');
    if (note === '' || notes.includes(note)) return { ok: true };
    const joined = [...notes, note].join(' | ');
    if (joined.length <= REPORT_NOTES_MAX) {
      db.prepare('UPDATE reports SET note = ? WHERE id = ?').run(joined, open.id);
      return { ok: true };
    }
  }
  db.prepare("INSERT INTO reports (reporter_id, target_id, room_id, kind, note, created_at, status) VALUES (?, ?, ?, ?, ?, ?, 'open')").run(reporterId, room.targetId, room.roomId, kind, note, now);
  return { ok: true };
}

// --- O4: the PUBLIC NAME (claimed once per account) and visiting by name ---
export const PUBLIC_NAME_MIN = 3;
export const PUBLIC_NAME_MAX = 16;

/** A typed public name in its stored form (trimmed, spaces collapsed): 3-16 letters, digits and spaces that pass the chat filter. Null = not allowed. */
export function cleanPublicName(v: unknown): string | null {
  if (typeof v !== 'string' || v.length > PUBLIC_NAME_MAX * 4) return null;
  const s = v.trim().replace(/\s+/g, ' ');
  if (s.length < PUBLIC_NAME_MIN || s.length > PUBLIC_NAME_MAX) return null;
  if (!/^[\p{L}\p{N} ]+$/u.test(s)) return null;
  return publicNameAllowed(s, PUBLIC_NAME_MAX) ? s : null;
}

/** Case-insensitive key of a public name (unique in the DB). */
export const publicNameKey = (name: string): string => name.toLowerCase();

export function getPublicName(db: Db, accountId: number): string | null {
  const row = db.prepare('SELECT public_name AS n FROM accounts WHERE id = ?').get(accountId) as { n: string | null } | undefined;
  return row?.n ?? null;
}

export type ClaimResult = { ok: true; name: string } | { ok: false; error: 'bad_public_name' | 'public_name_taken' | 'public_name_set' };

/**
 * Claims the account's public name. Once only (a second claim is refused, also with the same name). Unique ignoring case; it may equal the
 * account's OWN login name, never another account's (that would be an impersonation).
 */
export function claimPublicName(db: Db, accountId: number, v: unknown): ClaimResult {
  const name = cleanPublicName(v);
  // AU-1 / AU-2: a NEW name is plain A-Z / digits / spaces and never a staff or game-character name (names claimed before stay).
  if (!name || newPublicNameProblem(name) !== null) return { ok: false, error: 'bad_public_name' };
  const key = publicNameKey(name);
  const skel = publicNameSkeleton(name);
  return db.transaction((): ClaimResult => {
    if (getPublicName(db, accountId) !== null) return { ok: false, error: 'public_name_set' };
    const clash = db.prepare('SELECT 1 FROM accounts WHERE id != ? AND (public_name_key = ? OR lower(username) = ?)').get(accountId, key, key);
    if (clash) return { ok: false, error: 'public_name_taken' };
    // AU-2 look-alikes ("B0b" next to "Bob"): compare skeletons. A scan, not an index: claims are rare (once per account, rate limited).
    const others = db.prepare('SELECT public_name AS n FROM accounts WHERE id != ? AND public_name IS NOT NULL').all(accountId) as { n: string }[];
    if (others.some((o) => publicNameSkeleton(o.n) === skel)) return { ok: false, error: 'public_name_taken' };
    try {
      db.prepare('UPDATE accounts SET public_name = ?, public_name_key = ? WHERE id = ?').run(name, key, accountId);
    } catch {
      return { ok: false, error: 'public_name_taken' }; // lost a race on the UNIQUE index
    }
    return { ok: true, name };
  })();
}

/** The hotel room of the player with this public name, if its door is open or listed and the visitor is not blocked. All other cases look the same (null). */
export function visitByName(db: Db, visitorId: number, rawName: unknown, now: number): VisitResult | null {
  // Straight on the stored key: a name claimed before a stricter filter must stay visitable.
  if (typeof rawName !== 'string' || rawName.length > PUBLIC_NAME_MAX * 4) return null;
  const acc = db.prepare('SELECT id FROM accounts WHERE public_name_key = ?').get(publicNameKey(rawName.trim().replace(/\s+/g, ' '))) as { id: number } | undefined;
  if (!acc) return null;
  const row = db.prepare("SELECT code FROM room_shares WHERE account_id = ? AND kind = 'hotel' AND visibility IN ('open', 'listed') ORDER BY room_id LIMIT 1").get(acc.id) as { code: string } | undefined;
  return row ? visitByCode(db, visitorId, row.code, now) : null;
}
