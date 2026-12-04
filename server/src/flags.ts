// S0 RUNTIME FLAGS: the env sets the start value (PB_WS=1 ...), a row in server_flags (adminCli flag <name> on|off) WINS in both
// directions, so the admin switches a feature off (or on for the test) without a restart. `flag <name> env` deletes the row again.
// Read on every use (one indexed SELECT), so the socket hub's sweep sees an OFF within seconds.

import type { Db } from './db.ts';
import { SERVER_FLAGS, type ServerFlag } from './flagNames.ts';

export function isOn(db: Db, env: Readonly<Record<ServerFlag, boolean>>, name: ServerFlag): boolean {
  const row = db.prepare('SELECT is_on FROM server_flags WHERE name = ?').get(name) as { is_on: number } | undefined;
  return row ? row.is_on === 1 : env[name] === true;
}

/** Sets the table value (`on` true / false) or removes it (`null` = back to the env). */
export function setFlag(db: Db, name: ServerFlag, on: boolean | null, by: string, now: number): void {
  if (on === null) {
    db.prepare('DELETE FROM server_flags WHERE name = ?').run(name);
    return;
  }
  db.prepare('INSERT INTO server_flags (name, is_on, changed_at, changed_by) VALUES (?, ?, ?, ?) ON CONFLICT(name) DO UPDATE SET is_on = excluded.is_on, changed_at = excluded.changed_at, changed_by = excluded.changed_by').run(
    name,
    on ? 1 : 0,
    now,
    by.slice(0, 40),
  );
}

export interface FlagRow {
  name: ServerFlag;
  on: boolean;
  env: boolean;
  /** The table value, or null (no row: the env decides). */
  table: boolean | null;
}

export function listFlags(db: Db, env: Readonly<Record<ServerFlag, boolean>>): FlagRow[] {
  return SERVER_FLAGS.map((name) => {
    const row = db.prepare('SELECT is_on FROM server_flags WHERE name = ?').get(name) as { is_on: number } | undefined;
    const table = row ? row.is_on === 1 : null;
    return { name, env: env[name] === true, table, on: table ?? env[name] === true };
  });
}

/** The names of the flags that are on (for /api/health and the status endpoint). */
export const flagsOn = (db: Db, env: Readonly<Record<ServerFlag, boolean>>): ServerFlag[] => SERVER_FLAGS.filter((f) => isOn(db, env, f));
