// Cloud save store (stage A): the whole GameState as the client's save file { version, savedAt, state }. On replacement the
// server keeps the last backups and a spread over the past weeks (backupsToDrop). It validates the file with the same shared reader (migrations, shape) and a few cheap invariants; it never replays the game.

import { readSave, ROOM_SIDE_MAX, type LoadResult } from '@pixel-hotel/shared';
import { Script } from 'node:vm';
import { gunzipSync, gzipSync } from 'node:zlib';
import type { Db } from './db.ts';

/** A savedAt more than this far ahead of the server clock is a wrong device clock or a trick: refused. */
export const SAVE_FUTURE_SLACK_MS = 5 * 60_000;

export interface SaveMeta {
  revision: number;
  version: number;
  savedAt: number;
}

type CurrentSave = SaveMeta & { proof: string };

export type PutResult =
  | { ok: true; meta: CurrentSave; retry?: true; /** D1: reading it took longer than SAVE_READ_HEAVY_MS. */ heavy?: true }
  | { ok: false; error: 'bad_json' | 'not_a_save' | 'too_new' | 'too_old' | 'invalid' | 'bad_time' | 'bad_state' | 'newer_on_server'; current?: SaveMeta; /** D1: reading it was stopped at SAVE_READ_MAX_MS. */ slow?: true };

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

/**
 * D1 (audit 27 Dec, second round): how much one save may hold. Far above any real save (the upload limit of 1 MB is reached first in play);
 * they only stop a made-up file whose thousands of tiny entries each cost a whole land or a search over the floor.
 */
export const SAVE_LIMITS = {
  rooms: 50,
  /** Furniture pieces, the bag included. */
  items: 10_000,
  /** The same for an upload older than SAVE_PLACED_VERSION: those migrations look for a free spot per piece. */
  itemsOld: 3_000,
  /** Locked worlds (the game keeps at most 3). */
  worlds: 5,
  /** Guests, casks, brews and every other list of the tavern; things on the floor of one room. */
  list: 5_000,
} as const;
/** The first version an upload may have: cloud saves began with it (17 Nov), so no client ever sent an older one. */
export const SAVE_VERSION_MIN = 32;
/** From this version on no migration puts furniture somewhere else (76 -> 77, the big cellar, was the last), but for 92 -> 93: at most the pieces of one
 *  cellar of 192 cells (vaultCellar.ts; oldCellarLoad.test.ts holds its time), and SAVE_READ_MAX_MS holds for all. */
const SAVE_PLACED_VERSION = 77;

/** D1: too much of something for an honest save. On the RAW file, before readSave. */
export function saveTooBig(file: unknown, items: number = SAVE_LIMITS.items): boolean {
  if (hugeRoom(file)) return true;
  const state = (file as { state?: { rooms?: unknown; items?: unknown; tavern?: unknown; worlds?: { kept?: unknown } | null } | null } | null)?.state;
  const over = (v: unknown, max: number): boolean => Array.isArray(v) && v.length > max;
  if (over(state?.rooms, SAVE_LIMITS.rooms) || over(state?.items, items) || over(state?.worlds?.kept, SAVE_LIMITS.worlds)) return true;
  if (Object.values((state?.tavern ?? {}) as object).some((v) => over(v, SAVE_LIMITS.list))) return true;
  return Array.isArray(state?.rooms) && state.rooms.some((r: { drops?: unknown } | null) => over(r?.drops, SAVE_LIMITS.list));
}

function uploadTooBig(file: { version?: unknown } | null): boolean {
  const old = typeof file?.version === 'number' && file.version < SAVE_PLACED_VERSION;
  return saveTooBig(file, old ? SAVE_LIMITS.itemsOld : SAVE_LIMITS.items);
}

/** Only recheck refused uploads. Impossible room dimensions still mean damage. */
export function saveStateError(text: string): 'too_large' | 'bad_state' {
  const file = parseFile(text) as { version?: unknown } | null;
  return !hugeRoom(file) && uploadTooBig(file) ? 'too_large' : 'bad_state';
}

/** D1: reading one save may take this long (a real one takes some tens of ms); then it is stopped, so no save can hold the only thread. */
export const SAVE_READ_MAX_MS = 1000;
/** Slower than this is counted: an account that keeps sending such saves has to wait (http.ts heavySavePerAccount). Measured: 10,000 pieces take 9 ms on the PC. */
export const SAVE_READ_HEAVY_MS = 250;

const JOB = Symbol.for('pb.timeLimited');
const runJob = new Script("globalThis[Symbol.for('pb.timeLimited')]()");
/** Runs plain synchronous work and stops it after `ms` (node:vm can end a running loop; a try / catch inside cannot hold it). Null = stopped. */
export function timeLimited<T>(fn: () => T, ms: number): { value: T } | null {
  const g = globalThis as unknown as Record<symbol, unknown>;
  g[JOB] = fn;
  try {
    return { value: runJob.runInThisContext({ timeout: ms }) as T };
  } catch (e) {
    if ((e as { code?: unknown } | null)?.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT') return null;
    throw e;
  } finally {
    delete g[JOB];
  }
}

/** The ONE way the server reads a save text (D1 + D7): too big or too slow = null. */
export function readSaveSafely(text: string): LoadResult | null {
  if (saveTooBig(parseFile(text))) return null;
  return timeLimited(() => readSave(text), SAVE_READ_MAX_MS)?.value ?? null;
}

/** JSON.parse, or null (readSave gives the exact problem). */
export function parseFile(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

// The first random ID stays with this save across writes. The second changes even
// if restoring a snapshot repeats a revision. The counter also catches rollback writes.
const META = "revision, version, saved_at AS savedAt, save_id || '.' || revision AS proof";
const SOURCE = 'FROM saves WHERE account_id = ?';

function readRow(db: Db, accountId: number, withBlob: true): (CurrentSave & { blob: Buffer }) | undefined;
function readRow(db: Db, accountId: number, withBlob: false): CurrentSave | undefined;
function readRow(db: Db, accountId: number, withBlob: boolean) {
  const columns = withBlob ? META + ', blob' : META;
  const query = db.prepare(`SELECT ${columns} ${SOURCE}`);
  const row = query.get(accountId) as CurrentSave | undefined;
  if (!row || row.proof !== null) return row;
  // A pre-migration save or one created during rollback. Two readers may race.
  db.prepare("UPDATE saves SET save_id = lower(hex(randomblob(16)) || '.' || hex(randomblob(16))) WHERE account_id = ? AND save_id IS NULL").run(accountId);
  return query.get(accountId) as CurrentSave | undefined;
}

export function getSaveMeta(db: Db, accountId: number): CurrentSave | null {
  return readRow(db, accountId, false) ?? null;
}

/** The stored save file text and its meta. */
export function getSave(db: Db, accountId: number): { meta: CurrentSave; text: string } | null {
  const row = readRow(db, accountId, true);
  if (!row) return null;
  const { blob, ...meta } = row;
  return { meta, text: gunzipSync(blob).toString('utf8') };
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

/** D4: the backups of one account together (56 of them, but each may be as big as an upload). A full save is some 10 kB here, so play never gets near. */
export const BACKUP_BYTES_MAX = 10_000_000;
/** The newest backups that stay whatever they weigh. */
const BACKUPS_ALWAYS = 3;

/** D4: which backups go when all of them weigh too much. `rows` newest first; the newest 3 stay, then the older spread, then the other `recent` ones (minutes apart). Pure. */
export function backupsOverWeight(rows: readonly { revision: number; bytes: number }[], recent: number, maxBytes = BACKUP_BYTES_MAX): number[] {
  const cut = Math.max(BACKUPS_ALWAYS, recent);
  let left = maxBytes;
  const drop: number[] = [];
  [...rows.slice(0, BACKUPS_ALWAYS), ...rows.slice(cut), ...rows.slice(BACKUPS_ALWAYS, cut)].forEach((r, i) => {
    if (i < BACKUPS_ALWAYS || r.bytes <= left) left -= r.bytes;
    else drop.push(r.revision);
  });
  return drop;
}

/** `backupsKept` = the newest replaced saves that always stay; `spread` also keeps older ones over time (off for guests). */
export function putSave(db: Db, accountId: number, text: string, now: number, backupsKept: number, spread = true,
  proof: string | null = null): PutResult {
  const file = parseFile(text) as { version: number; savedAt: unknown } | null;
  if (uploadTooBig(file)) return { ok: false, error: 'bad_state' };
  if (typeof file?.version === 'number' && Number.isInteger(file.version) && file.version < SAVE_VERSION_MIN) return { ok: false, error: 'too_old' };
  // The VM still enforces a wall deadline. Host scheduling delays cost no CPU quota.
  const began = process.cpuUsage();
  const read = readSaveSafely(text);
  const { user, system } = process.cpuUsage(began);
  const heavy = user + system > SAVE_READ_HEAVY_MS * 1000;
  if (!read) return { ok: false, error: 'bad_state', slow: true };
  if (!read.ok) return { ok: false, error: read.problem };
  if (!file) return { ok: false, error: 'not_a_save' };
  const savedAt = file.savedAt;
  if (typeof savedAt !== 'number' || !Number.isInteger(savedAt) || savedAt < 0 || savedAt > now + SAVE_FUTURE_SLACK_MS) return { ok: false, error: 'bad_time' };
  if (stateProblem(read.state)) return { ok: false, error: 'bad_state' };
  const blob = gzipSync(Buffer.from(text, 'utf8'));
  return db.transaction((): PutResult => {
    const cur = readRow(db, accountId, true);
    if (cur) {
      const { blob: previous, ...current } = cur;
      // Only opt-in retries are idempotent. Live clients also back up equal timestamps.
      if (proof !== null && current.savedAt === savedAt && gunzipSync(previous).toString('utf8') === text) {
        return { ok: true, meta: current, retry: true, ...(heavy ? { heavy } : {}) };
      }
      const conflict = { ok: false, error: 'newer_on_server', current } as const;
      if (current.savedAt > savedAt || current.version > file.version ||
          (proof !== null && (current.proof !== proof || current.savedAt === savedAt))) return conflict;
    } else if (proof !== null && proof !== 'empty') {
      return { ok: false, error: 'newer_on_server' };
    }
    const revision = (cur?.revision ?? 0) + 1;
    if (cur) {
      db.prepare('INSERT OR REPLACE INTO save_backups (account_id, revision, version, saved_at, blob) VALUES (?, ?, ?, ?, ?)').run(accountId, cur.revision, cur.version, cur.savedAt, cur.blob);
      const drop = db.prepare('DELETE FROM save_backups WHERE account_id = ? AND revision = ?');
      for (const revision of backupsToDrop(listBackups(db, accountId), backupsKept, spread)) drop.run(accountId, revision);
      const sizes = db.prepare('SELECT revision, LENGTH(blob) AS bytes FROM save_backups WHERE account_id = ? ORDER BY revision DESC').all(accountId) as { revision: number; bytes: number }[];
      for (const revision of backupsOverWeight(sizes, backupsKept)) drop.run(accountId, revision);
    }
    db.prepare(`INSERT INTO saves (account_id, revision, version, saved_at, blob, save_id)
      VALUES (?, ?, ?, ?, ?, lower(hex(randomblob(16)) || '.' || hex(randomblob(16))))
      ON CONFLICT(account_id) DO UPDATE SET revision = excluded.revision, version = excluded.version,
        saved_at = excluded.saved_at, blob = excluded.blob, save_id = substr(saves.save_id, 1, 33) || substr(excluded.save_id, 34)`)
      .run(accountId, revision, file.version, savedAt, blob);
    return { ok: true, meta: getSaveMeta(db, accountId)!, ...(heavy ? { heavy } : {}) };
  }).immediate();
}

export function listBackups(db: Db, accountId: number): SaveMeta[] {
  return db.prepare('SELECT revision, version, saved_at AS savedAt FROM save_backups WHERE account_id = ? ORDER BY revision DESC').all(accountId) as SaveMeta[];
}
