// GUEST-FIRST ACCOUNTS (L8, docs/PLAN-GUEST-ACCOUNTS.md). A guest is an accounts row with is_guest 1: a hidden id instead of a name,
// no password, and the sha256 of a random DEVICE SECRET the device keeps. The upgrade turns the SAME row (same id, so the same save,
// backups and sessions) into a username + password account and answers a one-time RECOVERY CODE, stored only as a hash.
// Pure shapes and texts: shared/src/net/guest.ts. Time is passed in; randomness is node:crypto.
import { isDeviceSecret, normalizeRecoveryCode, passwordProblem, RECOVERY_ALPHABET, RECOVERY_LENGTH, recoveryCodeFromIndexes, usernameProblem, type PasswordProblem, type UsernameProblem } from '@pixel-hotel/shared';
import bcrypt from 'bcryptjs';
import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { isBanned, sha256 } from './accounts.ts';
import type { Db } from './db.ts';

/** pw_hash of a guest row: never a bcrypt hash, so no password matches it. */
export const GUEST_PW_HASH = '!';
const DAY_MS = 86_400_000;

const isGuestRow = (db: Db, accountId: number): boolean => (db.prepare('SELECT is_guest AS g FROM accounts WHERE id = ?').get(accountId) as { g: number } | undefined)?.g === 1;

export function countGuests(db: Db): number {
  return (db.prepare('SELECT COUNT(*) AS n FROM accounts WHERE is_guest = 1').get() as { n: number }).n;
}

export type CreateGuestResult = { ok: true; accountId: number; created: boolean } | { ok: false; error: 'bad_device' | 'age_required' | 'guests_full' };

/**
 * The guest of this device secret: made when new (created true), found when it exists (the same call again after a lost answer).
 * A secret whose account was upgraded is gone (device_hash NULL), so it would make a NEW guest: the client drops its secret at the upgrade.
 * `needAge`: the 13+ tick is required to make a guest (the 'one line at first start' mode).
 */
export function createGuest(db: Db, input: { device: unknown; age13: unknown }, opts: { needAge: boolean; max: number }, now: number): CreateGuestResult {
  if (!isDeviceSecret(input.device)) return { ok: false, error: 'bad_device' };
  const hash = sha256(input.device);
  const found = db.prepare('SELECT id FROM accounts WHERE device_hash = ? AND is_guest = 1').get(hash) as { id: number } | undefined;
  if (found) return { ok: true, accountId: found.id, created: false };
  const age = input.age13 === true;
  if (opts.needAge && !age) return { ok: false, error: 'age_required' };
  if (countGuests(db) >= opts.max) return { ok: false, error: 'guests_full' };
  const hidden = `guest:${randomBytes(8).toString('hex')}`;
  const r = db
    .prepare('INSERT INTO accounts (username, pw_hash, created_at, age_ok, age_ok_at, is_guest, device_hash, last_seen) VALUES (?, ?, ?, ?, ?, 1, ?, ?)')
    .run(hidden, GUEST_PW_HASH, now, age ? 1 : 0, age ? now : 0, hash, now);
  return { ok: true, accountId: Number(r.lastInsertRowid), created: true };
}

/** The guest account of a device secret, or null (unknown, malformed, upgraded, banned: one answer). */
export function guestByDevice(db: Db, device: unknown, now: number): number | null {
  if (!isDeviceSecret(device)) return null;
  const row = db.prepare('SELECT id, banned_until AS b FROM accounts WHERE device_hash = ? AND is_guest = 1').get(sha256(device)) as { id: number; b: number | null } | undefined;
  return row && !isBanned(row.b, now) ? row.id : null;
}

function newRecoveryCode(): string {
  return recoveryCodeFromIndexes(Array.from({ length: RECOVERY_LENGTH }, () => randomInt(RECOVERY_ALPHABET.length))) as string;
}

export type UpgradeResult =
  | { ok: true; username: string; recoveryCode: string }
  | { ok: false; error: 'not_guest' | 'age_required' | 'username_taken' | UsernameProblem | PasswordProblem };

/**
 * A guest becomes a real account: the SAME row gets the username and the password hash, is_guest 0, the 13+ tick, and loses its
 * device secret (only the password opens it from now on). Sessions, the save and its backups are not touched. Answers the recovery code ONCE.
 */
export async function upgradeGuest(db: Db, accountId: number, input: { username: unknown; password: unknown; age13: unknown }, cost: number, now: number): Promise<UpgradeResult> {
  if (!isGuestRow(db, accountId)) return { ok: false, error: 'not_guest' };
  if (input.age13 !== true) return { ok: false, error: 'age_required' };
  const up = usernameProblem(input.username);
  if (up) return { ok: false, error: up };
  const pp = passwordProblem(input.password, input.username);
  if (pp) return { ok: false, error: pp };
  const username = input.username as string;
  if (db.prepare('SELECT 1 FROM accounts WHERE username = ?').get(username)) return { ok: false, error: 'username_taken' };
  const hash = await bcrypt.hash(input.password as string, cost);
  const code = newRecoveryCode();
  try {
    // is_guest = 1 in the WHERE: two upgrades racing through the bcrypt wait cannot both win.
    const r = db
      .prepare('UPDATE accounts SET username = ?, pw_hash = ?, is_guest = 0, device_hash = NULL, age_ok = 1, age_ok_at = CASE WHEN age_ok = 1 THEN age_ok_at ELSE ? END, upgraded_at = ?, recovery_hash = ? WHERE id = ? AND is_guest = 1')
      .run(username, hash, now, now, sha256(code), accountId);
    if (r.changes !== 1) return { ok: false, error: 'not_guest' };
  } catch {
    return { ok: false, error: 'username_taken' };
  }
  return { ok: true, username, recoveryCode: code };
}

export type RecoverResult =
  | { ok: true; accountId: number; username: string; recoveryCode: string }
  | { ok: false; error: 'bad_recovery' | 'banned' | PasswordProblem };

const DUMMY_HASH = sha256(randomBytes(16).toString('hex'));

/**
 * The recovery code sets a new password. One answer (bad_recovery) for an unknown name, a guest, an account without a code and a
 * wrong code. On success the code is used up, a NEW one is answered, and every session of the account ends.
 */
export async function recoverAccount(db: Db, input: { username: unknown; code: unknown; password: unknown }, cost: number, now: number): Promise<RecoverResult> {
  const pp = passwordProblem(input.password, input.username);
  if (pp) return { ok: false, error: pp };
  const code = normalizeRecoveryCode(input.code);
  const row =
    typeof input.username === 'string' && input.username.length <= 64
      ? (db.prepare('SELECT id, username, recovery_hash AS rh, banned_until AS b FROM accounts WHERE username = ? AND is_guest = 0').get(input.username) as { id: number; username: string; rh: string | null; b: number | null } | undefined)
      : undefined;
  const same = timingSafeEqual(Buffer.from(sha256(code ?? ''), 'hex'), Buffer.from(row?.rh ?? DUMMY_HASH, 'hex'));
  if (!row || !row.rh || !code || !same) return { ok: false, error: 'bad_recovery' };
  if (isBanned(row.b, now)) return { ok: false, error: 'banned' };
  const hash = await bcrypt.hash(input.password as string, cost);
  const next = newRecoveryCode();
  // recovery_hash in the WHERE: the same code sent twice at once works once.
  const done = db.transaction((): boolean => {
    const r = db.prepare('UPDATE accounts SET pw_hash = ?, recovery_hash = ? WHERE id = ? AND recovery_hash = ?').run(hash, sha256(next), row.id, row.rh);
    if (r.changes !== 1) return false;
    db.prepare('DELETE FROM sessions WHERE account_id = ?').run(row.id);
    return true;
  })();
  return done ? { ok: true, accountId: row.id, username: row.username, recoveryCode: next } : { ok: false, error: 'bad_recovery' };
}

/**
 * "Stop saving online" for a guest: the device secret is asked again (it is the guest's password), then the row goes with its
 * sessions, save and backups (ON DELETE CASCADE), exactly like an account.
 */
export function deleteGuestOwn(db: Db, accountId: number, device: unknown): { ok: true } | { ok: false; error: 'bad_device' | 'no_such_user' } {
  const row = db.prepare('SELECT device_hash AS d FROM accounts WHERE id = ? AND is_guest = 1').get(accountId) as { d: string | null } | undefined;
  if (!row) return { ok: false, error: 'no_such_user' };
  if (!isDeviceSecret(device) || !row.d || !timingSafeEqual(Buffer.from(sha256(device), 'hex'), Buffer.from(row.d, 'hex'))) return { ok: false, error: 'bad_device' };
  db.prepare('DELETE FROM accounts WHERE id = ? AND is_guest = 1').run(accountId);
  return { ok: true };
}

/** Guests with no request for `days` days (the same rule as shared guestExpired), oldest first. */
export function expiredGuests(db: Db, now: number, days: number): { id: number; lastSeen: number }[] {
  return db
    .prepare('SELECT id, COALESCE(last_seen, created_at) AS lastSeen FROM accounts WHERE is_guest = 1 AND COALESCE(last_seen, created_at) < ? ORDER BY lastSeen')
    .all(now - days * DAY_MS) as { id: number; lastSeen: number }[];
}

/** THE CLEANUP JOB: removes those guests with their sessions, saves and backups. Never touches an upgraded or registered account. Returns how many went. */
export function cleanupGuests(db: Db, now: number, days: number): number {
  if (!Number.isFinite(days) || days < 1) return 0;
  return db.prepare('DELETE FROM accounts WHERE is_guest = 1 AND COALESCE(last_seen, created_at) < ?').run(now - days * DAY_MS).changes;
}
