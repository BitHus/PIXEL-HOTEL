// S0 TESTER GATE: accounts.tester (migration 6), set by hand with adminCli `tester <username> on|off`. Every online-test endpoint and
// the socket refuse a non-tester (403 / error not_tester). A guest can never be a tester (guests have no social reach, L8).

import type { Db } from './db.ts';

export function isTester(db: Db, accountId: number): boolean {
  const row = db.prepare('SELECT tester, is_guest FROM accounts WHERE id = ?').get(accountId) as { tester: number; is_guest: number } | undefined;
  return row !== undefined && row.tester === 1 && row.is_guest === 0;
}

export function setTester(db: Db, username: unknown, on: boolean): { ok: true } | { ok: false; error: 'username_type' | 'no_such_user' } {
  if (typeof username !== 'string' || username.length === 0 || username.length > 64) return { ok: false, error: 'username_type' };
  const r = db.prepare('UPDATE accounts SET tester = ? WHERE username = ? AND is_guest = 0').run(on ? 1 : 0, username);
  return r.changes === 1 ? { ok: true } : { ok: false, error: 'no_such_user' };
}

export function listTesters(db: Db): string[] {
  return (db.prepare('SELECT username FROM accounts WHERE tester = 1 AND is_guest = 0 ORDER BY username').all() as { username: string }[]).map((r) => r.username);
}
