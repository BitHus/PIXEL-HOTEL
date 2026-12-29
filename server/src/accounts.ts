// Accounts and sessions: username + password only (CLAUDE.md 13), a 13+ confirmation, bcrypt hashes, random session tokens stored only as sha256.

import { passwordProblem, usernameProblem, type PasswordProblem, type UsernameProblem } from '@pixel-hotel/shared';
import bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import type { Db } from './db.ts';

// The account rules are the shared ones (shared/src/net/protocol.ts), so the client can check early with the same code.
export { passwordProblem, usernameProblem };

/** Live sessions kept per account; a new login past this ends the oldest (a stolen-token list cannot grow forever). */
export const SESSIONS_PER_ACCOUNT_MAX = 10;

/** True while an account is banned at `now` (banned_until in ms; null = not banned). */
export function isBanned(bannedUntil: number | null | undefined, now: number): boolean {
  return typeof bannedUntil === 'number' && bannedUntil > now;
}

export function sha256(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

/** IPs are only ever stored as a keyed hash. */
export function hashIp(ip: string, key: string): string {
  return createHash('sha256').update(`${key}|${ip}`).digest('hex').slice(0, 32);
}

export type RegisterResult = { ok: true; accountId: number } | { ok: false; error: 'age_required' | 'username_taken' | UsernameProblem | PasswordProblem };

export async function registerAccount(db: Db, input: { username: unknown; password: unknown; age13: unknown }, cost: number, now: number): Promise<RegisterResult> {
  if (input.age13 !== true) return { ok: false, error: 'age_required' };
  const up = usernameProblem(input.username);
  if (up) return { ok: false, error: up };
  const pp = passwordProblem(input.password, input.username);
  if (pp) return { ok: false, error: pp };
  const username = input.username as string;
  const exists = db.prepare('SELECT 1 FROM accounts WHERE username = ?').get(username);
  if (exists) return { ok: false, error: 'username_taken' };
  const hash = await bcrypt.hash(input.password as string, cost);
  try {
    const r = db.prepare('INSERT INTO accounts (username, pw_hash, created_at, age_ok, age_ok_at) VALUES (?, ?, ?, 1, ?)').run(username, hash, now, now);
    return { ok: true, accountId: Number(r.lastInsertRowid) };
  } catch {
    return { ok: false, error: 'username_taken' };
  }
}

// A valid hash of a random value: an unknown username then costs the same time as a wrong password.
let dummyHash: string | null = null;

/** A right password of a banned account answers `banned` (only after the password matched, so a ban never tells a guesser a name exists). */
export async function checkLogin(
  db: Db, username: unknown, password: unknown, cost: number, now = 0,
): Promise<{ ok: true; accountId: number; username: string } | { ok: false; banned?: true }> {
  if (typeof username !== 'string' || typeof password !== 'string' || username.length > 64 || Buffer.byteLength(password, 'utf8') > 72) return { ok: false };
  // A guest row has no password: it is never found by name (its hidden id cannot be typed as a username anyway).
  const row = db.prepare('SELECT id, username, pw_hash, banned_until FROM accounts WHERE username = ? AND is_guest = 0').get(username) as
    | { id: number; username: string; pw_hash: string; banned_until: number | null }
    | undefined;
  dummyHash ??= await bcrypt.hash(randomBytes(8).toString('hex'), cost);
  const good = await bcrypt.compare(password, row?.pw_hash ?? dummyHash);
  if (!row || !good) return { ok: false };
  if (isBanned(row.banned_until, now)) return { ok: false, banned: true };
  return { ok: true, accountId: row.id, username: row.username };
}

export function createSession(db: Db, accountId: number, ipHash: string, sessionDays: number, now: number): string {
  const token = randomBytes(32).toString('base64url');
  db.transaction(() => {
    db.prepare('INSERT INTO sessions (token_hash, account_id, created_at, expires_at, ip_hash) VALUES (?, ?, ?, ?, ?)').run(sha256(token), accountId, now, now + sessionDays * 86_400_000, ipHash);
    db.prepare(
      'DELETE FROM sessions WHERE account_id = ? AND token_hash NOT IN (SELECT token_hash FROM sessions WHERE account_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?)',
    ).run(accountId, accountId, SESSIONS_PER_ACCOUNT_MAX);
    // Always later than the sign in before it, also within one millisecond or after the clock was set back: onlySession counts on it (783).
    db.prepare('UPDATE accounts SET last_login = max(?, coalesce(last_login + 1, ?)) WHERE id = ?').run(now, now, accountId);
  })();
  return token;
}

/** The account of a bearer token; a valid session is renewed (sliding window). */
/** How often accounts.last_seen is written (the guest cleanup counts days, so an hour is fine and saves a write per request). */
export const LAST_SEEN_STEP_MS = 3_600_000;

/**
 * The session made at registration is the only sign in this account EVER had: no other device can have written its save. Counting the
 * sessions that are left says nothing, a device that saved and signed out is gone from there (772); last_login moves with every later sign in (createSession).
 */
export function onlySession(db: Db, accountId: number): boolean {
  return db.prepare('SELECT 1 FROM sessions s JOIN accounts a ON a.id = s.account_id WHERE a.id = ? AND s.created_at = a.created_at AND a.last_login = a.created_at AND (SELECT count(*) FROM sessions WHERE account_id = a.id) = 1').get(accountId) !== undefined;
}

export function authenticate(db: Db, token: string | null, sessionDays: number, now: number): { accountId: number; username: string; guest: boolean } | null {
  if (!token || token.length > 200) return null;
  const h = sha256(token);
  const row = db
    .prepare('SELECT s.account_id AS id, s.expires_at AS exp, a.username AS username, a.banned_until AS bannedUntil, a.is_guest AS guest, a.last_seen AS seen FROM sessions s JOIN accounts a ON a.id = s.account_id WHERE s.token_hash = ?')
    .get(h) as { id: number; exp: number; username: string; bannedUntil: number | null; guest: number; seen: number | null } | undefined;
  if (!row) return null;
  if (row.exp <= now || isBanned(row.bannedUntil, now)) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(h);
    return null;
  }
  db.prepare('UPDATE sessions SET expires_at = ? WHERE token_hash = ?').run(now + sessionDays * 86_400_000, h);
  if (row.seen === null || now - row.seen >= LAST_SEEN_STEP_MS) db.prepare('UPDATE accounts SET last_seen = ? WHERE id = ?').run(now, row.id);
  return { accountId: row.id, username: row.username, guest: row.guest === 1 };
}

/** S7: does this account have a session made from this address (its keyed hash)? */
export function knownAddress(db: Db, username: string, ipHash: string): boolean {
  return db.prepare('SELECT 1 FROM sessions s JOIN accounts a ON a.id = s.account_id WHERE a.username = ? AND s.ip_hash = ? LIMIT 1').get(username, ipHash) !== undefined;
}

export function endSession(db: Db, token: string): void {
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
}
