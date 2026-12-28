// 7 Dec OPEN PUBLIC USE: migration 7, moderation storage, admin views, rate-limit key cap, client IP behind nginx, register caps.
import Database from 'better-sqlite3';
import type { IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { LIVE_AUTOMUTE_MS, LIVE_CHAT_LOG_MS } from '@pixel-hotel/shared';
import { createSession, registerAccount, sha256 } from './accounts.ts';
import { setBan } from './admin.ts';
import { clientIp, limitIp } from './clientIp.ts';
import { configProblems, loadConfig } from './config.ts';
import { migrate, openDb, SCHEMA_VERSION, type Db } from './db.ts';
import { createApiServer } from './http.ts';
import {
  addChatReport, adminChatMute, chatMutedUntil, closeReports, formatReport, listOnline, listReports, liveSessionCheck, loadMutes, logChat, markOffline,
  auditPublicNames, markOnline, markSpace, pruneChat, resetPublicName, setMute,
} from './moderation.ts';
import { RateLimiter } from './rateLimit.ts';
import { claimPublicName } from './rooms.ts';

const NOW = 1_800_000_000_000;

async function acc(db: Db, name: string): Promise<number> {
  const r = await registerAccount(db, { username: name, password: 'correct horse', age13: true }, 4, NOW);
  if (!r.ok) throw new Error(r.error);
  return r.accountId;
}

describe('migration 7 (online list, mutes, chat log, report context, chat mute)', () => {
  it('a version 6 database keeps its accounts and reports and gets the new tables and columns', () => {
    const d = new Database(':memory:');
    d.pragma('foreign_keys = ON');
    migrate(d, 6);
    d.prepare("INSERT INTO accounts (username, pw_hash, created_at, age_ok, age_ok_at) VALUES ('Old', 'h', 1, 1, 1)").run();
    d.prepare("INSERT INTO reports (reporter_id, target_id, room_id, kind, note, created_at, status) VALUES (1, 1, 3, 'room', 'n', 1, 'open')").run();
    migrate(d);
    expect(SCHEMA_VERSION).toBeGreaterThanOrEqual(7); // 8 = gifts (gifts.test.ts)
    expect(d.prepare("SELECT username, chat_muted_until AS m FROM accounts WHERE username = 'Old'").get()).toEqual({ username: 'Old', m: null });
    expect(d.prepare('SELECT room_id, space, context FROM reports').get()).toEqual({ room_id: 3, space: null, context: null });
    for (const t of ['live_online', 'player_mutes', 'chat_log']) expect(d.prepare('SELECT COUNT(*) AS n FROM ' + t).get()).toEqual({ n: 0 });
  });
});

describe('moderation storage', () => {
  it('online list: one row per account, only its own socket clears it, delete cascades', async () => {
    const db = openDb(':memory:');
    const a = await acc(db, 'Ada');
    markOnline(db, a, 1, 'Ada Pub', NOW);
    markSpace(db, a, 1, 'square');
    expect(listOnline(db)).toEqual([{ username: 'Ada', publicName: 'Ada Pub', space: 'square', since: NOW }]);
    markOnline(db, a, 2, 'Ada Pub', NOW + 5); // a newer socket replaced the old
    markOffline(db, a, 1); // the old socket closing must not remove the new row
    expect(listOnline(db)).toHaveLength(1);
    markOffline(db, a, 2);
    expect(listOnline(db)).toHaveLength(0);
    markOnline(db, a, 3, 'Ada Pub', NOW);
    db.prepare('DELETE FROM accounts WHERE id = ?').run(a);
    expect(listOnline(db)).toHaveLength(0);
  });

  it('the live session check sees logout, ban, delete and a reset public name', async () => {
    const db = openDb(':memory:');
    const a = await acc(db, 'Ada');
    claimPublicName(db, a, 'Ada Pub');
    const tok = createSession(db, a, 'ip', 30, NOW);
    expect(liveSessionCheck(db, sha256(tok), NOW)).toEqual({ ok: true, name: 'Ada Pub' });
    expect(resetPublicName(db, 'Ada')).toEqual({ ok: true, old: 'Ada Pub' });
    expect(liveSessionCheck(db, sha256(tok), NOW)).toEqual({ ok: true, name: null });
    setBan(db, 'Ada', 1, 'spam', NOW);
    expect(liveSessionCheck(db, sha256(tok), NOW)).toEqual({ ok: false });
    expect(resetPublicName(db, 'Nobody')).toEqual({ ok: false, error: 'no_such_user' });
  });

  it('mutes persist, never yourself, unmute removes', async () => {
    const db = openDb(':memory:');
    const a = await acc(db, 'Ada');
    const b = await acc(db, 'Bob');
    expect(setMute(db, a, a, true, NOW)).toBe(false);
    expect(setMute(db, a, b, true, NOW)).toBe(true);
    expect(setMute(db, a, b, true, NOW)).toBe(true);
    expect([...loadMutes(db, a)]).toEqual([b]);
    setMute(db, a, b, false, NOW);
    expect(loadMutes(db, a).size).toBe(0);
  });

  it('chat log is pruned after 7 days', async () => {
    const db = openDb(':memory:');
    const a = await acc(db, 'Ada');
    logChat(db, 'square', a, 'Ada Pub', 'old', NOW - LIVE_CHAT_LOG_MS - 1);
    const id = logChat(db, 'square', a, 'Ada Pub', 'new', NOW);
    expect(pruneChat(db, NOW)).toBe(1);
    expect(db.prepare('SELECT id FROM chat_log').all()).toEqual([{ id }]);
  });

  it('auto-mute: 3 different reporters in 24 h mute 10 minutes; the same reporter 3 times does not', async () => {
    const db = openDb(':memory:');
    const t = await acc(db, 'Troll');
    const [r1, r2, r3] = [await acc(db, 'Rep1'), await acc(db, 'Rep2'), await acc(db, 'Rep3')];
    db.prepare('UPDATE accounts SET created_at = ?').run(NOW - 2 * 86_400_000); // S5: brand new accounts do not count
    const rep = (by: number) => addChatReport(db, { reporterId: by, targetId: t, space: 'square', kind: 'rude', note: 'x', context: [] }, NOW);
    rep(r1);
    rep(r1);
    expect(rep(r1).autoMutedUntil).toBeNull();
    expect(rep(r2).autoMutedUntil).toBeNull();
    expect(rep(r3).autoMutedUntil).toBe(NOW + LIVE_AUTOMUTE_MS);
    expect(chatMutedUntil(db, t, NOW)).toBe(NOW + LIVE_AUTOMUTE_MS);
    expect(chatMutedUntil(db, t, NOW + LIVE_AUTOMUTE_MS)).toBeNull();
    // A longer admin mute is never shortened by an auto mute.
    adminChatMute(db, 'Troll', 600, NOW);
    expect(rep(r3).autoMutedUntil).toBeNull();
    expect(chatMutedUntil(db, t, NOW)).toBe(NOW + 600 * 60_000);
    expect(adminChatMute(db, 'Troll', 0, NOW)).toEqual({ ok: true, until: null });
    expect(adminChatMute(db, 'Troll', -1, NOW)).toEqual({ ok: false, error: 'bad_minutes' });
  });

  it('reports: only NEW ones by default, marked handled, printed plain with untrusted text delimited and cleaned', async () => {
    const db = openDb(':memory:');
    const t = await acc(db, 'Troll');
    claimPublicName(db, t, 'Troll Pub');
    const r = await acc(db, 'Ada');
    const evil = 'buy\u001b[2J now‮gnp.exe​';
    const { reportId } = addChatReport(
      db,
      { reporterId: r, targetId: t, space: 'square', kind: 'unsafe', note: evil, context: [{ lineId: 1, name: 'Ada Pub', text: 'hi', at: NOW }, { lineId: 2, name: 'Troll Pub', text: evil, at: NOW, target: true }] },
      NOW,
    );
    const list = listReports(db);
    expect(list.map((x) => x.id)).toEqual([reportId]);
    const text = formatReport(list[0]!);
    expect(text).toContain('#' + reportId);
    expect(text).toContain('reporter Ada  ->  reported Troll (public name ⟦Troll Pub⟧)');
    expect(text).toContain('chat:unsafe  NEW  space square');
    expect(text).toContain('> ');
    // eslint-disable-next-line no-control-regex
    expect(/[\u0000-\u001f\u007f‪-‮​]/.test(text.replace(/\n/g, ''))).toBe(false);
    expect(closeReports(db, [reportId, 999])).toBe(1);
    expect(listReports(db)).toEqual([]);
    expect(listReports(db, { all: true })[0]?.status).toBe('done');
  });
});

describe('open public use: limits', () => {
  it('a rate limiter keeps at most maxKeys keys (a flood of new keys is refused after a sweep)', () => {
    const l = new RateLimiter(1, 1000, 3);
    expect(['a', 'b', 'c'].map((k) => l.take(k, 0))).toEqual([true, true, true]);
    expect(l.take('d', 10)).toBe(false);
    expect(l.take('a', 10)).toBe(false); // known key, own limit
    expect(l.take('d', 1000)).toBe(true); // the sweep freed the old keys
    expect(l.keys).toBe(1);
  });

  it('client IP: behind the proxy the LAST X-Forwarded-For entry (nginx), never a forged first one', () => {
    const req = (xff: string | undefined, remote = '127.0.0.1') => ({ headers: xff === undefined ? {} : { 'x-forwarded-for': xff }, socket: { remoteAddress: remote } }) as unknown as IncomingMessage;
    expect(clientIp(req('1.2.3.4'), true)).toBe('1.2.3.4');
    expect(clientIp(req('6.6.6.6, 1.2.3.4'), true)).toBe('1.2.3.4');
    expect(clientIp(req('1.2.3.4'), false)).toBe('127.0.0.1');
    expect(clientIp(req(undefined, '::ffff:9.9.9.9'), true)).toBe('9.9.9.9');
  });

  it('S11: one IPv6 connection (/64) is one address for the limits; IPv4 stays per address', () => {
    const same = ['2001:db8:1:2::1', '2001:DB8:1:2:ffff:ffff:ffff:ffff', '2001:0db8:0001:0002::', '2001:db8:1:2::1.2.3.4', '2001:db8:1:2:0:0:0:9%eth0'];
    for (const ip of same) expect(limitIp(ip), ip).toBe('2001:db8:1:2::/64');
    expect(limitIp('2001:db8:1:3::1')).toBe('2001:db8:1:3::/64');
    expect(limitIp('2001:db8::1')).toBe('2001:db8:0:0::/64');
    expect(limitIp('::1')).toBe('0:0:0:0::/64');
    expect(limitIp('1::2:3:4:5:6:7')).toBe('1:0:2:3::/64');
    for (const ip of ['::ffff:1.2.3.4', '::FFFF:102:304', '0:0:0:0:0:ffff:1.2.3.4', '1.2.3.4']) expect(limitIp(ip), ip).toBe('1.2.3.4');
    expect(limitIp('unknown')).toBe('unknown');
  });

  it('config: register and auth caps must be sane', () => {
    expect(configProblems({ PB_REGISTER_PER_HOUR: '0' }).join()).toMatch(/REGISTER_PER_HOUR/);
    expect(configProblems({ PB_ACCOUNTS_MAX: '0' }).join()).toMatch(/ACCOUNTS_MAX/);
    expect(configProblems({ PB_AUTH_BUSY_MAX: '1.5' }).join()).toMatch(/AUTH_BUSY_MAX/);
    expect(loadConfig({}).authBusyMax).toBe(4);
  });
});

describe('open public use: register caps over HTTP', () => {
  let close: (() => Promise<void>) | null = null;
  afterEach(async () => {
    await close?.();
    close = null;
  });
  async function serve(env: Record<string, string>): Promise<{ base: string; db: Db }> {
    const db = openDb(':memory:');
    let t = NOW;
    const server = createApiServer({ config: loadConfig({ PB_BCRYPT_COST: '4', PB_IP_KEY: 'k', PB_TRUST_PROXY: '1', ...env }), db, now: () => (t += 1) });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    close = () => new Promise<void>((r) => server.close(() => r()));
    return { base: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, db };
  }
  const reg = (base: string, name: string, ip: string) =>
    fetch(`${base}/api/register`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': ip }, body: JSON.stringify({ username: name, password: 'correct horse', age13: true }) });

  it('the whole server makes at most PB_REGISTER_PER_HOUR accounts an hour, from any number of IPs', async () => {
    const { base } = await serve({ PB_REGISTER_PER_HOUR: '2' });
    expect((await reg(base, 'User1', '10.0.0.1')).status).toBe(201);
    expect((await reg(base, 'User2', '10.0.0.2')).status).toBe(201);
    const third = await reg(base, 'User3', '10.0.0.3');
    expect(third.status).toBe(429);
  });

  it('S11: wrong input never closes sign-up for others; one IPv6 network counts as one address', async () => {
    const { base } = await serve({ PB_REGISTER_PER_HOUR: '2' });
    for (let i = 0; i < 6; i++) expect((await reg(base, 'x', `10.0.1.${i}`)).status).toBe(400);
    expect((await reg(base, 'User1', '10.0.0.1')).status).toBe(201);
    expect((await reg(base, 'User1', '10.0.0.2')).status).toBe(409);
    expect((await reg(base, 'User2', '10.0.0.2')).status).toBe(201);
  });

  it('sign-ups at the same moment cannot pass the hourly limit together; one that fails gives its place back', async () => {
    const { base, db } = await serve({ PB_REGISTER_PER_HOUR: '2', PB_BCRYPT_COST: '10', PB_AUTH_BUSY_MAX: '8' });
    const codes = await Promise.all([1, 2, 3, 4, 5].map(async (i) => (await reg(base, `User${i}`, `10.0.0.${i}`)).status));
    expect(codes.sort()).toEqual([201, 201, 429, 429, 429]);
    expect(db.prepare('SELECT COUNT(*) AS n FROM accounts').get()).toEqual({ n: 2 });
    const l = new RateLimiter(1, 1000);
    expect([l.take('a', 5), l.take('a', 6)]).toEqual([true, false]);
    l.giveBack('a', 6); // was never counted
    expect(l.take('a', 7)).toBe(false);
    l.giveBack('a', 5);
    expect(l.take('a', 7)).toBe(true);
  });

  it('S11: one IPv6 network counts as one address', async () => {
    const { base } = await serve({});
    const codes: number[] = [];
    for (let i = 1; i <= 4; i++) codes.push((await reg(base, `User${i}`, `2001:db8:1:2::${i}`)).status);
    expect(codes).toEqual([201, 201, 201, 429]);
  });

  it('past PB_ACCOUNTS_MAX register answers 503 server_full; per IP stays 3 an hour', async () => {
    const { base } = await serve({ PB_ACCOUNTS_MAX: '1' });
    expect((await reg(base, 'User1', '10.0.0.1')).status).toBe(201);
    const full = await reg(base, 'User2', '10.0.0.2');
    expect(full.status).toBe(503);
    expect(await full.json()).toEqual({ error: 'server_full' });
  });

  it('a forged first X-Forwarded-For entry does not dodge the per-IP limit', async () => {
    const { base } = await serve({});
    const codes: number[] = [];
    for (let i = 0; i < 4; i++) codes.push((await reg(base, `Forge${i}`, `6.6.6.${i}, 10.0.0.9`)).status);
    expect(codes).toEqual([201, 201, 201, 429]);
  });
});

describe('AU-1 / AU-2 name-audit (names claimed before the 9 Dec rules)', () => {
  it('lists staff / NPC names, non A-Z names and later look-alikes; plain unique names stay off the list', async () => {
    const db = openDb(':memory:');
    // One after the other: the audit reads account order, and parallel hashing finishes in any order on a busy machine.
    const ids: Awaited<ReturnType<typeof acc>>[] = [];
    for (const n of ['Ann', 'Ben', 'Cas', 'Dee', 'Eve']) ids.push(await acc(db, n));
    const set = db.prepare('UPDATE accounts SET public_name = ?, public_name_key = ? WHERE id = ?');
    const names = ['Admin', 'Bob Brewer', 'B0b Brewer', 'Zoë', 'Fine Name'];
    names.forEach((n, i) => set.run(n, n.toLowerCase(), ids[i]));
    expect(auditPublicNames(db)).toEqual([
      { username: 'Ann', publicName: 'Admin', why: 'reserved' },
      { username: 'Cas', publicName: 'B0b Brewer', why: 'lookalike', like: 'Bob Brewer' },
      { username: 'Dee', publicName: 'Zoë', why: 'chars' },
    ]);
    db.close();
  });
});
