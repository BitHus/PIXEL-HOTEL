// Admin actions run on the VPS by hand (docs/OPS.md): set a new password for a user (no email reset exists, CLAUDE.md 13).
import bcrypt from 'bcryptjs';
import { GIFT_FORMER_GIVER } from '@pixel-hotel/shared';
import { passwordProblem } from './accounts.ts';
import type { Db } from './db.ts';
import { forgetInReports } from './moderation.ts';

export type SetPasswordResult = { ok: true } | { ok: false; error: 'no_such_user' | 'username_type' | NonNullable<ReturnType<typeof passwordProblem>> };

/** Replaces the hash and ends every session of that user (all devices must log in again). */
export async function setPassword(db: Db, username: unknown, password: unknown, cost: number): Promise<SetPasswordResult> {
  if (typeof username !== 'string' || username.length === 0 || username.length > 64) return { ok: false, error: 'username_type' };
  const pp = passwordProblem(password, username);
  if (pp) return { ok: false, error: pp };
  // A guest has no password until it upgrades (a password on a 'guest:' id could never be typed at login anyway).
  const row = db.prepare('SELECT id FROM accounts WHERE username = ? AND is_guest = 0').get(username) as { id: number } | undefined;
  if (!row) return { ok: false, error: 'no_such_user' };
  const hash = await bcrypt.hash(password as string, cost);
  db.transaction(() => {
    // S17: an old recovery code goes too, or whoever holds it could take the account again.
    db.prepare('UPDATE accounts SET pw_hash = ?, recovery_hash = NULL WHERE id = ?').run(hash, row.id);
    db.prepare('DELETE FROM sessions WHERE account_id = ?').run(row.id);
  })();
  return { ok: true };
}

/** Longest ban the CLI sets in one go (a permanent ban = delete the account). */
export const BAN_DAYS_MAX = 3650;

export type BanResult = { ok: true; until: number | null } | { ok: false; error: 'no_such_user' | 'username_type' | 'bad_days' | 'bad_reason' };

const accountId = (db: Db, username: unknown): number | 'username_type' | 'no_such_user' => {
  if (typeof username !== 'string' || username.length === 0 || username.length > 64) return 'username_type';
  const row = db.prepare('SELECT id FROM accounts WHERE username = ?').get(username) as { id: number } | undefined;
  return row ? row.id : 'no_such_user';
};

/** Bans for `days` (1 to BAN_DAYS_MAX, whole days) with a short reason, or lifts the ban with days 0. A ban ends every session at once. */
export function setBan(db: Db, username: unknown, days: unknown, reason: unknown, now: number): BanResult {
  const id = accountId(db, username);
  if (typeof id !== 'number') return { ok: false, error: id };
  if (typeof days !== 'number' || !Number.isInteger(days) || days < 0 || days > BAN_DAYS_MAX) return { ok: false, error: 'bad_days' };
  if (days === 0) {
    db.prepare('UPDATE accounts SET banned_until = NULL, ban_reason = NULL WHERE id = ?').run(id);
    return { ok: true, until: null };
  }
  if (typeof reason !== 'string' || reason.trim().length === 0 || reason.length > 200) return { ok: false, error: 'bad_reason' };
  const until = now + days * 86_400_000;
  db.transaction(() => {
    db.prepare('UPDATE accounts SET banned_until = ?, ban_reason = ? WHERE id = ?').run(until, reason.trim(), id);
    db.prepare('DELETE FROM sessions WHERE account_id = ?').run(id);
  })();
  return { ok: true, until };
}

export type CloseRoomResult = { ok: true; until: number | null } | { ok: false; error: 'no_such_user' | 'username_type' | 'bad_days' };

/**
 * Closes the doors of a player's rooms for `days` (1 to BAN_DAYS_MAX) or lifts that with days 0. The share rows go, so a door never opens
 * by itself when the time is over: the player opens it again. The rooms themselves (the save) are not touched. Visitors are out at the next sweep.
 */
export function closeRooms(db: Db, username: unknown, days: unknown, now: number): CloseRoomResult {
  const id = accountId(db, username);
  if (typeof id !== 'number') return { ok: false, error: id };
  if (typeof days !== 'number' || !Number.isInteger(days) || days < 0 || days > BAN_DAYS_MAX) return { ok: false, error: 'bad_days' };
  const until = days === 0 ? null : now + days * 86_400_000;
  db.transaction(() => {
    db.prepare('UPDATE accounts SET rooms_closed_until = ? WHERE id = ?').run(until, id);
    if (until !== null) db.prepare('DELETE FROM room_shares WHERE account_id = ?').run(id);
  })();
  return { ok: true, until };
}

/**
 * Deletes an account and everything it owns (sessions, save, backups, shared rooms, blocks, its gift box; reports keep the row with a
 * NULL account, without its name and lines: forgetInReports). AU-5 gifts it SENT: handled rows go; a gift still in someone's box stays theirs but loses the giver's name
 * (GIFT_FORMER_GIVER) and its giver (SET NULL), so nothing of the deleted player is kept.
 */
export function deleteAccount(db: Db, username: unknown): { ok: true } | { ok: false; error: 'no_such_user' | 'username_type' } {
  const id = accountId(db, username);
  if (typeof id !== 'number') return { ok: false, error: id };
  db.transaction(() => {
    forgetInReports(db, id);
    db.prepare("DELETE FROM gifts WHERE giver_id = ? AND state IN ('done', 'refused')").run(id);
    db.prepare('UPDATE gifts SET giver_name = ? WHERE giver_id = ?').run(GIFT_FORMER_GIVER, id);
    // Keep only the sender's receipt for retries and today's limit. Drop the link
    // to the deleted receiver and the contents, just like pruneGifts.
    db.prepare(`UPDATE gifts SET receiver_id = giver_id, state = 'done', item = '{}', giver_name = '', returned = 0
                WHERE receiver_id = ? AND giver_id IS NOT NULL AND giver_id <> ?`).run(id, id);
    db.prepare('DELETE FROM accounts WHERE id = ?').run(id);
  })();
  return { ok: true };
}
