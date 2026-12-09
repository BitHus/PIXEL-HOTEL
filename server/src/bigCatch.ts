// L2e S3 THE BIG CATCH on the server (flag PB_BIGCATCH, default OFF; owner L20). ONE meter and ONE event a UTC day for everyone signed
// in: the pure rules are shared/src/bigCatch.ts (the same functions run the solo meter in a save). The day's state is one JSON row
// (DB migration 9, big_catch_days); per account and day big_catch_players keeps the fish counted (abuse cap BIG_CATCH_FISH_PER_PLAYER_DAY,
// a report is the day's TOTAL so a resend never counts twice) and the claim (once; a repeat answers the same). The bags stay client-owned
// (stage A saves): the server decides WHO took part; the save gives the keepsake through the ledger (claimBigCatchKeepsake), once per day.
import {
  BIG_CATCH_FISH_PER_PLAYER_DAY, addBigCatchFish, bigCatchDayOf, bigCatchView, freshBigCatchDay, reelBigCatch, settleBigCatch,
  tookPartInBigCatch, type BigCatchDay, type BigCatchError, type BigCatchView,
} from '@pixel-hotel/shared';

export type { BigCatchError };
import type { Db } from './db.ts';

/** Days of rows kept (claims of a recent day still answer). */
export const BIG_CATCH_KEEP_DAYS = 7;
/** Pulls one request may carry at most (the pure allowance cuts it further). */
export const BIG_CATCH_PULLS_PER_POST = 20;

export type BigCatchResult<T> = ({ ok: true } & T) | { ok: false; error: BigCatchError };

const isDay = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < 10_000_000;

function parseDay(text: string, day: number): BigCatchDay {
  try {
    const o = JSON.parse(text) as BigCatchDay;
    if (o && o.day === day && typeof o.fish === 'number' && typeof o.reelers === 'object' && o.reelers !== null) return o;
  } catch {
    // a broken row starts the day again
  }
  return freshBigCatchDay(day);
}

function loadDay(db: Db, day: number): BigCatchDay | null {
  const row = db.prepare('SELECT state FROM big_catch_days WHERE day = ?').get(day) as { state: string } | undefined;
  return row ? parseDay(row.state, day) : null;
}

/** Today's state, settled to now (not written). */
function today(db: Db, now: number): BigCatchDay {
  const day = bigCatchDayOf(now);
  return settleBigCatch(loadDay(db, day) ?? undefined, now);
}

function storeDay(db: Db, s: BigCatchDay, now: number): void {
  db.prepare('INSERT INTO big_catch_days (day, state, changed_at) VALUES (?, ?, ?) ON CONFLICT(day) DO UPDATE SET state = excluded.state, changed_at = excluded.changed_at').run(
    s.day,
    JSON.stringify(s),
    now,
  );
}

function playerRow(db: Db, day: number, accountId: number): { fish: number; claimed: number } {
  return (db.prepare('SELECT fish, claimed FROM big_catch_players WHERE day = ? AND account_id = ?').get(day, accountId) as { fish: number; claimed: number } | undefined) ?? { fish: 0, claimed: 0 };
}

export interface BigCatchAnswer {
  on: boolean;
  view: BigCatchView | null;
  /** The viewer's claim of this day was taken on the server. */
  claimed: boolean;
}

/** The meter and the event for one viewer (null = not signed in: no own pulls). Off = { on: false, view: null }. */
export function bigCatchState(db: Db, accountId: number | null, on: boolean, now: number): BigCatchAnswer {
  if (!on) return { on: false, view: null, claimed: false };
  const s = today(db, now);
  const claimed = accountId !== null && playerRow(db, s.day, accountId).claimed === 1;
  return { on: true, view: bigCatchView(s, accountId === null ? null : String(accountId), now), claimed };
}

/** The viewer landed fish today: `total` = the save's count of today (a resend changes nothing). At most BIG_CATCH_FISH_PER_PLAYER_DAY count. */
export function reportBigCatchFish(db: Db, accountId: number, body: { day?: unknown; total?: unknown }, now: number): BigCatchResult<{ counted: number; view: BigCatchView }> {
  const day = bigCatchDayOf(now);
  if (!isDay(body.day) || typeof body.total !== 'number' || !Number.isInteger(body.total) || body.total < 0 || body.total > 10_000) return { ok: false, error: 'bad_request' };
  return db.transaction(() => {
    let s = today(db, now);
    if (body.day !== day) return { ok: true as const, counted: 0, view: bigCatchView(s, String(accountId), now) }; // yesterday's fish: nothing to fill
    const had = playerRow(db, day, accountId).fish;
    const want = Math.min(BIG_CATCH_FISH_PER_PLAYER_DAY, body.total as number);
    const delta = Math.max(0, want - had);
    if (delta > 0) {
      s = addBigCatchFish(s, delta, now);
      db.prepare('INSERT INTO big_catch_players (day, account_id, fish, claimed) VALUES (?, ?, ?, 0) ON CONFLICT(day, account_id) DO UPDATE SET fish = excluded.fish').run(day, accountId, had + delta);
    }
    storeDay(db, s, now);
    return { ok: true as const, counted: delta, view: bigCatchView(s, String(accountId), now) };
  })();
}

/** One batch of pulls into the shared bar (only while the Old One is up; the allowance drops the rest). */
export function reelBigCatchPulls(db: Db, accountId: number, body: { pulls?: unknown }, now: number): BigCatchResult<{ took: number; landed: boolean; view: BigCatchView }> {
  if (typeof body.pulls !== 'number' || !Number.isInteger(body.pulls) || body.pulls < 1 || body.pulls > BIG_CATCH_PULLS_PER_POST) return { ok: false, error: 'bad_request' };
  return db.transaction(() => {
    const r = reelBigCatch(today(db, now), String(accountId), body.pulls as number, now);
    if (r.took > 0) storeDay(db, r.state, now);
    return { ok: true as const, took: r.took, landed: r.landed, view: bigCatchView(r.state, String(accountId), now) };
  })();
}

/** The claim of event `day`: landed that day and the viewer took part. Recorded once; a repeat answers ok again (the save claims once). */
export function claimBigCatch(db: Db, accountId: number, body: { day?: unknown }, now: number): BigCatchResult<{ day: number }> {
  if (!isDay(body.day)) return { ok: false, error: 'bad_request' };
  const day = body.day;
  if (day > bigCatchDayOf(now) || day < bigCatchDayOf(now) - BIG_CATCH_KEEP_DAYS) return { ok: false, error: 'gone' };
  const s = loadDay(db, day);
  if (!s || s.landedAt === null) return { ok: false, error: 'not_landed' };
  if (!tookPartInBigCatch(s, String(accountId))) return { ok: false, error: 'not_part' };
  db.prepare('INSERT INTO big_catch_players (day, account_id, fish, claimed) VALUES (?, ?, 0, 1) ON CONFLICT(day, account_id) DO UPDATE SET claimed = 1').run(day, accountId);
  return { ok: true, day };
}

/** Rows older than BIG_CATCH_KEEP_DAYS go (called from the hourly cleanup). */
export function pruneBigCatch(db: Db, now: number): void {
  const keep = bigCatchDayOf(now) - BIG_CATCH_KEEP_DAYS;
  db.prepare('DELETE FROM big_catch_players WHERE day < ?').run(keep);
  db.prepare('DELETE FROM big_catch_days WHERE day < ?').run(keep);
}
