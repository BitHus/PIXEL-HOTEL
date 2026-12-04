import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { API_PATHS, createNewPlayer, toSaveText } from '@pixel-hotel/shared';
import { deleteOwnAccount } from './accountDelete.ts';
import { checkLogin, createSession, registerAccount } from './accounts.ts';
import { loadConfig } from './config.ts';
import { openDb, type Db } from './db.ts';
import { createApiServer } from './http.ts';

const count = (db: Db, table: string, where = '1 = 1'): number => (db.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE ${where}`).get() as { n: number }).n;

async function account(db: Db, name: string, pw = 'long-enough-pw'): Promise<number> {
  const r = await registerAccount(db, { username: name, password: pw, age13: true }, 4, 1000);
  if (!r.ok) throw new Error(r.error);
  return r.accountId;
}

/** Everything an account can own, in every table, plus rows of a second account that must survive. */
async function fill(db: Db): Promise<{ gone: number; stays: number }> {
  const gone = await account(db, 'Gone');
  const stays = await account(db, 'Stays');
  for (const id of [gone, stays]) {
    createSession(db, id, 'ip', 30, 1000);
    createSession(db, id, 'ip2', 30, 1001);
    db.prepare('INSERT INTO saves (account_id, revision, version, saved_at, blob) VALUES (?, 2, 1, 0, ?)').run(id, Buffer.from('x'));
    db.prepare('INSERT INTO save_backups (account_id, revision, version, saved_at, blob) VALUES (?, 1, 1, 0, ?)').run(id, Buffer.from('x'));
    db.prepare("INSERT INTO room_shares (account_id, room_id, visibility, code, title, kind, owner_name, stars, view, shared_at, updated_at) VALUES (?, 1, 'open', ?, 'My room', 'hotel', 'n', 1, ?, 0, 0)").run(id, `CODE${id}`, Buffer.from('v'));
    db.prepare('UPDATE accounts SET public_name = ?, public_name_key = ? WHERE id = ?').run(`Name ${id}`, `name ${id}`, id);
  }
  db.prepare('INSERT INTO visit_blocks (owner_id, blocked_id, created_at) VALUES (?, ?, 0), (?, ?, 0)').run(gone, stays, stays, gone);
  const report = db.prepare("INSERT INTO reports (reporter_id, target_id, room_id, kind, note, created_at, status) VALUES (?, ?, 1, 'room', ?, 0, 'new')");
  report.run(gone, stays, 'by the deleted one');
  report.run(stays, gone, 'about the deleted one');
  return { gone, stays };
}

describe('deleteOwnAccount (the rule)', () => {
  it('a wrong, empty, non-text or too long password deletes nothing', async () => {
    const db = openDb(':memory:');
    const { gone } = await fill(db);
    for (const pw of ['wrong-password', '', undefined, 42, null, { a: 1 }, 'x'.repeat(73), 'long-enough-pw ']) expect(await deleteOwnAccount(db, gone, pw)).toEqual({ ok: false, error: 'bad_password' });
    expect(count(db, 'accounts')).toBe(2);
    expect(count(db, 'sessions')).toBe(4);
    expect(count(db, 'saves')).toBe(2);
    db.close();
  });

  it('the right password removes the account and everything tied to it, and nothing of anyone else', async () => {
    const db = openDb(':memory:');
    const { gone, stays } = await fill(db);
    expect(await deleteOwnAccount(db, gone, 'long-enough-pw')).toEqual({ ok: true });
    expect(count(db, 'accounts', `id = ${gone}`)).toBe(0);
    for (const t of ['sessions', 'saves', 'save_backups', 'room_shares']) {
      expect(count(db, t, `account_id = ${gone}`)).toBe(0);
      expect(count(db, t, `account_id = ${stays}`)).toBeGreaterThan(0);
    }
    // Blocks in both directions go (the deleted one blocked, and was blocked).
    expect(count(db, 'visit_blocks')).toBe(0);
    // Reports keep their row for moderation, with no account on the deleted side (as the admin delete-user does).
    expect(db.prepare('SELECT reporter_id AS r, target_id AS t, note FROM reports ORDER BY id').all()).toEqual([
      { r: null, t: stays, note: 'by the deleted one' },
      { r: stays, t: null, note: 'about the deleted one' },
    ]);
    // The other account is whole; the name and the public name are free again.
    expect((await checkLogin(db, 'Stays', 'long-enough-pw', 4)).ok).toBe(true);
    expect((await checkLogin(db, 'Gone', 'long-enough-pw', 4)).ok).toBe(false);
    expect(count(db, 'accounts', `public_name_key = 'name ${gone}'`)).toBe(0);
    expect((await registerAccount(db, { username: 'Gone', password: 'another-long-pw', age13: true }, 4, 2000)).ok).toBe(true);
    db.close();
  });

  it('an account that is already gone answers no_such_user', async () => {
    const db = openDb(':memory:');
    const { gone } = await fill(db);
    expect(await deleteOwnAccount(db, gone, 'long-enough-pw')).toEqual({ ok: true });
    expect(await deleteOwnAccount(db, gone, 'long-enough-pw')).toEqual({ ok: false, error: 'no_such_user' });
    expect(await deleteOwnAccount(db, 9999, 'long-enough-pw')).toEqual({ ok: false, error: 'no_such_user' });
    db.close();
  });
});

describe('HTTP POST /api/account/delete', () => {
  let now = 1_800_000_000_000;
  let db: Db;
  let base = '';
  let close: () => Promise<void>;
  beforeEach(async () => {
    now = 1_800_000_000_000;
    db = openDb(':memory:');
    const config = loadConfig({ PB_BCRYPT_COST: '4', PB_IP_KEY: 'test-key', PB_ORIGINS: 'https://pocketbarrel.com' });
    const server = createApiServer({ config, db, now: () => now });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    close = () => new Promise<void>((r) => server.close(() => r()));
  });
  afterEach(async () => {
    await close();
    db.close();
  });

  const post = (path: string, body: unknown, token?: string) =>
    fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: typeof body === 'string' ? body : JSON.stringify(body) });
  const enter = async (path: string, name: string, pw: string): Promise<string> => ((await (await post(path, { username: name, password: pw, age13: true })).json()) as { token: string }).token;
  const del = (token: string | undefined, body: unknown) => post(API_PATHS.accountDelete, body, token);
  const errorOf = async (r: Response): Promise<unknown> => ((await r.json()) as { error?: unknown }).error;

  it('needs a session', async () => {
    const r = await del(undefined, { password: 'correct horse' });
    expect(r.status).toBe(401);
    expect((await del('not-a-token', { password: 'correct horse' })).status).toBe(401);
  });

  it('a wrong password answers 403 bad_password, deletes nothing and keeps the session', async () => {
    const token = await enter('/api/register', 'Tester', 'correct horse');
    const r = await del(token, { password: 'wrong horse!' });
    expect(r.status).toBe(403);
    expect(await errorOf(r)).toBe('bad_password');
    expect(await errorOf(await del(token, {}))).toBe('bad_password');
    expect((await del(token, 'not json')).status).toBe(400);
    expect(count(db, 'accounts')).toBe(1);
    expect((await fetch(`${base}/api/rooms/mine`, { headers: { authorization: `Bearer ${token}` } })).status).toBe(200);
  });

  it('the right password deletes the account, its save and every session; the token and the login stop working', async () => {
    const token = await enter('/api/register', 'Tester', 'correct horse');
    const other = await enter('/api/login', 'Tester', 'correct horse'); // a second device
    const bystander = await enter('/api/register', 'Bystander', 'correct horse');
    const put = await fetch(`${base}/api/save`, { method: 'PUT', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: toSaveText(createNewPlayer(undefined, 0), now - 1000) });
    expect(put.status).toBe(200);
    const r = await del(token, { password: 'correct horse' });
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true });
    expect(count(db, 'accounts')).toBe(1);
    expect(count(db, 'saves')).toBe(0);
    expect(count(db, 'sessions')).toBe(1); // only the bystander's
    for (const t of [token, other]) expect((await fetch(`${base}/api/save/meta`, { headers: { authorization: `Bearer ${t}` } })).status).toBe(401);
    expect((await fetch(`${base}/api/save/meta`, { headers: { authorization: `Bearer ${bystander}` } })).status).toBe(404); // signed in, no save yet
    expect((await post('/api/login', { username: 'Tester', password: 'correct horse' })).status).toBe(401);
    expect((await del(token, { password: 'correct horse' })).status).toBe(401);
  });

  it('the session decides who is deleted: a username in the body is ignored', async () => {
    const token = await enter('/api/register', 'Tester', 'correct horse');
    await enter('/api/register', 'Victim', 'correct horse');
    expect((await del(token, { password: 'correct horse', username: 'Victim', accountId: 2 })).status).toBe(200);
    expect(db.prepare('SELECT username FROM accounts').all()).toEqual([{ username: 'Victim' }]);
  });

  it('is throttled like login: 5 tries a minute per IP, wrong or right', async () => {
    const token = await enter('/api/register', 'Tester', 'correct horse');
    for (let i = 0; i < 5; i++) expect((await del(token, { password: 'wrong horse!' })).status).toBe(403);
    const r = await del(token, { password: 'correct horse' });
    expect(r.status).toBe(429);
    expect(count(db, 'accounts')).toBe(1);
    now += 61_000;
    expect((await del(token, { password: 'correct horse' })).status).toBe(200);
  });

  it('and 10 tries an hour per account, from any address', async () => {
    const token = await enter('/api/register', 'Tester', 'correct horse');
    for (let i = 0; i < 10; i++) {
      expect((await del(token, { password: 'wrong horse!' })).status).toBe(403);
      if (i % 5 === 4) now += 61_000; // past the per-IP minute
    }
    expect((await del(token, { password: 'correct horse' })).status).toBe(429);
    now += 3_600_000;
    expect((await del(token, { password: 'correct horse' })).status).toBe(200);
  });

  it('a banned account has no session, so it cannot use this route (the e-mail path of privacy.html stays)', async () => {
    const token = await enter('/api/register', 'Tester', 'correct horse');
    db.prepare('UPDATE accounts SET banned_until = ? WHERE username = ?').run(now + 86_400_000, 'Tester');
    expect((await del(token, { password: 'correct horse' })).status).toBe(401);
    expect(count(db, 'accounts')).toBe(1);
  });
});
