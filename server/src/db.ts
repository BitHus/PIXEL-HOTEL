// SQLite (better-sqlite3, synchronous). Numbered migrations run in order; schema_version remembers where we are.

import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export type Db = Database.Database;

const MIGRATIONS: readonly string[] = [
  // 1: accounts, sessions, saves, save backups (PLAN-ONLINE section 2, stage A)
  `CREATE TABLE accounts (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     username TEXT NOT NULL UNIQUE COLLATE NOCASE,
     pw_hash TEXT NOT NULL,
     created_at INTEGER NOT NULL,
     age_ok INTEGER NOT NULL,
     age_ok_at INTEGER NOT NULL,
     last_login INTEGER
   );
   CREATE TABLE sessions (
     token_hash TEXT PRIMARY KEY,
     account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
     created_at INTEGER NOT NULL,
     expires_at INTEGER NOT NULL,
     ip_hash TEXT NOT NULL
   );
   CREATE INDEX sessions_account ON sessions(account_id);
   CREATE TABLE saves (
     account_id INTEGER PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
     revision INTEGER NOT NULL,
     version INTEGER NOT NULL,
     saved_at INTEGER NOT NULL,
     blob BLOB NOT NULL
   );
   CREATE TABLE save_backups (
     account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
     revision INTEGER NOT NULL,
     version INTEGER NOT NULL,
     saved_at INTEGER NOT NULL,
     blob BLOB NOT NULL,
     PRIMARY KEY (account_id, revision)
   );`,
  // 2: visits (PLAN-ONLINE P2). A room without a row in room_shares is PRIVATE. view = the gzip JSON room view built from the owner's save.
  `CREATE TABLE room_shares (
     account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
     room_id INTEGER NOT NULL,
     visibility TEXT NOT NULL CHECK (visibility IN ('code', 'public')),
     code TEXT NOT NULL UNIQUE,
     title TEXT,
     kind TEXT NOT NULL,
     owner_name TEXT NOT NULL,
     stars INTEGER NOT NULL,
     view BLOB NOT NULL,
     shared_at INTEGER NOT NULL,
     updated_at INTEGER NOT NULL,
     PRIMARY KEY (account_id, room_id)
   );
   CREATE INDEX room_shares_public ON room_shares(visibility, updated_at);
   CREATE TABLE visit_blocks (
     owner_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
     blocked_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
     created_at INTEGER NOT NULL,
     PRIMARY KEY (owner_id, blocked_id)
   );
   CREATE TABLE reports (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     reporter_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
     target_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
     room_id INTEGER NOT NULL,
     kind TEXT NOT NULL,
     note TEXT NOT NULL,
     created_at INTEGER NOT NULL,
     status TEXT NOT NULL
   );`,
  // 3: bans (PLAN-ONLINE section 4, set by the admin CLI). banned_until in ms; NULL = not banned. A banned account cannot log in and its sessions stop.
  `ALTER TABLE accounts ADD COLUMN banned_until INTEGER;
   ALTER TABLE accounts ADD COLUMN ban_reason TEXT;`,
  // 4: O4 visit by name + door states. accounts.public_name = the unique PUBLIC NAME, claimed once (public_name_key = its lower case, UNIQUE).
  // room_shares.visibility becomes the door state: open (was code) or listed (was public); closed = no row (was private = no row).
  `ALTER TABLE accounts ADD COLUMN public_name TEXT;
   ALTER TABLE accounts ADD COLUMN public_name_key TEXT;
   CREATE UNIQUE INDEX accounts_public_name_key ON accounts(public_name_key) WHERE public_name_key IS NOT NULL;
   CREATE TABLE room_shares_new (
     account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
     room_id INTEGER NOT NULL,
     visibility TEXT NOT NULL CHECK (visibility IN ('open', 'listed')),
     code TEXT NOT NULL UNIQUE,
     title TEXT,
     kind TEXT NOT NULL,
     owner_name TEXT NOT NULL,
     stars INTEGER NOT NULL,
     view BLOB NOT NULL,
     shared_at INTEGER NOT NULL,
     updated_at INTEGER NOT NULL,
     PRIMARY KEY (account_id, room_id)
   );
   INSERT INTO room_shares_new SELECT account_id, room_id, CASE visibility WHEN 'public' THEN 'listed' ELSE 'open' END, code, title, kind, owner_name, stars, view, shared_at, updated_at FROM room_shares;
   DROP TABLE room_shares;
   ALTER TABLE room_shares_new RENAME TO room_shares;
   CREATE INDEX room_shares_public ON room_shares(visibility, updated_at);`,
  // 5: L8 guest-first accounts (docs/PLAN-GUEST-ACCOUNTS.md). A guest is an accounts row (same id for saves and sessions): is_guest 1,
  // username = the hidden id 'guest:<hex>' (never a valid username), pw_hash '!' (never a bcrypt hash), device_hash = sha256 of the
  // device secret. An upgrade sets a real username + hash, clears device_hash and stores recovery_hash (sha256 of the one-time code).
  // last_seen = the last authenticated request (hourly steps); the guest cleanup reads it.
  `ALTER TABLE accounts ADD COLUMN is_guest INTEGER NOT NULL DEFAULT 0;
   ALTER TABLE accounts ADD COLUMN device_hash TEXT;
   ALTER TABLE accounts ADD COLUMN last_seen INTEGER;
   ALTER TABLE accounts ADD COLUMN recovery_hash TEXT;
   ALTER TABLE accounts ADD COLUMN upgraded_at INTEGER;
   CREATE UNIQUE INDEX accounts_device_hash ON accounts(device_hash) WHERE device_hash IS NOT NULL;
   CREATE INDEX accounts_guest_seen ON accounts(is_guest, last_seen);`,
  // 6: S0 ONLINE TEST HARNESS (docs/PLAN-ONLINE-TEST-2ACC.md; the plan's 'migration 5' was taken by L8). accounts.tester = in the online
  // test (adminCli tester); server_flags = the runtime switch per feature (adminCli flag): a row wins over the env, so OFF works without a restart.
  `ALTER TABLE accounts ADD COLUMN tester INTEGER NOT NULL DEFAULT 0;
   CREATE TABLE server_flags (
     name TEXT PRIMARY KEY,
     is_on INTEGER NOT NULL,
     changed_at INTEGER NOT NULL,
     changed_by TEXT NOT NULL
   );`,
  // 7: OPEN PUBLIC USE + S3 CHAT (7 Dec). live_online = who is on the socket now (written by the hub, read by `adminCli online`, emptied
  // at server start); player_mutes = a player's own mute list (persists across reconnects); chat_log = public lines kept 7 days (only
  // for reports, no IPs); reports get the space and the context lines (JSON); accounts.chat_muted_until = a moderation / auto mute.
  `CREATE TABLE live_online (
     account_id INTEGER PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
     sid INTEGER NOT NULL,
     name TEXT NOT NULL,
     space TEXT,
     since INTEGER NOT NULL
   );
   CREATE TABLE player_mutes (
     owner_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
     muted_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
     created_at INTEGER NOT NULL,
     PRIMARY KEY (owner_id, muted_id)
   );
   CREATE TABLE chat_log (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     space TEXT NOT NULL,
     account_id INTEGER REFERENCES accounts(id) ON DELETE CASCADE,
     name TEXT NOT NULL,
     text TEXT NOT NULL,
     at INTEGER NOT NULL
   );
   CREATE INDEX chat_log_at ON chat_log(at);
   ALTER TABLE reports ADD COLUMN space TEXT;
   ALTER TABLE reports ADD COLUMN context TEXT;
   CREATE INDEX reports_target ON reports(target_id, created_at);
   CREATE INDEX reports_status ON reports(status, created_at);
   ALTER TABLE accounts ADD COLUMN chat_muted_until INTEGER;`,
  // 8: L20 GIFTS (8 Dec, flag PB_GIFTS). One row per gift: giver (SET NULL when that account goes; giver_name keeps the public name shown),
  // receiver (the box owner; a refused or expired gift flips back to the giver with returned = 1), the giver's once-only send key, the item
  // (JSON GiftItem, validated), state pending -> opened -> done (refused = gone, its giver was deleted). accounts.gifts_off = the receiver's
  // switch. Additive only: an older server release starts on this DB.
  `CREATE TABLE gifts (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     giver_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
     giver_name TEXT NOT NULL,
     receiver_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
     send_key TEXT NOT NULL,
     item TEXT NOT NULL,
     state TEXT NOT NULL,
     returned INTEGER NOT NULL DEFAULT 0,
     created_at INTEGER NOT NULL,
     changed_at INTEGER NOT NULL
   );
   CREATE UNIQUE INDEX gifts_key ON gifts(giver_id, send_key);
   CREATE INDEX gifts_box ON gifts(receiver_id, state);
   CREATE INDEX gifts_day ON gifts(giver_id, created_at);
   ALTER TABLE accounts ADD COLUMN gifts_off INTEGER NOT NULL DEFAULT 0;`,
  // 9: L2e S3 THE BIG CATCH (flag PB_BIGCATCH, server/src/bigCatch.ts). big_catch_days = the shared meter + event of one UTC day (JSON of
  // shared bigCatch.ts BigCatchDay); big_catch_players = per account and day the fish counted (abuse cap) and the keepsake claim. Additive.
  `CREATE TABLE big_catch_days (
     day INTEGER PRIMARY KEY,
     state TEXT NOT NULL,
     changed_at INTEGER NOT NULL
   );
   CREATE TABLE big_catch_players (
     day INTEGER NOT NULL,
     account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
     fish INTEGER NOT NULL DEFAULT 0,
     claimed INTEGER NOT NULL DEFAULT 0,
     PRIMARY KEY (day, account_id)
   );`,
  // 10: an admin closed this player's rooms until then (adminCli close-room; ms, NULL = not). Additive: an older release starts on this DB.
  'ALTER TABLE accounts ADD COLUMN rooms_closed_until INTEGER;',
  // 11: only the session that wrote the current revision can continue without ?base.
  // Existing sessions have no proof of authorship until their next checked write.
  'ALTER TABLE sessions ADD COLUMN last_save_revision INTEGER;',
  // 12: revision counters and account rowids can repeat after restoring a database.
  // A rollback to a pre-12 binary must fail closed on this database. Its UPSERT
  // (or INSERT OR REPLACE) trips the insert guard, a plain UPDATE the second guard.
  `ALTER TABLE accounts ADD COLUMN sync_id TEXT;
   UPDATE accounts SET sync_id = lower(hex(randomblob(16)));
   CREATE UNIQUE INDEX accounts_sync_id ON accounts(sync_id);
   CREATE TRIGGER assign_sync_id AFTER INSERT ON accounts BEGIN
     UPDATE accounts SET sync_id = lower(hex(randomblob(16))) WHERE id = NEW.id;
   END;
   CREATE TRIGGER immutable_sync_id BEFORE UPDATE OF sync_id ON accounts
   WHEN OLD.sync_id IS NOT NULL AND NEW.sync_id IS NOT OLD.sync_id BEGIN
     SELECT RAISE(ABORT, 'immutable sync identity');
   END;
   ALTER TABLE saves ADD COLUMN save_id TEXT;
   UPDATE saves SET save_id = lower(hex(randomblob(16)));
   CREATE TRIGGER first_save_only BEFORE INSERT ON saves
   WHEN EXISTS (SELECT 1 FROM saves WHERE account_id = NEW.account_id) BEGIN
     SELECT RAISE(ABORT, 'save revision required');
   END;
   CREATE TRIGGER assign_save_id AFTER INSERT ON saves BEGIN
     UPDATE saves SET save_id = lower(hex(randomblob(16))) WHERE account_id = NEW.account_id;
   END;
   CREATE TRIGGER require_save_revision BEFORE UPDATE ON saves
   WHEN NEW.save_id IS NULL OR NEW.save_id IS OLD.save_id BEGIN
     SELECT RAISE(ABORT, 'save revision required');
   END;`,
];

/** The newest schema version (the number of migrations). */
export const SCHEMA_VERSION = MIGRATIONS.length;

export function openDb(path: string): Db {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path);
  if (path !== ':memory:') db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  // The admin CLI is a second process on the same file: wait for a lock instead of failing at once with SQLITE_BUSY.
  db.pragma('busy_timeout = 5000');
  migrate(db);
  return db;
}

/** Runs the migrations up to `target` (default all; tests stop earlier to check an upgrade). */
export function migrate(db: Db, target: number = MIGRATIONS.length): void {
  db.exec('CREATE TABLE IF NOT EXISTS schema_version (v INTEGER NOT NULL)');
  const row = db.prepare('SELECT v FROM schema_version').get() as { v: number } | undefined;
  let v = row?.v ?? 0;
  if (!row) db.prepare('INSERT INTO schema_version (v) VALUES (0)').run();
  for (; v < target; v++) {
    db.transaction(() => {
      db.exec(MIGRATIONS[v]!);
      db.prepare('UPDATE schema_version SET v = ?').run(v + 1);
    })();
  }
}
