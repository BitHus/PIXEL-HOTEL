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
];

/** The newest schema version (the number of migrations). */
export const SCHEMA_VERSION = MIGRATIONS.length;

export function openDb(path: string): Db {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path);
  if (path !== ':memory:') db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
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
