// Audit 27 Dec, tests 43: the server limits and privacy rules that had no test (gift box full: gifts.test.ts; login per name: safety.test.ts).
import { LIVE_MSG_MAX_BYTES, LIVE_MUTES_MAX } from '@pixel-hotel/shared';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import WebSocket from 'ws';
import { loadConfig } from './config.ts';
import { openDb, type Db } from './db.ts';
import { createApiServer } from './http.ts';
import { loadMutes, setMute } from './moderation.ts';

const ORIGIN = 'https://pocketbarrel.com';
let now = 1_800_000_000_000;
let db: Db;
let port = 0;
let close: (() => Promise<void>) | null = null;

async function start(env: Record<string, string> = {}): Promise<void> {
  now = 1_800_000_000_000;
  db = openDb(':memory:');
  const server = createApiServer({ config: loadConfig({ PB_BCRYPT_COST: '4', PB_IP_KEY: 'k', PB_TRUST_PROXY: '1', PB_ORIGINS: ORIGIN, ...env }), db, now: () => now });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  port = (server.address() as AddressInfo).port;
  close = () => new Promise<void>((r) => server.close(() => r()));
}
afterEach(async () => {
  await close?.();
  close = null;
  db.close();
});

const call = (path: string, ip: string, body?: unknown, token?: string): Promise<Response> =>
  fetch(`http://127.0.0.1:${port}${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'x-forwarded-for': ip, ...(token ? { authorization: `Bearer ${token}` } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
const register = async (name: string, ip: string): Promise<string> =>
  ((await (await call('/api/register', ip, { username: name, password: 'correct horse', age13: true })).json()) as { token: string }).token;

describe('HTTP limits', () => {
  it('a busy server: more password checks at once than PB_AUTH_BUSY_MAX get 429, and the next one goes again', async () => {
    await start({ PB_AUTH_BUSY_MAX: '1', PB_BCRYPT_COST: '10' });
    const tries = await Promise.all([1, 2, 3, 4, 5].map((i) => call('/api/login', `10.0.0.${i}`, { username: `Nobody${i}`, password: 'wrong one' })));
    const codes = tries.map((r) => r.status);
    expect(codes).toContain(401);
    expect(codes).toContain(429);
    expect((await call('/api/login', '10.0.0.9', { username: 'Nobody', password: 'wrong one' })).status).toBe(401);
  });

  it('50 requests per 10 s per address; others and the next 10 s go on', async () => {
    await start();
    for (let i = 0; i < 50; i++) expect((await call('/api/health', '10.0.0.1')).status).toBe(200);
    expect((await call('/api/health', '10.0.0.1')).status).toBe(429);
    expect((await call('/api/health', '10.0.0.2')).status).toBe(200);
    now += 10_000;
    expect((await call('/api/health', '10.0.0.1')).status).toBe(200);
  });

  it('30 gift requests a minute per account, whatever address they come from', async () => {
    await start({ PB_GIFTS: '1' });
    const token = await register('Alice', '10.0.0.1');
    for (let i = 0; i < 30; i++) expect((await call('/api/gifts', `10.0.1.${i}`, undefined, token)).status).toBe(200);
    expect((await call('/api/gifts', '10.0.2.1', undefined, token)).status).toBe(429);
    now += 60_000;
    expect((await call('/api/gifts', '10.0.2.1', undefined, token)).status).toBe(200);
  });
});

describe('answers and stored data', () => {
  it('a server error tells nothing about the inside; answers are never cached or sniffed', async () => {
    await start();
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const prepare = vi.spyOn(db, 'prepare').mockImplementation(() => {
      throw new Error('SQLITE secret /var/lib/x');
    });
    const r = await call('/api/health', '10.0.0.1');
    prepare.mockRestore();
    log.mockRestore();
    expect([r.status, await r.json()]).toEqual([500, { error: 'server_error' }]);
    expect([r.headers.get('cache-control'), r.headers.get('x-content-type-options')]).toEqual(['no-store', 'nosniff']);
  });

  it('no table holds an IP address', async () => {
    await start();
    await register('Alice', '203.0.113.77');
    await call('/api/login', '203.0.113.78', { username: 'Alice', password: 'correct horse' });
    const tables = (db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[]).map((t) => t.name);
    const all = JSON.stringify(tables.map((t) => db.prepare(`SELECT * FROM ${t}`).all()));
    expect(all).toContain('Alice');
    expect(all).not.toContain('203.0.113');
  });

  it('the mute list is capped', async () => {
    await start();
    const add = db.prepare("INSERT INTO accounts (username, pw_hash, created_at, age_ok, age_ok_at) VALUES (?, 'h', 1, 1, 1)");
    const ids = Array.from({ length: LIVE_MUTES_MAX + 2 }, (_, i) => Number(add.run(`User${i}`).lastInsertRowid));
    const [me, ...others] = ids;
    expect(others.map((id) => setMute(db, me!, id, true, now)).filter(Boolean)).toHaveLength(LIVE_MUTES_MAX);
    expect(setMute(db, me!, others[0]!, false, now)).toBe(true);
    expect(setMute(db, me!, others.at(-1)!, true, now)).toBe(true);
    expect(loadMutes(db, me!).size).toBe(LIVE_MUTES_MAX);
  });
});

describe('live socket limits', () => {
  /** The close code, or the HTTP status of a refused upgrade; `ws` when it opened. */
  const open = (ip: string): Promise<WebSocket | number> =>
    new Promise((resolve) => {
      const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, { origin: ORIGIN, headers: { 'x-forwarded-for': ip } });
      ws.on('unexpected-response', (_q, res) => {
        resolve(res.statusCode ?? 0);
        res.resume();
      });
      ws.on('error', () => {});
      ws.on('open', () => resolve(ws));
    });

  it('new sockets per address per minute', async () => {
    await start({ PB_WS: '1', PB_WS_UPGRADES_PER_MIN: '2', PB_WS_PER_IP: '100' });
    expect(await open('10.0.0.1')).toBeInstanceOf(WebSocket);
    expect(await open('10.0.0.1')).toBeInstanceOf(WebSocket);
    expect(await open('10.0.0.1')).toBe(429);
    expect(await open('10.0.0.2')).toBeInstanceOf(WebSocket);
    now += 60_000;
    expect(await open('10.0.0.1')).toBeInstanceOf(WebSocket);
  });

  it('a message over LIVE_MSG_MAX_BYTES closes the socket', async () => {
    await start({ PB_WS: '1' });
    const ws = (await open('10.0.0.1')) as WebSocket;
    const code = new Promise<number>((r) => ws.on('close', r));
    ws.send('x'.repeat(LIVE_MSG_MAX_BYTES + 1));
    expect(await code).toBe(1009);
  });
});
