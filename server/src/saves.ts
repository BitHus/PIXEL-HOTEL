// Cloud save store (stage A): the whole GameState as the client's save file { version, savedAt, state }. The newest savedAt wins; the
// server keeps the last backups and a spread over the past weeks (backupsToDrop). It validates the file with the same shared reader (migrations, shape) and a few cheap invariants; it never replays the game.

import { readSave, ROOM_SIDE_MAX } from '@pixel-hotel/shared';
import { gunzipSync, gzipSync } from 'node:zlib';
import type { Db } from './db.ts';

/** A savedAt more than this far ahead of the server clock is a wrong device clock or a trick: refused. */
export const SAVE_FUTURE_SLACK_MS = 5 * 60_000;

export interface SaveMeta {
  revision: number;
  version: number;
  savedAt: number;
}

export type PutResult =
  | { ok: true; meta: SaveMeta }
  | { ok: false; error: 'bad_json' | 'not_a_save' | 'too_new' | 'too_old' | 'invalid' | 'bad_time' | 'bad_state' | 'newer_on_server'; current?: SaveMeta };

/** Cheap invariants of a readable state: no negative wallet, unique furniture uids. */
function stateProblem(state: { player: { wallet: { gold: number; gems: number } }; items: { uid: number }[] }): boolean {
  if (state.player.wallet.gold < 0 || state.player.wallet.gems < 0) return true;
  return new Set(state.items.map((i) => i.uid)).size !== state.items.length;
}

/**
 * S2 (audit 27 Dec): a room of an impossible size (a made-up save). Checked on the RAW file, before readSave: its migrations walk the rooms
 * cell by cell, and one such save would block the server for everyone. A missing size is fine (it loops over nothing).
 */
export function hugeRoom(file: unknown): boolean {
  const rooms = (file as { state?: { rooms?: unknown } | null } | null)?.state?.rooms;
  const bad = (v: unknown): boolean => v !== undefined && v !== null && !(typeof v === 'number' && v <= ROOM_SIDE_MAX);
  return Array.isArray(rooms) && rooms.some((r: { w?: unknown; h?: unknown } | null) => bad(r?.w) || bad(r?.h));
}

/** JSON.parse, or null (readSave gives the exact problem). */
export function parseFile(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export function getSaveMeta(db: Db, accountId: number): SaveMeta | null {
  const r = db.prepare('SELECT revision, version, saved_at AS savedAt FROM saves WHERE account_id = ?').get(accountId) as SaveMeta | undefined;
  return r ?? null;
}

/** The stored save file text and its meta. */
export function getSave(db: Db, accountId: number): { meta: SaveMeta; text: string } | null {
  const r = db.prepare('SELECT revision, version, saved_at AS savedAt, blob FROM saves WHERE account_id = ?').get(accountId) as (SaveMeta & { blob: Buffer }) | undefined;
  if (!r) return null;
  return { meta: { revision: r.revision, version: r.version, savedAt: r.savedAt }, text: gunzipSync(r.blob).toString('utf8') };
}

const HOUR_MS = 3_600_000;
/** Besides the newest ones: the last save of each of the newest 24 hours, 14 days and 8 weeks that HAVE a save (counted, so a long pause drops nothing). */
const BACKUP_SPREAD: readonly (readonly [ms: number, keep: number])[] = [[HOUR_MS, 24], [24 * HOUR_MS, 14], [7 * 24 * HOUR_MS, 8]];

/**
 * 27 DEC: which backups may go. A playing client uploads every few seconds, so 'the last 10' covered only minutes: a mistake found the next
 * day could not be put right. `rows` newest first; the newest `recent` stay, plus the spread (at most recent + 46 rows). Pure.
 */
export function backupsToDrop(rows: readonly { revision: number; savedAt: number }[], recent: number, spread = true): number[] {
  const keep = new Set(rows.slice(0, recent).map((r) => r.revision));
  for (const [ms, n] of spread ? BACKUP_SPREAD : []) {
    const seen = new Set<number>();
    for (const r of rows) {
      const slot = Math.floor(r.savedAt / ms);
      if (seen.has(slot)) continue;
      if (seen.size >= n) break;
      seen.add(slot);
      keep.add(r.revision);
    }
  }
  return rows.filter((r) => !keep.has(r.revision)).map((r) => r.revision);
}

/** `backupsKept` = the newest replaced saves that always stay; `spread` also keeps older ones over time (off for guests). */
export function putSave(db: Db, accountId: number, text: string, now: number, backupsKept: number, spread = true): PutResult {
  if (hugeRoom(parseFile(text))) return { ok: false, error: 'bad_state' };
  const read = readSave(text);
  if (!read.ok) return { ok: false, error: read.problem };
  const file = JSON.parse(text) as { version: number; savedAt: unknown };
  const savedAt = file.savedAt;
  if (typeof savedAt !== 'number' || !Number.isInteger(savedAt) || savedAt < 0 || savedAt > now + SAVE_FUTURE_SLACK_MS) return { ok: false, error: 'bad_time' };
  if (stateProblem(read.state)) return { ok: false, error: 'bad_state' };
  const blob = gzipSync(Buffer.from(text, 'utf8'));
  return db.transaction((): PutResult => {
    const cur = db.prepare('SELECT revision, version, saved_at AS savedAt, blob FROM saves WHERE account_id = ?').get(accountId) as (SaveMeta & { blob: Buffer }) | undefined;
    // OLD CLIENT GUARD (17 Dec): a save of a LOWER version never replaces a newer-version one, whatever its time: an older build cannot
    // read the newer save, so what it sends was made without it (and its repair may have dropped ids it does not know). Old builds
    // already know this answer ('behind': local progress stays on the device until it updates).
    if (cur && (cur.savedAt > savedAt || cur.version > file.version)) return { ok: false, error: 'newer_on_server', current: { revision: cur.revision, version: cur.version, savedAt: cur.savedAt } };
    const revision = (cur?.revision ?? 0) + 1;
    if (cur) {
      db.prepare('INSERT OR REPLACE INTO save_backups (account_id, revision, version, saved_at, blob) VALUES (?, ?, ?, ?, ?)').run(accountId, cur.revision, cur.version, cur.savedAt, cur.blob);
      const drop = db.prepare('DELETE FROM save_backups WHERE account_id = ? AND revision = ?');
      for (const revision of backupsToDrop(listBackups(db, accountId), backupsKept, spread)) drop.run(accountId, revision);
    }
    db.prepare('INSERT INTO saves (account_id, revision, version, saved_at, blob) VALUES (?, ?, ?, ?, ?) ON CONFLICT(account_id) DO UPDATE SET revision = excluded.revision, version = excluded.version, saved_at = excluded.saved_at, blob = excluded.blob').run(accountId, revision, file.version, savedAt, blob);
    return { ok: true, meta: { revision, version: file.version, savedAt } };
  })();
}

export function listBackups(db: Db, accountId: number): SaveMeta[] {
  return db.prepare('SELECT revision, version, saved_at AS savedAt FROM save_backups WHERE account_id = ? ORDER BY revision DESC').all(accountId) as SaveMeta[];
}
