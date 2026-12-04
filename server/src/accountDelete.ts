// "Delete my account" asked by the player (Play account-deletion rule, docs/PLAN-PLAY-STORE.md; PLAN-ONLINE-3D O6).
// The session says WHO; the password is asked again, so an unlocked phone or a stolen session token alone can never delete an account.
// The deleting itself is the admin CLI's delete-user (admin.ts deleteAccount): one way to delete, the same result for both.
import bcrypt from 'bcryptjs';
import { deleteAccount } from './admin.ts';
import type { Db } from './db.ts';

export type DeleteOwnResult = { ok: true } | { ok: false; error: 'bad_password' | 'no_such_user' };

/**
 * Deletes the account `accountId` if `password` is its password. Gone with it (ON DELETE CASCADE, db.ts): sessions on every device,
 * the cloud save and its backups, shared rooms, the public name, visit blocks in both directions. Reports keep their row with a
 * NULL account on that side (as delete-user does): the note stays for moderation, no longer tied to anyone.
 */
export async function deleteOwnAccount(db: Db, accountId: number, password: unknown): Promise<DeleteOwnResult> {
  const row = db.prepare('SELECT username, pw_hash FROM accounts WHERE id = ? AND is_guest = 0').get(accountId) as { username: string; pw_hash: string } | undefined;
  if (!row) return { ok: false, error: 'no_such_user' };
  // bcrypt reads 72 bytes at most: a longer text is never the password (same guard as checkLogin).
  if (typeof password !== 'string' || password.length === 0 || Buffer.byteLength(password, 'utf8') > 72) return { ok: false, error: 'bad_password' };
  if (!(await bcrypt.compare(password, row.pw_hash))) return { ok: false, error: 'bad_password' };
  const r = deleteAccount(db, row.username);
  return r.ok ? { ok: true } : { ok: false, error: 'no_such_user' };
}
