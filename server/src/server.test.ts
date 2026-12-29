import type { AddressInfo } from 'node:net';
import { gzipSync } from 'node:zlib';
import Database from 'better-sqlite3';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SAVE_VERSION, createNewPlayer, toSaveText } from '@pixel-hotel/shared';
import { createSession, passwordProblem, usernameProblem } from './accounts.ts';
import { loadConfig } from './config.ts';
import { migrate, openDb, type Db } from './db.ts';
import { readDisk } from './disk.ts';
import { mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { forgetDbFailures, noteDbFailure, recentDbFailures } from './dbFailures.ts';
import { createApiServer, createApp } from './http.ts';
import { RateLimiter } from './rateLimit.ts';
import { listBackups } from './saves.ts';

let now = 1_800_000_000_000;
let db: Db;
let base = '';
let close: () => Promise<void>;

async function start(overrides: Record<string, string> = {}, database = openDb(':memory:')): Promise<void> {
  db = database;
  const config = loadConfig({ PB_BCRYPT_COST: '4', PB_IP_KEY: 'test-key', PB_ORIGINS: 'https://pocketbarrel.com', ...overrides });
  const server = createApiServer({ config, db, now: () => now });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  close = () => new Promise<void>((r) => server.close(() => r()));
}

const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
const auth = (token: string) => ({ authorization: `Bearer ${token}` });
const put = (token: string, text: string, known?: number | string) =>
  fetch(`${base}/api/save${typeof known === 'string' ? '?proof=' + known : known === undefined ? '' : `?base=${known}`}`, { method: 'PUT', headers: { ...auth(token), 'content-type': 'application/json' }, body: text });

async function register(name = 'Tester', pw = 'correct horse'): Promise<string> {
  const r = await post('/api/register', { username: name, password: pw, age13: true });
  expect(r.status).toBe(201);
  return ((await r.json()) as { token: string }).token;
}

const saveText = (savedAt: number, gold = 100): string => {
  const s = createNewPlayer(undefined, 0);
  return toSaveText({ ...s, player: { ...s.player, wallet: { ...s.player.wallet, gold } } }, savedAt);
};

beforeEach(async () => {
  now = 1_800_000_000_000;
  await start();
});
afterEach(async () => {
  await close();
  db.close();
});

describe('username and password rules', () => {
  it('usernames: 3 to 16, letters digits underscore, start with a letter, no reserved names', () => {
    expect(usernameProblem('Tester_1')).toBeNull();
    expect(usernameProblem('ab')).toBe('username_length');
    expect(usernameProblem('a'.repeat(17))).toBe('username_length');
    expect(usernameProblem('1abc')).toBe('username_chars');
    expect(usernameProblem('has space')).toBe('username_chars');
    expect(usernameProblem('Admin')).toBe('username_reserved');
    expect(usernameProblem(42)).toBe('username_type');
  });
  it('passwords: 8 to 72 bytes, not trivially common', () => {
    expect(passwordProblem('correct horse')).toBeNull();
    expect(passwordProblem('short')).toBe('password_short');
    expect(passwordProblem('x'.repeat(73))).toBe('password_long');
    expect(passwordProblem('aaaaaaaa')).toBe('password_common');
    expect(passwordProblem('Password')).toBe('password_common');
    expect(passwordProblem(null)).toBe('password_type');
  });
});

describe('rate limiter', () => {
  it('lets max hits through per window, then frees up; refused hits are not counted', () => {
    const l = new RateLimiter(2, 1000);
    expect(l.take('a', 0)).toBe(true);
    expect(l.take('a', 10)).toBe(true);
    expect(l.take('a', 20)).toBe(false);
    expect(l.take('b', 20)).toBe(true);
    expect(l.take('a', 1005)).toBe(true);
  });
  it('says how long until the next one', () => {
    const l = new RateLimiter(2, 1000);
    expect(l.waitMs('a', 0)).toBe(0);
    l.take('a', 0);
    expect(l.waitMs('a', 10)).toBe(0);
    l.take('a', 300);
    expect(l.waitMs('a', 400)).toBe(600);
    expect([l.take('a', 999), l.take('a', 1000), l.waitMs('a', 1000)]).toEqual([false, true, 300]);
  });
});

describe('register and login', () => {
  it('registers, stores only a hash, logs in, is case-insensitive on the name', async () => {
    const token = await register('Tester', 'correct horse');
    expect(token.length).toBeGreaterThan(30);
    const row = db.prepare('SELECT pw_hash, age_ok FROM accounts').get() as { pw_hash: string; age_ok: number };
    expect(row.pw_hash).toMatch(/^\$2[aby]\$/);
    expect(row.pw_hash).not.toContain('correct horse');
    expect(row.age_ok).toBe(1);
    const tokenRow = db.prepare('SELECT token_hash FROM sessions').get() as { token_hash: string };
    expect(tokenRow.token_hash).not.toBe(token); // only the sha256 is stored
    const ok = await post('/api/login', { username: 'tester', password: 'correct horse' });
    expect(ok.status).toBe(200);
    const bad = await post('/api/login', { username: 'Tester', password: 'wrong password' });
    expect(bad.status).toBe(401);
    const unknown = await post('/api/login', { username: 'Nobody', password: 'correct horse' });
    expect(unknown.status).toBe(401);
    expect(((await unknown.json()) as { error: string }).error).toBe('bad_login'); // the same answer as a wrong password
  });

  it('needs the 13+ confirmation, a good name and password; a name is taken once', async () => {
    expect((await post('/api/register', { username: 'Tester', password: 'correct horse', age13: false })).status).toBe(400);
    expect((await post('/api/register', { username: 'Tester', password: 'correct horse' })).status).toBe(400);
    expect((await post('/api/register', { username: 'T', password: 'correct horse', age13: true })).status).toBe(400);
    now += 3_600_001; // every attempt counts for the register limit (3 per hour per IP)
    expect((await post('/api/register', { username: 'Tester', password: 'short', age13: true })).status).toBe(400);
    await register('Tester');
    expect((await post('/api/register', { username: 'TESTER', password: 'correct horse', age13: true })).status).toBe(409);
  });

  it('rejects malformed bodies and oversize bodies', async () => {
    const bad = await fetch(`${base}/api/login`, { method: 'POST', body: '{not json' });
    expect(bad.status).toBe(400);
    const arr = await fetch(`${base}/api/login`, { method: 'POST', body: '[1]' });
    expect(arr.status).toBe(400);
    const big = await fetch(`${base}/api/login`, { method: 'POST', body: JSON.stringify({ username: 'x'.repeat(10_000), password: 'y' }) });
    expect(big.status).toBe(413);
  });

  it('limits registrations (3 per hour per IP) and logins (5 per minute per IP), and frees them later', async () => {
    for (let i = 0; i < 3; i++) await register(`User${i}`);
    expect((await post('/api/register', { username: 'User9', password: 'correct horse', age13: true })).status).toBe(429);
    now += 3_600_001;
    expect((await post('/api/register', { username: 'User9', password: 'correct horse', age13: true })).status).toBe(201);
    now += 60_001;
    for (let i = 0; i < 5; i++) expect((await post('/api/login', { username: 'User0', password: 'nope nope nope' })).status).toBe(401);
    expect((await post('/api/login', { username: 'User0', password: 'correct horse' })).status).toBe(429);
    now += 60_001;
    expect((await post('/api/login', { username: 'User0', password: 'correct horse' })).status).toBe(200);
  });

  it('sessions expire after the sliding window and logout ends one', async () => {
    const token = await register();
    expect((await fetch(`${base}/api/save/meta`, { headers: auth(token) })).status).toBe(404); // valid session, no save yet
    now += 29 * 86_400_000;
    expect((await fetch(`${base}/api/save/meta`, { headers: auth(token) })).status).toBe(404); // still valid, renewed
    now += 29 * 86_400_000;
    expect((await fetch(`${base}/api/save/meta`, { headers: auth(token) })).status).toBe(404); // the renewal kept it alive
    now += 31 * 86_400_000;
    expect((await fetch(`${base}/api/save/meta`, { headers: auth(token) })).status).toBe(401);
    const t2 = ((await (await post('/api/login', { username: 'Tester', password: 'correct horse' })).json()) as { token: string }).token;
    expect((await post('/api/logout', {}, auth(t2))).status).toBe(200);
    expect((await fetch(`${base}/api/save/meta`, { headers: auth(t2) })).status).toBe(401);
  });

  it('CORS: only the configured origin is echoed; the health check is open', async () => {
    const good = await fetch(`${base}/api/health`, { headers: { origin: 'https://pocketbarrel.com' } });
    expect(good.headers.get('access-control-allow-origin')).toBe('https://pocketbarrel.com');
    const evil = await fetch(`${base}/api/health`, { headers: { origin: 'https://evil.example' } });
    expect(evil.headers.get('access-control-allow-origin')).toBeNull();
    expect(await good.json()).toMatchObject({ ok: true, saveVersion: SAVE_VERSION });
  });
});

describe('cloud save', () => {
  const proofOf = async (response: Response) => {
    expect(response.status).toBe(200);
    const { proof } = await response.json() as { proof: string };
    expect(proof).toMatch(/^[a-f0-9]{32}\.[a-f0-9]{32}\.\d+$/);
    return proof;
  };
  async function twoDevices() {
    const a = await register();
    const login = await post('/api/login', { username: 'Tester', password: 'correct horse' });
    expect(login.status).toBe(200);
    const { token: b } = (await login.json()) as { token: string };
    expect(a).not.toBe(b);
    const { id } = db.prepare('SELECT id FROM accounts').get() as { id: number };
    const send = (token: string, text: string, known?: number | string) => {
      now += 2_100; // space requests beyond the account rate limit
      return put(token, text, known);
    };
    const read = async () => (await fetch(base + '/api/save', { headers: auth(a) })).json();
    return { a, b, id, send, read };
  }

  it('needs a session', async () => {
    expect((await fetch(`${base}/api/save`)).status).toBe(401);
    expect((await fetch(`${base}/api/save`, { method: 'PUT', body: saveText(now) })).status).toBe(401);
    expect((await fetch(`${base}/api/save`, { headers: auth('garbage') })).status).toBe(401);
  });

  it('stores a whole save and gives it back (round trip with its version)', async () => {
    const token = await register();
    const r = await put(token, saveText(now - 1000, 250));
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ revision: 1, version: SAVE_VERSION, savedAt: now - 1000 });
    const got = (await (await fetch(`${base}/api/save`, { headers: auth(token) })).json()) as { revision: number; save: { version: number; savedAt: number; state: { player: { wallet: { gold: number } } } } };
    expect(got.revision).toBe(1);
    expect(got.save.version).toBe(SAVE_VERSION);
    expect(got.save.state.player.wallet.gold).toBe(250);
    const meta = await (await fetch(`${base}/api/save/meta`, { headers: auth(token) })).json();
    expect(meta).toEqual({ revision: 1, alone: true, version: SAVE_VERSION, savedAt: now - 1000, base: true, proof: expect.any(String) });
  });

  it('the newest savedAt wins: an older upload is refused with the server meta, an equal or newer one is taken', async () => {
    const token = await register();
    now += 10_000;
    await put(token, saveText(now - 500, 300));
    now += 2_100;
    const old = await put(token, saveText(now - 5000, 111));
    expect(old.status).toBe(409);
    expect(await old.json()).toMatchObject({ error: 'newer_on_server', current: { savedAt: now - 2_100 - 500 } });
    now += 2_100;
    expect((await put(token, saveText(now - 100, 400))).status).toBe(200);
    const got = (await (await fetch(`${base}/api/save`, { headers: auth(token) })).json()) as { revision: number; save: { state: { player: { wallet: { gold: number } } } } };
    expect(got.revision).toBe(2);
    expect(got.save.state.player.wallet.gold).toBe(400);
  });

  it('27 DEC ?base=: an upload replaces only the save it knows; without it everything is as before', async () => {
    const token = await register();
    const send = (base: string, at: number) => {
      now += 2_100;
      return fetch(`${base_()}/api/save${base}`, { method: 'PUT', headers: { ...auth(token), 'content-type': 'application/json' }, body: saveText(at) });
    };
    const base_ = () => base;
    const t0 = now;
    expect((await send('?base=5', t0)).status).toBe(409); // it thinks there is one
    expect((await send('?base=0', t0)).status).toBe(200);
    const meta = await fetch(`${base}/api/save/meta`, { headers: auth(token) });
    expect(await meta.json()).toMatchObject({ savedAt: t0, base: true });
    expect((await send(`?base=${t0}`, t0 + 10)).status).toBe(200);
    const late = await send(`?base=${t0}`, t0 + 20); // another device was first
    expect(late.status).toBe(409);
    expect(await late.json()).toMatchObject({ error: 'newer_on_server', current: { savedAt: t0 + 10 } });
    expect((await send('?base=x', t0 + 30)).status).toBe(400);
    expect((await send('', t0 + 30)).status).toBe(200); // an older client
  });

  it('0f2f365aa client can autosave over a new client and still replace an equal timestamp without proof', async () => {
    const { a, b, send, read, id } = await twoDevices();
    const at = now;
    const proof = await proofOf(await send(a, saveText(at), 'empty'));
    // Replay the cached client's readMeta and pushIfAhead. It knows only base and savedAt.
    const response = await fetch(base + '/api/save/meta', { headers: auth(b) });
    expect(response.status).toBe(200);
    const meta = await response.json() as { base: boolean; savedAt: number };
    expect(meta).toMatchObject({ base: true, savedAt: at });
    expect((await send(b, saveText(at + 1), meta.savedAt)).status).toBe(200);
    const replacement = saveText(at + 1, 200);
    expect((await send(b, replacement, at + 1)).status).toBe(200);
    expect((await send(b, replacement)).status).toBe(200);
    expect((await send(a, saveText(at + 2), proof)).status).toBe(409);
    expect(await read()).toMatchObject({ revision: 4, save: JSON.parse(replacement) });
    expect(listBackups(db, id).map((s) => s.revision)).toEqual([3, 2, 1]);
  });

  it('reusing a deleted name never reuses its account identity or permits its proof', async () => {
    const first = await register();
    const old = await proofOf(await put(first, saveText(300), 'empty'));
    expect((await post('/api/account/delete', { password: 'correct horse' }, auth(first))).status).toBe(200);
    const next = await register();
    const empty = await fetch(base + '/api/save/meta', { headers: auth(next) });
    expect(empty.status).toBe(404);
    expect(await empty.json()).toEqual({ error: 'no_save' });
    const proof = await proofOf(await put(next, saveText(200), 'empty'));
    expect(proof.split('.')[0]).not.toBe(old.split('.')[0]);
    now += 2_100;
    expect((await put(next, saveText(400), old)).status).toBe(409);
    expect(await proofOf(await fetch(base + '/api/save/meta', { headers: auth(next) }))).toBe(proof);
  });

  it('zero is a save time, only empty means create', async () => {
    const { a, send, read } = await twoDevices();
    expect((await send(a, saveText(0), 'stale')).status).toBe(409);
    const proof = await proofOf(await send(a, saveText(0), 'empty'));
    expect((await send(a, saveText(10), 'empty')).status).toBe(409);
    const next = await proofOf(await send(a, saveText(10), proof));
    expect(next).not.toBe(proof);
    expect(next.split('.')[0]).toBe(proof.split('.')[0]);
    expect(await read()).toMatchObject({ revision: 2, savedAt: 10, proof: next });
  });

  it('697 #2: even with the current base, a different wardrobe at the same millisecond is a conflict', async () => {
    const { a, b, id, send, read } = await twoDevices();
    const at = now;
    const s = createNewPlayer(undefined, 0);
    const outfit = (piece: string) => toSaveText({ ...s, player: { ...s.player, wardrobe: { ...s.player.wardrobe, [piece]: 2 } } }, at);
    const first = outfit('gold_crown');
    expect((await send(a, first, 0)).status).toBe(200);
    const other = await send(b, outfit('cloak'), await proofOf(await fetch(base + '/api/save/meta', { headers: auth(b) })));
    expect(other.status).toBe(409);
    expect(await other.json()).toMatchObject({ error: 'newer_on_server', current: { revision: 1, savedAt: at } });
    expect(await read()).toMatchObject({ revision: 1, save: JSON.parse(first) });
    expect(listBackups(db, id)).toEqual([]);
  });

  it('697 #3: only the first device can advance a shared base, even if the other sends a later time', async () => {
    const { a, b, id, send, read } = await twoDevices();
    const at = now;
    const proof = await proofOf(await send(a, saveText(at)));
    const first = saveText(at + 1, 200);
    const next = await proofOf(await send(b, first, proof));
    const stale = saveText(at + 2, 300);
    const late = await send(a, stale, proof);
    expect(late.status).toBe(409);
    expect(await late.json()).toMatchObject({ error: 'newer_on_server', current: { revision: 2, savedAt: at + 1 } });
    expect(await read()).toMatchObject({ revision: 2, save: JSON.parse(first) });
    expect(listBackups(db, id).map((s) => s.savedAt)).toEqual([at]);
    expect((await send(b, saveText(at + 3, 201), next)).status).toBe(200);
  });

  it('772: `alone` only while registering was the only sign in ever, whoever signs out in whatever order', async () => {
    const meta = async (t: string) => await (await fetch(base + '/api/save/meta', { headers: auth(t) })).json() as { alone?: boolean };
    const login = async () => ((await (await post('/api/login', { username: 'Ann', password: 'correct horse' })).json()) as { token: string }).token;
    const a = await register('Ann');
    now += 5000;
    expect((await put(a, saveText(now - 1000))).status).toBe(200);
    expect((await meta(a)).alone).toBe(true);
    now += 5000;
    const b = await login();
    expect((await meta(a)).alone).toBeUndefined();
    // B saves and signs out: A is the only session left, older than the save, and still not its writer.
    expect((await put(b, saveText(now), now - 6000)).status).toBe(200);
    expect((await post('/api/logout', {}, auth(b))).status).toBe(200);
    expect((await meta(a)).alone).toBeUndefined();
    now += 5000;
    const c = await login();
    await post('/api/logout', {}, auth(a));
    expect((await meta(c)).alone).toBeUndefined();
  });
  it.each([0, -5000])('783: a second sign in is never `alone`, also with the clock standing still or set back (%i ms)', async (step) => {
    const alone = async (t: string) => (await (await fetch(base + '/api/save/meta', { headers: auth(t) })).json() as { alone?: boolean }).alone;
    const a = await register('Ann');
    expect((await put(a, saveText(now))).status).toBe(200);
    expect(await alone(a)).toBe(true);
    now += step;
    const b = ((await (await post('/api/login', { username: 'Ann', password: 'correct horse' })).json()) as { token: string }).token;
    expect([await alone(a), await alone(b)]).toEqual([undefined, undefined]);
    await post('/api/logout', {}, auth(b));
    expect(await alone(a)).toBeUndefined();
    // A third sign in at the registration's own time does not make it true again.
    const c = createSession(db, 1, 'ip', 30, now - step);
    await post('/api/logout', {}, auth(a));
    expect(await alone(c)).toBeUndefined();
  });
  it('exact retries with the original proof succeed without adding backups', async () => {
    const { a, b, id, send, read } = await twoDevices();
    const at = now;
    const first = saveText(at);
    const proof = await proofOf(await send(a, first, 'empty'));
    for (const retry of [await send(a, first, 'empty'), await send(b, first, proof)]) {
      expect(retry.status).toBe(200);
      expect(await retry.json()).toEqual({ revision: 1, version: SAVE_VERSION, savedAt: at, proof });
    }
    expect(await read()).toMatchObject({ revision: 1, save: JSON.parse(first) });
    expect(listBackups(db, id)).toEqual([]);
    expect((await send(a, saveText(at + 2, 222), proof)).status).toBe(200);
  });

  it('migration from 10 keeps saves and sessions writable by the 0f2f365aa server after rollback', async () => {
    const old = new Database(':memory:');
    old.pragma('foreign_keys = ON');
    migrate(old, 10);
    old.prepare("INSERT INTO accounts (id, username, pw_hash, created_at, age_ok, age_ok_at) VALUES (1, 'Old', 'h', 1, 1, 1)").run();
    const token = createSession(old, 1, 'ip', 30, now);
    const at = now;
    const existing = saveText(at);
    old.prepare('INSERT INTO saves (account_id, revision, version, saved_at, blob) VALUES (1, 7, ?, ?, ?)').run(SAVE_VERSION, at, gzipSync(existing));
    migrate(old);
    await close();
    db.close();
    await start({}, old);
    const next = saveText(at + 1, 200);
    expect(db.prepare("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name IN ('accounts', 'saves')").all()).toEqual([]);
    const read = await fetch(`${base}/api/save`, { headers: auth(token) });
    expect(await read.clone().json()).toMatchObject({ revision: 7, save: JSON.parse(existing) });
    now += 2_100;
    const proof = await proofOf(await put(token, next, await proofOf(read)));

    // Frozen SQL from 0f2f365aa server/src/saves.ts. A rollback must support both UPSERT paths.
    const cur = db.prepare('SELECT revision, version, saved_at AS savedAt, blob FROM saves WHERE account_id = ?').get(1) as { revision: number; version: number; savedAt: number; blob: Buffer };
    db.prepare('INSERT OR REPLACE INTO save_backups (account_id, revision, version, saved_at, blob) VALUES (?, ?, ?, ?, ?)').run(1, cur.revision, cur.version, cur.savedAt, cur.blob);
    const write = db.prepare('INSERT INTO saves (account_id, revision, version, saved_at, blob) VALUES (?, ?, ?, ?, ?) ON CONFLICT(account_id) DO UPDATE SET revision = excluded.revision, version = excluded.version, saved_at = excluded.saved_at, blob = excluded.blob');
    const rollback = saveText(at + 2, 201);
    write.run(1, cur.revision + 1, SAVE_VERSION, at + 2, gzipSync(rollback));
    db.prepare("INSERT INTO accounts (id, username, pw_hash, created_at, age_ok, age_ok_at) VALUES (2, 'New', 'h', 1, 1, 1)").run();
    write.run(2, 1, SAVE_VERSION, at, gzipSync(existing));
    const other = createSession(db, 2, 'ip', 30, now);
    const get = (t: string) => fetch(base + '/api/save', { headers: auth(t) });
    const first = await proofOf(await get(other));
    expect((await put(other, next, first)).status).toBe(200);

    // Re-upgrade sees the live server's replacement even though it never touched save_id.
    const replaced = await get(token);
    expect(await replaced.clone().json()).toMatchObject({ revision: 9, save: JSON.parse(rollback) });
    const current = await proofOf(replaced);
    expect(current).not.toBe(proof);
    now += 2_100;
    expect((await put(token, saveText(at + 3), proof)).status).toBe(409);
    now += 2_100;
    expect((await put(token, saveText(at + 3), current)).status).toBe(200);
    expect(listBackups(db, 1).map((s) => s.revision)).toEqual([9, 8, 7]);
  });

  it('keeps backups of replaced saves, at most the configured number', async () => {
    await close();
    db.close();
    await start({ PB_BACKUPS_KEPT: '3' });
    const token = await register();
    let proof = 'empty';
    for (let i = 0; i < 6; i++) {
      now += 2_100;
      proof = await proofOf(await put(token, saveText(now, 100 + i), proof));
    }
    const id = (db.prepare('SELECT id FROM accounts').get() as { id: number }).id;
    expect(listBackups(db, id).map((b) => b.revision)).toEqual([5, 4, 3]);
  });

  it('refuses bad saves and keeps the last good one', async () => {
    const token = await register();
    now += 5000;
    await put(token, saveText(now, 100));
    const tests: [string, number, string][] = [
      ['{broken', 422, 'bad_json'],
      [JSON.stringify({ hello: 1 }), 422, 'not_a_save'],
      [JSON.stringify({ version: SAVE_VERSION + 1, savedAt: now, state: {} }), 409, 'too_new'],
      [JSON.stringify({ version: SAVE_VERSION, savedAt: now, state: { nope: true } }), 422, 'invalid'],
    ];
    for (const [text, status, error] of tests) {
      now += 2_100;
      const r = await put(token, text);
      expect([r.status, ((await r.json()) as { error: string }).error]).toEqual([status, error]);
    }
    now += 2_100;
    const future = await put(token, saveText(now + 3_600_000));
    expect(((await future.json()) as { error: string }).error).toBe('bad_time');
    now += 2_100;
    const negative = await put(token, saveText(now, -5));
    expect(((await negative.json()) as { error: string }).error).toBe('bad_state');
    const meta = (await (await fetch(`${base}/api/save/meta`, { headers: auth(token) })).json()) as { revision: number };
    expect(meta.revision).toBe(1);
  });

  it('too_new (409) carries the server saveVersion', async () => {
    const token = await register();
    now += 5000;
    const r = await put(token, JSON.stringify({ version: SAVE_VERSION + 1, savedAt: now, state: {} }));
    expect(r.status).toBe(409);
    expect(await r.json()).toEqual({ error: 'too_new', saveVersion: SAVE_VERSION });
  });

  it('migrates nothing server-side but accepts an older version the shared reader can read; a version-1 file is too old', async () => {
    const token = await register();
    const old = JSON.stringify({ version: 1, savedAt: now, state: {} });
    const r = await put(token, old);
    expect(r.status).toBe(422);
  });

  it('limits uploads: one per 2 seconds per account and a size cap', async () => {
    const token = await register();
    const proof = await proofOf(await put(token, saveText(now)));
    expect((await put(token, saveText(now), proof)).status).toBe(429);
    now += 2_100;
    expect((await put(token, saveText(now), proof)).status).toBe(200);
    await close();
    db.close();
    await start({ PB_SAVE_MAX_BYTES: '1000' });
    const t2 = await register('Other');
    expect((await put(t2, saveText(now))).status).toBe(413);
  });

  it('every account has its own save', async () => {
    const a = await register('Alice');
    const b = await register('Bobby');
    await put(a, saveText(now, 111));
    expect((await fetch(`${base}/api/save`, { headers: auth(b) })).status).toBe(404);
  });
});

describe('D4: a disk that is almost full', () => {
  it('makes no new accounts; who has one logs in and saves as always; the log says it once an hour', async () => {
    let free = 600e6;
    const config = loadConfig({ PB_BCRYPT_COST: '4', PB_IP_KEY: 'k' });
    const server = createApiServer({ config, db, now: () => now, disk: () => ({ freeBytes: free, totalBytes: 40e9 }) });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const mine = base;
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const token = await register('Alice');
    free = 400e6;
    const no = await post('/api/register', { username: 'Bobby', password: 'correct horse', age13: true });
    expect([no.status, await no.json()]).toEqual([503, { error: 'server_full' }]);
    expect((await post('/api/login', { username: 'Alice', password: 'correct horse' })).status).toBe(200);
    expect((await put(token, saveText(now))).status).toBe(200);
    await new Promise<void>((r) => server.close(() => r()));
    base = mine;
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const app = createApp({ config, db, now: () => now, disk: () => ({ freeBytes: free, totalBytes: 40e9 }) });
    app.sweep();
    app.sweep();
    expect(warn.mock.calls).toEqual([['disk: 99% used, 400 MB free']]);
    warn.mockRestore();
    expect(readDisk(':memory:')).toBeNull();
    expect(readDisk('no/such/folder/pb.sqlite')).toBeNull();
    expect(readDisk('package.json')!.freeBytes).toBeGreaterThan(0);
  });
});

describe('health says when saves are at risk', () => {
  it('disk, failed writes and the age of the backup, in words only; 503 only for ?strict=1', async () => {
    let free = 600e6;
    const dir = mkdtempSync(join(tmpdir(), 'pb-health-'));
    const config = loadConfig({ PB_IP_KEY: 'k', PB_BACKUP_DIR: dir });
    const server = createApiServer({ config, db, now: () => now, disk: () => ({ freeBytes: free, totalBytes: 40e9 }) });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const at = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/health`;
    const ask = async (): Promise<unknown[]> => {
      const strict = await fetch(`${at}?strict=1`);
      return [(await fetch(at)).status, strict.status, ((await strict.json()) as { storage: unknown }).storage];
    };
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    forgetDbFailures();
    expect(await ask()).toEqual([200, 503, { disk: 'ok', writes: 'ok', backup: 'old' }]); // no backup yet
    writeFileSync(join(dir, '.last-good'), '3 3');
    expect(await ask()).toEqual([200, 200, { disk: 'ok', writes: 'ok', backup: 'ok' }]);
    const old = Date.now() / 1000 - 27 * 3600;
    utimesSync(join(dir, '.last-good'), old, old);
    free = 400e6;
    expect(await ask()).toEqual([200, 503, { disk: 'low', writes: 'ok', backup: 'old' }]);
    // The write of every sweep finds a database that takes nothing.
    db.pragma('query_only = ON');
    createApp({ config, db, now: () => now, disk: () => null }).sweep();
    db.pragma('query_only = OFF');
    expect(await ask()).toEqual([200, 503, { disk: 'low', writes: 'failing', backup: 'old' }]);
    expect(recentDbFailures(Date.now() + 16 * 60_000)).toEqual([]); // over after a quarter of an hour
    const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 6.5 * 3_600_000);
    expect((await ask())[2]).toMatchObject({ writes: 'failed' }); // the 6-hourly watch still sees it
    clock.mockRestore();
    forgetDbFailures();
    for (const code of ['SQLITE_CONSTRAINT_UNIQUE', 'SQLITE_ERROR', 'EPIPE', 5]) noteDbFailure({ code });
    noteDbFailure(null);
    expect(recentDbFailures()).toEqual([]);
    noteDbFailure({ code: 'SQLITE_FULL' });
    expect(recentDbFailures()).toHaveLength(1);
    forgetDbFailures();
    err.mockRestore();
    await new Promise<void>((r) => server.close(() => r()));
    rmSync(dir, { recursive: true, force: true });
  });
});
