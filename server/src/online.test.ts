// S0 ONLINE TEST HARNESS: migration 6, runtime flags (a table row beats the env), the tester gate, the invite word, /api/health flags.
import Database from 'better-sqlite3';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { buildId, loadConfig } from './config.ts';
import { migrate, openDb, SCHEMA_VERSION, type Db } from './db.ts';
import { flagsOn, isOn, listFlags, setFlag } from './flags.ts';
import { createApiServer } from './http.ts';
import { isTester, listTesters, setTester } from './testers.ts';

let db: Db;
let base = '';
let close: (() => Promise<void>) | null = null;

async function start(env: Record<string, string> = {}): Promise<void> {
  db = openDb(':memory:');
  const config = loadConfig({ PB_BCRYPT_COST: '4', PB_IP_KEY: 'test-key', PB_ORIGINS: 'https://pocketbarrel.com', ...env });
  const server = createApiServer({ config, db, now: () => 1_800_000_000_000 });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  close = () => new Promise<void>((r) => server.close(() => r()));
}
afterEach(async () => {
  await close?.();
  close = null;
});

const post = (path: string, body: unknown, token?: string) =>
  fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
const get = (path: string, token?: string) => fetch(base + path, token ? { headers: { authorization: `Bearer ${token}` } } : {});

describe('migration 6 (tester + server_flags)', () => {
  it('a version 5 database keeps its accounts; nobody is a tester; no flag rows', () => {
    const d = new Database(':memory:');
    d.pragma('foreign_keys = ON');
    migrate(d, 5);
    d.prepare("INSERT INTO accounts (username, pw_hash, created_at, age_ok, age_ok_at) VALUES ('Old', 'h', 1, 1, 1)").run();
    migrate(d);
    expect(SCHEMA_VERSION).toBeGreaterThanOrEqual(6); // 7 = open use + chat (moderation.test.ts)
    expect(d.prepare("SELECT username, tester FROM accounts WHERE username = 'Old'").get()).toEqual({ username: 'Old', tester: 0 });
    expect(d.prepare('SELECT COUNT(*) AS n FROM server_flags').get()).toEqual({ n: 0 });
  });
});

describe('server flags', () => {
  const env = { PB_WS: true, PB_PRESENCE: false, PB_CHAT: false, PB_POUCH: false, PB_TRADE: false, PB_WATCH: false, PB_GIFTS: false, PB_DOORS: false, PB_BIGCATCH: false, PB_PARK: false, PB_NEWCOMERS: false };
  it('every flag is off by default (no env)', () => {
    expect(Object.values(loadConfig({}).flagEnv).every((v) => v === false)).toBe(true);
    expect(loadConfig({ PB_WS: '1' }).flagEnv.PB_WS).toBe(true);
  });
  it('the env decides without a row; a table OFF beats env ON; a table ON works too; env drops the row', () => {
    const d = openDb(':memory:');
    expect(isOn(d, env, 'PB_WS')).toBe(true);
    setFlag(d, 'PB_WS', false, 'test', 1);
    expect(isOn(d, env, 'PB_WS')).toBe(false);
    setFlag(d, 'PB_PRESENCE', true, 'test', 2);
    expect(isOn(d, env, 'PB_PRESENCE')).toBe(true);
    expect(flagsOn(d, env)).toEqual(['PB_PRESENCE']);
    expect(listFlags(d, env).find((f) => f.name === 'PB_WS')).toEqual({ name: 'PB_WS', on: false, env: true, table: false });
    setFlag(d, 'PB_WS', null, 'test', 3);
    expect(isOn(d, env, 'PB_WS')).toBe(true);
  });
  it('/api/health lists the names of the flags that are on, nothing more', async () => {
    await start({ PB_WS: '1' });
    expect(((await (await get('/api/health')).json()) as { flags: string[] }).flags).toEqual(['PB_WS']);
    setFlag(db, 'PB_WS', false, 'test', 1);
    expect(((await (await get('/api/health')).json()) as { flags: string[] }).flags).toEqual([]);
  });
});

describe('U2 build id on /api/health', () => {
  it('shows the commit the server runs, and nothing that is not a commit id', async () => {
    expect(loadConfig({}).build).toBe('');
    expect(loadConfig({ PB_BUILD: ' 82168b2a ' }).build).toBe('82168b2a');
    for (const bad of ['main', '82168b2a; rm -rf /', 'ABCDEF12', '123', 'f'.repeat(41)]) expect(loadConfig({ PB_BUILD: bad }).build).toBe('');
    expect([buildId('82168b2a\n', 'abcdef12'), buildId('82168b2a', ''), buildId('', 'abcdef12'), buildId('', undefined)]).toEqual(['82168b2a', '82168b2a', 'abcdef12', '']);
    await start({ PB_BUILD: '82168b2a' });
    expect(((await (await get('/api/health')).json()) as { build: string }).build).toBe('82168b2a');
  });
});

describe('the invite word', () => {
  it('with PB_INVITE set, registering needs the word (403 bad_invite); without it nothing changes', async () => {
    await start({ PB_INVITE: 'lantern-oak' });
    const body = { username: 'Tilda', password: 'correct horse', age13: true };
    expect((await post('/api/register', body)).status).toBe(403);
    // ONLINE S1 client: health says a word is needed (the register form shows its field), never the word itself.
    const health = JSON.stringify(await (await get('/api/health')).json());
    expect(JSON.parse(health).invite).toBe(true);
    expect(health).not.toContain('lantern');
    expect(await (await post('/api/register', { ...body, invite: 'wrong' })).json()).toEqual({ error: 'bad_invite' });
    expect((await post('/api/register', { ...body, invite: ' lantern-oak ' })).status).toBe(201);
    await close?.();
    await start();
    expect(((await (await get('/api/health')).json()) as { invite: boolean }).invite).toBe(false);
    expect((await post('/api/register', body)).status).toBe(201);
  });
  it('a short invite word refuses the start (config problem)', async () => {
    const { configProblems } = await import('./config.ts');
    expect(configProblems({ PB_INVITE: 'abc' }).some((p) => p.includes('PB_INVITE'))).toBe(true);
    expect(configProblems({ PB_INVITE: 'lantern-oak' }).some((p) => p.includes('PB_INVITE'))).toBe(false);
  });
});

describe('the tester gate', () => {
  it('adminCli tester sets the flag; guests and unknown names are refused', () => {
    const d = openDb(':memory:');
    d.prepare("INSERT INTO accounts (username, pw_hash, created_at, age_ok, age_ok_at) VALUES ('Tilda', 'h', 1, 1, 1)").run();
    d.prepare("INSERT INTO accounts (username, pw_hash, created_at, age_ok, age_ok_at, is_guest) VALUES ('guest:abc', '!', 1, 0, 0, 1)").run();
    expect(isTester(d, 1)).toBe(false);
    expect(setTester(d, 'Tilda', true)).toEqual({ ok: true });
    expect(isTester(d, 1)).toBe(true);
    expect(setTester(d, 'guest:abc', true)).toEqual({ ok: false, error: 'no_such_user' });
    expect(setTester(d, 'nobody', true)).toEqual({ ok: false, error: 'no_such_user' });
    expect(listTesters(d)).toEqual(['Tilda']);
    expect(setTester(d, 'Tilda', false)).toEqual({ ok: true });
    expect(isTester(d, 1)).toBe(false);
  });
  it('/api/online/status: 401 without a session, 403 not_tester, 200 for a tester', async () => {
    await start({ PB_PRESENCE: '1' });
    expect((await get('/api/online/status')).status).toBe(401);
    const token = ((await (await post('/api/register', { username: 'Tilda', password: 'correct horse', age13: true })).json()) as { token: string }).token;
    const r1 = await get('/api/online/status', token);
    expect(r1.status).toBe(403);
    expect(await r1.json()).toEqual({ error: 'not_tester' });
    setTester(db, 'Tilda', true);
    const r2 = await get('/api/online/status', token);
    expect(r2.status).toBe(200);
    expect(await r2.json()).toEqual({ tester: true, flags: ['PB_PRESENCE'], publicName: null });
  });
  it('PB_OPEN=1: a new account is in without the tester flag', async () => {
    await start({ PB_OPEN: '1' });
    const token = ((await (await post('/api/register', { username: 'Tilda', password: 'correct horse', age13: true })).json()) as { token: string }).token;
    expect((await get('/api/online/status', token)).status).toBe(200);
  });
});
