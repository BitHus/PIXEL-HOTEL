// MODERATION + S3 CHAT STORAGE (7 Dec, docs/PLAN-ONLINE-TEST-2ACC.md S3; DB migration 7). Plain functions on the DB, used by the live
// hub (ws/chat.ts) and the admin CLI (adminCli.ts). Chat rows hold no IPs; the log is pruned after LIVE_CHAT_LOG_MS. Every text a player
// typed is UNTRUSTED: the admin views print it through plainForAdmin (control, bidi and zero-width characters gone, length capped).

import {
  LIVE_AUTOMUTE_MS, LIVE_AUTOMUTE_REPORTS, LIVE_AUTOMUTE_WINDOW_MS, LIVE_CHAT_LOG_MS, LIVE_MUTES_MAX, LIVE_REPORT_DONE_KEEP_MS, LIVE_REPORTER_AGE_MS, newPublicNameProblem, plainForAdmin,
  publicNameSkeleton, type ChatReportKind,
} from '@pixel-hotel/shared';
import { sha256 } from './accounts.ts';
import type { Db } from './db.ts';
import { FALLBACK_NAME } from './roomView.ts';

// ---------- who is online (the hub writes, the CLI reads) ----------

export function markOnline(db: Db, accountId: number, sid: number, name: string, now: number): void {
  db.prepare('INSERT INTO live_online (account_id, sid, name, space, since) VALUES (?, ?, ?, NULL, ?) ON CONFLICT(account_id) DO UPDATE SET sid = excluded.sid, name = excluded.name, space = NULL, since = excluded.since').run(accountId, sid, name, now);
}
export function markSpace(db: Db, accountId: number, sid: number, space: string | null): void {
  db.prepare('UPDATE live_online SET space = ? WHERE account_id = ? AND sid = ?').run(space, accountId, sid);
}
/** Only the row of THIS socket goes (a newer socket of the same account keeps its row). */
export function markOffline(db: Db, accountId: number, sid: number): void {
  db.prepare('DELETE FROM live_online WHERE account_id = ? AND sid = ?').run(accountId, sid);
}
export const clearOnline = (db: Db): void => void db.prepare('DELETE FROM live_online').run();

export interface OnlineRow {
  username: string;
  publicName: string;
  space: string | null;
  since: number;
}
export function listOnline(db: Db): OnlineRow[] {
  return db
    .prepare('SELECT a.username AS username, o.name AS publicName, o.space AS space, o.since AS since FROM live_online o JOIN accounts a ON a.id = o.account_id ORDER BY o.space, o.since')
    .all() as OnlineRow[];
}

/** The socket's session is still good (not logged out, expired, banned or deleted); `name` = the public name now (null = reset). */
export function liveSessionCheck(db: Db, tokenHash: string, now: number): { ok: false } | { ok: true; name: string | null } {
  const row = db
    .prepare('SELECT a.public_name AS name, a.banned_until AS bu FROM sessions s JOIN accounts a ON a.id = s.account_id WHERE s.token_hash = ? AND s.expires_at > ?')
    .get(tokenHash, now) as { name: string | null; bu: number | null } | undefined;
  if (!row || (typeof row.bu === 'number' && row.bu > now)) return { ok: false };
  return { ok: true, name: row.name };
}
export const tokenHashOf = (token: string): string => sha256(token);

// ---------- a player's own mutes ----------

export function loadMutes(db: Db, ownerId: number): Set<number> {
  const rows = db.prepare('SELECT muted_id AS id FROM player_mutes WHERE owner_id = ?').all(ownerId) as { id: number }[];
  return new Set(rows.map((r) => r.id));
}
/** False when the list is full (LIVE_MUTES_MAX) or it is yourself. */
export function setMute(db: Db, ownerId: number, mutedId: number, on: boolean, now: number): boolean {
  if (ownerId === mutedId) return false;
  if (!on) {
    db.prepare('DELETE FROM player_mutes WHERE owner_id = ? AND muted_id = ?').run(ownerId, mutedId);
    return true;
  }
  const n = (db.prepare('SELECT COUNT(*) AS n FROM player_mutes WHERE owner_id = ?').get(ownerId) as { n: number }).n;
  if (n >= LIVE_MUTES_MAX) return false;
  db.prepare('INSERT OR IGNORE INTO player_mutes (owner_id, muted_id, created_at) VALUES (?, ?, ?)').run(ownerId, mutedId, now);
  return true;
}

// ---------- chat log, moderation mute ----------

/** When a moderation / auto mute ends, or null (may chat). */
export function chatMutedUntil(db: Db, accountId: number, now: number): number | null {
  const row = db.prepare('SELECT chat_muted_until AS u FROM accounts WHERE id = ?').get(accountId) as { u: number | null } | undefined;
  return row && typeof row.u === 'number' && row.u > now ? row.u : null;
}

/** Stores one sent line; returns its id (the lineId players see). */
export function logChat(db: Db, space: string, accountId: number, name: string, text: string, now: number): number {
  return Number(db.prepare('INSERT INTO chat_log (space, account_id, name, text, at) VALUES (?, ?, ?, ?, ?)').run(space, accountId, name, text, now).lastInsertRowid);
}

export function pruneChat(db: Db, now: number): number {
  return db.prepare('DELETE FROM chat_log WHERE at < ?').run(now - LIVE_CHAT_LOG_MS).changes;
}

export interface ContextLine {
  lineId: number;
  name: string;
  text: string;
  at: number;
  /** The reported account's own line. */
  target?: boolean;
}

/** S6: the text of a logged line when that account really said it in that place, else null. */
export function chatLine(db: Db, lineId: number, space: string, accountId: number): string | null {
  const row = db.prepare('SELECT text FROM chat_log WHERE id = ? AND space = ? AND account_id = ?').get(lineId, space, accountId) as { text: string } | undefined;
  return row?.text ?? null;
}

/** S6: that line and the ones said just before it in the same place (at most `max`, oldest first). */
export function chatContext(db: Db, lineId: number, space: string, targetId: number, max: number): ContextLine[] {
  const rows = db.prepare('SELECT id AS lineId, name, text, at, account_id AS who FROM chat_log WHERE space = ? AND id <= ? ORDER BY id DESC LIMIT ?').all(space, lineId, max) as (ContextLine & { who: number | null })[];
  return rows.reverse().map(({ who, ...l }) => ({ ...l, ...(who === targetId ? { target: true } : {}) }));
}

/**
 * Stores a chat / avatar report with the context lines. S6: while this reporter's last report about the target is open and in the window,
 * a new one is ADDED to it (the lines joined, 'unsafe' wins, the newest context with a line). AUTO-MUTE: every LIVE_AUTOMUTE_REPORTS
 * NEW reporters within LIVE_AUTOMUTE_WINDOW_MS mute the target for LIVE_AUTOMUTE_MS (a longer mute is never shortened). S5: a reporter
 * counts once per target, only with a line the target said, and only from an account older than LIVE_REPORTER_AGE_MS.
 * Returns the new mute end, if any.
 */
export function addChatReport(
  db: Db,
  r: { reporterId: number; targetId: number; space: string; kind: ChatReportKind; note: string; context: ContextLine[] },
  now: number,
): { reportId: number; autoMutedUntil: number | null } {
  const counted = (): number =>
    (
      db
        .prepare(
          `SELECT COUNT(DISTINCT r.reporter_id) AS n FROM reports r JOIN accounts a ON a.id = r.reporter_id
            WHERE r.target_id = ? AND r.kind LIKE 'chat:%' AND r.note != '' AND r.created_at > ? AND a.created_at <= r.created_at - ?`,
        )
        .get(r.targetId, now - LIVE_AUTOMUTE_WINDOW_MS, LIVE_REPORTER_AGE_MS) as { n: number }
    ).n;
  return db.transaction(() => {
    const before = counted();
    const note = r.note.slice(0, 300);
    const kind = `chat:${r.kind}`;
    const open = db
      .prepare("SELECT id, kind, note FROM reports WHERE reporter_id = ? AND target_id = ? AND status = 'open' AND kind LIKE 'chat:%' AND created_at > ? ORDER BY id DESC LIMIT 1")
      .get(r.reporterId, r.targetId, now - LIVE_AUTOMUTE_WINDOW_MS) as { id: number; kind: string; note: string } | undefined;
    let reportId: number;
    if (open) {
      reportId = open.id;
      const known = open.note.split(' | ').includes(note);
      if (note !== '' && !known) {
        db.prepare('UPDATE reports SET note = ?, space = ?, context = ? WHERE id = ?').run((open.note ? `${open.note} | ${note}` : note).slice(0, 300), r.space, JSON.stringify(r.context), open.id);
      }
      if (kind === 'chat:unsafe' && open.kind !== kind) db.prepare('UPDATE reports SET kind = ? WHERE id = ?').run(kind, open.id);
    } else {
      reportId = Number(
        db
          .prepare("INSERT INTO reports (reporter_id, target_id, room_id, kind, note, created_at, status, space, context) VALUES (?, ?, 0, ?, ?, ?, 'open', ?, ?)")
          .run(r.reporterId, r.targetId, kind, note, now, r.space, JSON.stringify(r.context)).lastInsertRowid,
      );
    }
    const n = counted();
    if (n <= before || n % LIVE_AUTOMUTE_REPORTS !== 0) return { reportId, autoMutedUntil: null };
    const until = now + LIVE_AUTOMUTE_MS;
    db.prepare('UPDATE accounts SET chat_muted_until = ? WHERE id = ? AND (chat_muted_until IS NULL OR chat_muted_until < ?)').run(until, r.targetId, until);
    return { reportId, autoMutedUntil: until };
  })();
}

// ---------- S9: deleted players and old reports ----------

/** The name a deleted player's lines keep in a report. */
export const FORMER_PLAYER = 'Former player';

function contextOf(json: string | null): ContextLine[] {
  try {
    const v: unknown = json ? JSON.parse(json) : [];
    return Array.isArray(v) ? (v as ContextLine[]) : [];
  } catch {
    return [];
  }
}

/**
 * Before an account is deleted (admin.ts deleteAccount, in its transaction): its name and everything it said leave the reports, as
 * the reported player, a bystander or the reporter. The row, its kind and the lines of others stay. A line said under an older name is
 * known by its id while the chat log has it (7 days), or by the target mark.
 */
export function forgetInReports(db: Db, accountId: number): void {
  const name = (db.prepare('SELECT public_name AS n FROM accounts WHERE id = ?').get(accountId) as { n: string | null } | undefined)?.n ?? null;
  const said = new Set((db.prepare('SELECT id FROM chat_log WHERE account_id = ?').all(accountId) as { id: number }[]).map((r) => r.id));
  const nameRe = name ? new RegExp(`(?<![\\p{L}\\p{N}])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'giu') : null;
  const clean = (s: string): string => (nameRe ? s.replace(nameRe, FORMER_PLAYER) : s);
  const rows = db.prepare('SELECT id, target_id AS target, kind, note, space, context FROM reports').all() as
    { id: number; target: number | null; kind: string; note: string; space: string | null; context: string | null }[];
  const put = db.prepare('UPDATE reports SET note = ?, space = ?, context = ? WHERE id = ?');
  for (const r of rows) {
    // The note of a chat report is the target's own line; of a room report it is the reporter's words about somebody else (they stay).
    const own = r.kind.startsWith('chat:') && r.target === accountId;
    const note = own ? '' : clean(r.note);
    const space = r.space === null ? null : clean(r.space);
    const context = r.context === null ? null : JSON.stringify(
      contextOf(r.context).map((l) =>
        said.has(l.lineId) || (l.target === true && r.target === accountId) || (name !== null && l.name === name)
          ? { ...l, name: FORMER_PLAYER, text: '' }
          : { ...l, name: String(l.name), text: clean(String(l.text)) },
      ),
    );
    if (note !== r.note || space !== r.space || context !== r.context) put.run(note, space, context, r.id);
  }
}

/** The texts of handled reports older than LIVE_REPORT_DONE_KEEP_MS go (the row stays, for the count). Returns how many. */
export function pruneReports(db: Db, now: number): number {
  return db.prepare("UPDATE reports SET note = '', context = NULL WHERE status = 'done' AND created_at < ? AND (note != '' OR context IS NOT NULL)").run(now - LIVE_REPORT_DONE_KEEP_MS).changes;
}

// ---------- admin ----------

const idOf = (db: Db, username: unknown): number | null => {
  if (typeof username !== 'string' || username.length === 0 || username.length > 64) return null;
  const row = db.prepare('SELECT id FROM accounts WHERE username = ?').get(username) as { id: number } | undefined;
  return row?.id ?? null;
};

/** Chat mute by the admin for `minutes` (0 = lift). */
export function adminChatMute(db: Db, username: unknown, minutes: unknown, now: number): { ok: true; until: number | null } | { ok: false; error: string } {
  const id = idOf(db, username);
  if (id === null) return { ok: false, error: 'no_such_user' };
  if (typeof minutes !== 'number' || !Number.isInteger(minutes) || minutes < 0 || minutes > 525_600) return { ok: false, error: 'bad_minutes' };
  const until = minutes === 0 ? null : now + minutes * 60_000;
  db.prepare('UPDATE accounts SET chat_muted_until = ? WHERE id = ?').run(until, id);
  return { ok: true, until };
}

/** Clears the public name: the player is asked for a new one (the live hub drops it from every space within one sweep). */
export function resetPublicName(db: Db, username: unknown): { ok: true; old: string | null } | { ok: false; error: string } {
  const id = idOf(db, username);
  if (id === null) return { ok: false, error: 'no_such_user' };
  const old = (db.prepare('SELECT public_name AS n FROM accounts WHERE id = ?').get(id) as { n: string | null }).n;
  db.transaction(() => {
    db.prepare('UPDATE accounts SET public_name = NULL, public_name_key = NULL WHERE id = ?').run(id);
    db.prepare('UPDATE gifts SET giver_name = ? WHERE giver_id = ?').run(FALLBACK_NAME, id); // S15: gifts already sent show it no more
  })();
  return { ok: true, old };
}

export interface NameAuditRow {
  username: string;
  publicName: string;
  /** reserved = a staff or game-character name; chars = letters outside A-Z; lookalike = same skeleton as `like` (claimed earlier). */
  why: 'reserved' | 'chars' | 'lookalike';
  like?: string;
}

/**
 * AU-1 / AU-2: the public names claimed BEFORE the 9 Dec rules that a new claim would now refuse (read only; `adminCli name-audit`).
 * The admin decides per row; `reset-name <username>` clears one and the player picks a new name.
 */
export function auditPublicNames(db: Db): NameAuditRow[] {
  const rows = db.prepare('SELECT username, public_name AS n FROM accounts WHERE public_name IS NOT NULL ORDER BY id').all() as { username: string; n: string }[];
  const out: NameAuditRow[] = [];
  const first = new Map<string, string>();
  for (const r of rows) {
    const problem = newPublicNameProblem(r.n);
    if (problem) out.push({ username: r.username, publicName: r.n, why: problem });
    const skel = publicNameSkeleton(r.n);
    const earlier = first.get(skel);
    if (earlier !== undefined) out.push({ username: r.username, publicName: r.n, why: 'lookalike', like: earlier });
    else first.set(skel, r.n);
  }
  return out;
}

export interface ReportView {
  id: number;
  at: number;
  kind: string;
  status: string;
  space: string | null;
  reporter: string | null;
  target: string | null;
  targetPublic: string | null;
  note: string;
  context: ContextLine[];
}

/** NEW reports (status 'open'), oldest first; `all` = the last `limit` of any status. */
export function listReports(db: Db, opts: { all?: boolean; limit?: number } = {}): ReportView[] {
  const limit = Math.min(Math.max(1, opts.limit ?? 50), 500);
  const rows = db
    .prepare(
      `SELECT r.id, r.created_at AS at, r.kind, r.status, r.space, r.note, r.context, r.room_id AS roomId,
              ra.username AS reporter, ta.username AS target, ta.public_name AS targetPublic
         FROM reports r LEFT JOIN accounts ra ON ra.id = r.reporter_id LEFT JOIN accounts ta ON ta.id = r.target_id
        ${opts.all ? '' : "WHERE r.status = 'open'"} ORDER BY r.id ${opts.all ? 'DESC' : 'ASC'} LIMIT ?`,
    )
    .all(limit) as { id: number; at: number; kind: string; status: string; space: string | null; note: string; context: string | null; roomId: number; reporter: string | null; target: string | null; targetPublic: string | null }[];
  return rows.map((r) => {
    const context = contextOf(r.context);
    return { id: r.id, at: r.at, kind: r.kind, status: r.status, space: r.space ?? (r.roomId ? `room #${r.roomId}` : null), reporter: r.reporter, target: r.target, targetPublic: r.targetPublic, note: r.note, context };
  });
}

/** Marks reports handled (status 'done'); returns how many changed. */
export function closeReports(db: Db, ids: number[]): number {
  let n = 0;
  for (const id of ids) n += db.prepare("UPDATE reports SET status = 'done' WHERE id = ? AND status = 'open'").run(id).changes;
  return n;
}

const iso = (t: number): string => new Date(t).toISOString().slice(0, 16).replace('T', ' ');

/**
 * One report as plain text for a terminal. Player text sits between ⟦ ⟧ after plainForAdmin (no control or bidi characters can
 * reach the terminal), the reported account's lines are marked '>'.
 */
export function formatReport(r: ReportView): string {
  const who = (s: string | null): string => (s === null ? '(deleted)' : plainForAdmin(s, 64));
  const lines = [
    `#${r.id}  ${iso(r.at)} UTC  ${r.kind}  ${r.status === 'open' ? 'NEW' : r.status}  space ${who(r.space)}`,
    `  reporter ${who(r.reporter)}  ->  reported ${who(r.target)}${r.targetPublic ? ` (public name ⟦${plainForAdmin(r.targetPublic, 32)}⟧)` : ''}`,
  ];
  if (r.note) lines.push(`  line   ⟦${plainForAdmin(r.note)}⟧`);
  for (const c of r.context.slice(-10)) lines.push(`  ${c.target ? '>' : ' '} ${iso(c.at).slice(11)} ⟦${plainForAdmin(c.name, 32)}⟧ ⟦${plainForAdmin(c.text, 200)}⟧`);
  return lines.join('\n');
}
