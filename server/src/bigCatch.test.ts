// L2e S3 THE BIG CATCH on the server: migration 9, one shared meter (a report is the day's total, capped per account), the shared bar
// with the per-account pull cap, the claim (only after a landing, only for those who took part, repeat = same answer), pruning, and the
// HTTP routes behind PB_BIGCATCH.
import type { AddressInfo } from 'node:net';
import Database from 'better-sqlite3';
import {
  BIG_CATCH_DAY_MS, BIG_CATCH_EVENT_MS, BIG_CATCH_FISH_PER_PLAYER_DAY, BIG_CATCH_GOAL, BIG_CATCH_PULLS_PER_S, parseBigCatchView,
} from '@pixel-hotel/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { bigCatchState, claimBigCatch, pruneBigCatch, reelBigCatchPulls, reportBigCatchFish } from './bigCatch.ts';
import { loadConfig } from './config.ts';
import { migrate, openDb, SCHEMA_VERSION, type Db } from './db.ts';
import { createApiServer } from './http.ts';

// Early in a UTC day (before the NPC anglers fill anything much).
const DAY = 20_830;
let now = DAY * BIG_CATCH_DAY_MS + 60_000;

function freshDb(n = 6): { db: Db; ids: number[] } {
  const db = openDb(':memory:');
  const ids: number[] = [];
  for (let i = 0; i < n; i++) ids.push(Number(db.prepare('INSERT INTO accounts (username, pw_hash, created_at, age_ok, age_ok_at) VALUES (?, ?, 1, 1, 1)').run(`p${i}`, 'h').lastInsertRowid));
  return { db, ids };
}

/** Fills the meter from enough accounts (each at the cap). */
function fill(db: Db, ids: number[], at: number): void {
  for (const id of ids) reportBigCatchFish(db, id, { day: DAY, total: BIG_CATCH_FISH_PER_PLAYER_DAY }, at);
}

describe('migration 9', () => {
  it('an older database keeps its accounts and gets the two tables', () => {
    const d = new Database(':memory:');
    d.pragma('foreign_keys = ON');
    migrate(d, 8);
    d.prepare("INSERT INTO accounts (username, pw_hash, created_at, age_ok, age_ok_at) VALUES ('Old', 'h', 1, 1, 1)").run();
    migrate(d);
    expect(SCHEMA_VERSION).toBeGreaterThanOrEqual(9);
    expect(d.prepare('SELECT COUNT(*) AS n FROM accounts').get()).toEqual({ n: 1 });
    expect(d.prepare('SELECT COUNT(*) AS n FROM big_catch_days').get()).toEqual({ n: 0 });
    expect(d.prepare('SELECT COUNT(*) AS n FROM big_catch_players').get()).toEqual({ n: 0 });
  });
});

describe('the shared meter', () => {
  it('off = nothing shown', () => {
    const { db, ids } = freshDb(1);
    expect(bigCatchState(db, ids[0]!, false, now)).toEqual({ on: false, view: null, claimed: false });
  });
  it('a report is the day total: a resend counts nothing, one account counts at most the cap', () => {
    const { db, ids } = freshDb(2);
    const a = ids[0]!;
    expect(reportBigCatchFish(db, a, { day: DAY, total: 3 }, now)).toMatchObject({ ok: true, counted: 3 });
    expect(reportBigCatchFish(db, a, { day: DAY, total: 3 }, now + 1)).toMatchObject({ ok: true, counted: 0 });
    expect(reportBigCatchFish(db, a, { day: DAY, total: 9999 }, now + 2)).toMatchObject({ ok: true, counted: BIG_CATCH_FISH_PER_PLAYER_DAY - 3 });
    const v = bigCatchState(db, ids[1]!, true, now + 3).view!;
    expect(v.have).toBeGreaterThanOrEqual(BIG_CATCH_FISH_PER_PLAYER_DAY);
    expect(v.have).toBeLessThan(BIG_CATCH_FISH_PER_PLAYER_DAY + 3); // + the NPC anglers of the first minutes
    expect(reportBigCatchFish(db, a, { day: DAY, total: -1 }, now)).toEqual({ ok: false, error: 'bad_request' });
    expect(reportBigCatchFish(db, a, { day: 'x', total: 1 }, now)).toEqual({ ok: false, error: 'bad_request' });
    // yesterday's fish fill nothing today
    expect(reportBigCatchFish(db, ids[1]!, { day: DAY - 1, total: 5 }, now)).toMatchObject({ ok: true, counted: 0 });
  });
  it('enough accounts fill it: the Old One rises for everyone at once', () => {
    const { db, ids } = freshDb(Math.ceil(BIG_CATCH_GOAL / BIG_CATCH_FISH_PER_PLAYER_DAY));
    fill(db, ids, now);
    const v = bigCatchState(db, null, true, now + 1).view!;
    expect(v.phase).toBe('rising');
    expect(v.endsAt).toBe(now + BIG_CATCH_EVENT_MS);
  });
});

describe('the shared bar and the claim', () => {
  it('pulls of several accounts land it; the cap drops a flood; only takers claim, once', () => {
    const { db, ids } = freshDb(6);
    fill(db, ids.slice(0, 4), now);
    const [a, b, lurker, stranger] = [ids[0]!, ids[1]!, ids[4]!, ids[5]!];
    expect(reelBigCatchPulls(db, a, { pulls: 999 }, now + 1)).toEqual({ ok: false, error: 'bad_request' });
    const flood = reelBigCatchPulls(db, a, { pulls: 20 }, now + 1);
    expect(flood.ok && flood.took).toBe(BIG_CATCH_PULLS_PER_S);
    reelBigCatchPulls(db, lurker, { pulls: 1 }, now + 1);
    let landed = false;
    for (let s = 1; s <= 60 && !landed; s++) {
      const t = now + 1 + s * 1000;
      for (const id of [a, b]) {
        const r = reelBigCatchPulls(db, id, { pulls: BIG_CATCH_PULLS_PER_S }, t);
        if (r.ok && r.landed) landed = true;
      }
    }
    expect(landed).toBe(true);
    const later = now + 90_000;
    const st = bigCatchState(db, a, true, later);
    expect(st.view!.phase).toBe('landed');
    expect(st.claimed).toBe(false);
    expect(claimBigCatch(db, a, { day: DAY }, later)).toEqual({ ok: true, day: DAY });
    expect(claimBigCatch(db, a, { day: DAY }, later + 1)).toEqual({ ok: true, day: DAY });
    expect(bigCatchState(db, a, true, later).claimed).toBe(true);
    expect(claimBigCatch(db, b, { day: DAY }, later)).toEqual({ ok: true, day: DAY });
    expect(claimBigCatch(db, lurker, { day: DAY }, later)).toEqual({ ok: false, error: 'not_part' });
    expect(claimBigCatch(db, stranger, { day: DAY }, later)).toEqual({ ok: false, error: 'not_part' });
    expect(claimBigCatch(db, a, { day: DAY + 1 }, later)).toEqual({ ok: false, error: 'gone' });
    expect(claimBigCatch(db, a, { day: 'x' }, later)).toEqual({ ok: false, error: 'bad_request' });
    // the next day still answers yesterday's claim; a week later the rows are gone
    expect(claimBigCatch(db, b, { day: DAY }, later + BIG_CATCH_DAY_MS)).toEqual({ ok: true, day: DAY });
    pruneBigCatch(db, later + 8 * BIG_CATCH_DAY_MS);
    expect(db.prepare('SELECT COUNT(*) AS n FROM big_catch_days').get()).toEqual({ n: 0 });
    expect(db.prepare('SELECT COUNT(*) AS n FROM big_catch_players').get()).toEqual({ n: 0 });
  });
  it('no claim before it is landed', () => {
    const { db, ids } = freshDb(4);
    fill(db, ids, now);
    reelBigCatchPulls(db, ids[0]!, { pulls: 5 }, now + 1);
    expect(claimBigCatch(db, ids[0]!, { day: DAY }, now + 2)).toEqual({ ok: false, error: 'not_landed' });
  });
});

describe('HTTP routes behind PB_BIGCATCH', () => {
  let close: (() => Promise<void>) | null = null;
  afterEach(async () => {
    await close?.();
    close = null;
  });
  async function serve(env: Record<string, string>): Promise<string> {
    const db = openDb(':memory:');
    const config = loadConfig({ PB_BCRYPT_COST: '4', PB_IP_KEY: 'test-key', PB_ORIGINS: 'https://pocketbarrel.com', ...env });
    const server = createApiServer({ config, db, now: () => now });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    close = () => new Promise<void>((r) => server.close(() => r()));
    return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  }
  async function user(base: string, name: string): Promise<string> {
    const r = await fetch(`${base}/api/register`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: name, password: 'correct horse', age13: true }) });
    return ((await r.json()) as { token: string }).token;
  }
  const post = (base: string, token: string, path: string, body: unknown) =>
    fetch(base + path, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });

  it('off: the state says off, a report is 403', async () => {
    const base = await serve({});
    const a = await user(base, 'anna');
    const st = (await (await fetch(`${base}/api/bigcatch`, { headers: { authorization: `Bearer ${a}` } })).json()) as { on: boolean };
    expect(st.on).toBe(false);
    expect((await post(base, a, '/api/bigcatch/fish', { day: DAY, total: 1 })).status).toBe(403);
  });
  it('on: state, report, reel outside the event takes nothing, claim refused; no session = 401', async () => {
    const base = await serve({ PB_BIGCATCH: '1' });
    const a = await user(base, 'anna');
    expect((await fetch(`${base}/api/bigcatch`)).status).toBe(401);
    const st = (await (await fetch(`${base}/api/bigcatch`, { headers: { authorization: `Bearer ${a}` } })).json()) as { on: boolean; view: unknown; claimed: boolean };
    expect(st.on).toBe(true);
    expect(parseBigCatchView(st.view)?.phase).toBe('filling');
    const f = (await (await post(base, a, '/api/bigcatch/fish', { day: DAY, total: 2 })).json()) as { counted: number; view: unknown };
    expect(f.counted).toBe(2);
    expect(parseBigCatchView(f.view)).not.toBeNull();
    const r = (await (await post(base, a, '/api/bigcatch/reel', { pulls: 3 })).json()) as { took: number };
    expect(r.took).toBe(0);
    const c = await post(base, a, '/api/bigcatch/claim', { day: DAY });
    expect(c.status).toBe(409);
    expect(((await c.json()) as { error: string }).error).toBe('not_landed');
  });
});
