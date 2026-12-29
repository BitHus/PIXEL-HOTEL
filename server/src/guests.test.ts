import type { AddressInfo } from 'node:net';
import Database from 'better-sqlite3';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { API_PATHS, GUEST_PATHS, createNewPlayer, deviceSecretFromBytes, formatRecoveryCode, normalizeRecoveryCode, toSaveText } from '@pixel-hotel/shared';
import { authenticate, checkLogin, createSession, LAST_SEEN_STEP_MS, registerAccount, sha256 } from './accounts.ts';
import { setPassword } from './admin.ts';
import { configProblems, loadConfig } from './config.ts';
import { migrate, openDb, SCHEMA_VERSION, type Db } from './db.ts';
import { cleanupGuests, countGuests, createGuest, deleteGuestOwn, expiredGuests, guestByDevice, recoverAccount, upgradeGuest } from './guests.ts';
import { createApiServer } from './http.ts';
import { getSaveMeta, getSave, listBackups, putSave } from './saves.ts';

const DAY = 86_400_000;
const NOW = 1_800_000_000_000;
const secret = (n: number): string => deviceSecretFromBytes(Array.from({ length: 32 }, (_, i) => (i * 7 + n * 13) & 255)) as string;
const count = (db: Db, table: string, where = '1 = 1'): number => (db.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE ${where}`).get() as { n: number }).n;
const OPTS = { needAge: false, max: 100 };
const guest = (db: Db, n: number, at = NOW): number => {
  const r = createGuest(db, { device: secret(n), age13: undefined }, OPTS, at);
  if (!r.ok) throw new Error(r.error);
  return r.accountId;
};
const saveText = (at: number): string => toSaveText(createNewPlayer(undefined, 0), at);

describe('migration 5 (guest accounts)', () => {
  it('a database at version 4 keeps its accounts, saves and sessions; old rows are not guests', () => {
    const db = new Database(':memory:');
    db.pragma('foreign_keys = ON');
    migrate(db, 4);
    db.prepare("INSERT INTO accounts (username, pw_hash, created_at, age_ok, age_ok_at, last_login, public_name, public_name_key) VALUES ('Old', 'h', 5, 1, 5, 6, 'Old One', 'old one')").run();
    db.prepare("INSERT INTO sessions (token_hash, account_id, created_at, expires_at, ip_hash) VALUES ('t', 1, 0, 9, 'ip')").run();
    db.prepare('INSERT INTO saves (account_id, revision, version, saved_at, blob) VALUES (1, 3, 1, 7, ?)').run(Buffer.from('x'));
    migrate(db);
    expect((db.prepare('SELECT v FROM schema_version').get() as { v: number }).v).toBe(SCHEMA_VERSION);
    expect(SCHEMA_VERSION).toBeGreaterThanOrEqual(5);
    expect(db.prepare("SELECT username, pw_hash, public_name, is_guest, device_hash, last_seen, recovery_hash, upgraded_at FROM accounts WHERE username = 'Old'").get()).toEqual({
      username: 'Old', pw_hash: 'h', public_name: 'Old One', is_guest: 0, device_hash: null, last_seen: null, recovery_hash: null, upgraded_at: null,
    });
    expect(count(db, 'sessions')).toBe(1);
    expect(db.prepare('SELECT revision, saved_at FROM saves').get()).toEqual({ revision: 3, saved_at: 7 });
    // The new unique index: one device secret = one guest.
    const ins = db.prepare("INSERT INTO accounts (username, pw_hash, created_at, age_ok, age_ok_at, is_guest, device_hash) VALUES (?, '!', 0, 0, 0, 1, 'same')");
    ins.run('guest:a');
    expect(() => ins.run('guest:b')).toThrow();
    migrate(db); // running again changes nothing
    expect(count(db, 'accounts')).toBe(2);
    db.close();
  });
});

describe('guest rows', () => {
  let db: Db;
  beforeEach(() => {
    db = openDb(':memory:');
  });
  afterEach(() => db.close());

  it('a guest is an account row with a hidden id, no password and only the HASH of the device secret', () => {
    const id = guest(db, 1);
    const row = db.prepare('SELECT * FROM accounts WHERE id = ?').get(id) as Record<string, unknown>;
    expect(row.username).toMatch(/^guest:[0-9a-f]{16}$/);
    expect(row).toMatchObject({ pw_hash: '!', is_guest: 1, age_ok: 0, age_ok_at: 0, device_hash: sha256(secret(1)), last_seen: NOW, recovery_hash: null });
    expect(JSON.stringify(row)).not.toContain(secret(1));
    expect(countGuests(db)).toBe(1);
  });

  it('the same secret again is the same guest (a lost answer never makes a second one); another secret is another guest', () => {
    const a = guest(db, 1);
    expect(createGuest(db, { device: secret(1), age13: true }, OPTS, NOW + 5)).toEqual({ ok: true, accountId: a, created: false });
    expect(guest(db, 2)).not.toBe(a);
    expect(guestByDevice(db, secret(1), NOW)).toBe(a);
    expect(guestByDevice(db, secret(3), NOW)).toBeNull();
    for (const bad of [undefined, 5, '', 'short', `${secret(1)}x`]) {
      expect(guestByDevice(db, bad, NOW)).toBeNull();
      expect(createGuest(db, { device: bad, age13: true }, OPTS, NOW)).toEqual({ ok: false, error: 'bad_device' });
    }
  });

  it('the 13+ line at first start: no tick, no guest; the tick is recorded', () => {
    const need = { needAge: true, max: 100 };
    for (const age of [undefined, false, 'true', 1]) expect(createGuest(db, { device: secret(1), age13: age }, need, NOW)).toEqual({ ok: false, error: 'age_required' });
    expect(count(db, 'accounts')).toBe(0);
    const r = createGuest(db, { device: secret(1), age13: true }, need, NOW);
    expect(r.ok).toBe(true);
    expect(db.prepare('SELECT age_ok, age_ok_at FROM accounts').get()).toEqual({ age_ok: 1, age_ok_at: NOW });
  });

  it('no new guest past the cap; an existing one still signs in', () => {
    const cap = { needAge: false, max: 2 };
    const a = guest(db, 1);
    guest(db, 2);
    expect(createGuest(db, { device: secret(3), age13: true }, cap, NOW)).toEqual({ ok: false, error: 'guests_full' });
    expect(createGuest(db, { device: secret(1), age13: true }, cap, NOW)).toEqual({ ok: true, accountId: a, created: false });
  });

  it('nobody logs in to a guest by name, and the admin cannot give it a password', async () => {
    const id = guest(db, 1);
    const hidden = (db.prepare('SELECT username FROM accounts WHERE id = ?').get(id) as { username: string }).username;
    for (const pw of ['!', '', 'long-enough-pw']) expect((await checkLogin(db, hidden, pw, 4, NOW)).ok).toBe(false);
    expect(await setPassword(db, hidden, 'long-enough-pw', 4)).toEqual({ ok: false, error: 'no_such_user' });
    expect((await registerAccount(db, { username: hidden, password: 'long-enough-pw', age13: true }, 4, NOW)).ok).toBe(false);
  });

  it('a session knows it is a guest; last_seen moves in hourly steps', () => {
    const id = guest(db, 1);
    const token = createSession(db, id, 'ip', 30, NOW);
    expect(authenticate(db, token, 30, NOW + 10)).toMatchObject({ accountId: id, guest: true });
    const seen = (): number => (db.prepare('SELECT last_seen AS s FROM accounts WHERE id = ?').get(id) as { s: number }).s;
    expect(seen()).toBe(NOW);
    authenticate(db, token, 30, NOW + LAST_SEEN_STEP_MS - 1);
    expect(seen()).toBe(NOW);
    authenticate(db, token, 30, NOW + LAST_SEEN_STEP_MS);
    expect(seen()).toBe(NOW + LAST_SEEN_STEP_MS);
  });
});

describe('upgrade: the SAME account gets a name and a password', () => {
  let db: Db;
  beforeEach(() => {
    db = openDb(':memory:');
  });
  afterEach(() => db.close());
  const good = { username: 'Mira', password: 'long-enough-pw', age13: true };

  it('keeps the id, the save, its backups and the session; kills the device secret; answers a code stored only as a hash', async () => {
    const id = guest(db, 1);
    const token = createSession(db, id, 'ip', 30, NOW);
    expect(putSave(db, id, saveText(NOW - 2000), NOW, 2).ok).toBe(true);
    expect(putSave(db, id, saveText(NOW - 1000), NOW, 2, true, getSaveMeta(db, id)!.proof).ok).toBe(true);
    const before = getSave(db, id)?.text;
    const r = await upgradeGuest(db, id, good, 4, NOW + 50);
    if (!r.ok) throw new Error(r.error);
    expect(r.username).toBe('Mira');
    expect(normalizeRecoveryCode(r.recoveryCode)).toBe(r.recoveryCode);
    const row = db.prepare('SELECT * FROM accounts WHERE id = ?').get(id) as Record<string, unknown>;
    expect(row).toMatchObject({ username: 'Mira', is_guest: 0, device_hash: null, age_ok: 1, age_ok_at: NOW + 50, upgraded_at: NOW + 50, recovery_hash: sha256(r.recoveryCode) });
    expect(JSON.stringify(row)).not.toContain(r.recoveryCode);
    expect(count(db, 'accounts')).toBe(1);
    expect(getSave(db, id)?.text).toBe(before);
    expect(listBackups(db, id)).toHaveLength(1);
    expect(authenticate(db, token, 30, NOW + 60)).toMatchObject({ accountId: id, username: 'Mira', guest: false });
    expect(await checkLogin(db, 'Mira', 'long-enough-pw', 4, NOW + 60)).toMatchObject({ ok: true, accountId: id });
    expect(guestByDevice(db, secret(1), NOW + 60)).toBeNull();
    expect(countGuests(db)).toBe(0);
  });

  it('a 13+ tick given at first start keeps its own time', async () => {
    const r = createGuest(db, { device: secret(1), age13: true }, { needAge: true, max: 9 }, NOW);
    if (!r.ok) throw new Error(r.error);
    expect((await upgradeGuest(db, r.accountId, good, 4, NOW + DAY)).ok).toBe(true);
    expect(db.prepare('SELECT age_ok, age_ok_at FROM accounts').get()).toEqual({ age_ok: 1, age_ok_at: NOW });
  });

  it('refuses without the 13+ tick, with a bad or taken name, a weak password, and for a real account; nothing changes', async () => {
    const id = guest(db, 1);
    const real = await registerAccount(db, { username: 'Taken', password: 'long-enough-pw', age13: true }, 4, NOW);
    const up = (over: object, who = id) => upgradeGuest(db, who, { ...good, ...over }, 4, NOW);
    expect(await up({ age13: false })).toEqual({ ok: false, error: 'age_required' });
    expect(await up({ age13: 'yes' })).toEqual({ ok: false, error: 'age_required' });
    expect(await up({ username: 'x' })).toEqual({ ok: false, error: 'username_length' });
    expect(await up({ username: 'guest:abc' })).toEqual({ ok: false, error: 'username_chars' });
    expect(await up({ username: 'admin' })).toEqual({ ok: false, error: 'username_reserved' });
    expect(await up({ username: 'taken' })).toEqual({ ok: false, error: 'username_taken' });
    expect(await up({ password: 'short' })).toEqual({ ok: false, error: 'password_short' });
    expect(await up({}, (real as { accountId: number }).accountId)).toEqual({ ok: false, error: 'not_guest' });
    expect(await up({}, 999)).toEqual({ ok: false, error: 'not_guest' });
    expect(db.prepare('SELECT is_guest, device_hash FROM accounts WHERE id = ?').get(id)).toEqual({ is_guest: 1, device_hash: sha256(secret(1)) });
  });

  it('two upgrades of one guest at once: one wins', async () => {
    const id = guest(db, 1);
    const [a, b] = await Promise.all([upgradeGuest(db, id, good, 4, NOW), upgradeGuest(db, id, { ...good, username: 'Other' }, 4, NOW)]);
    expect([a.ok, b.ok].filter(Boolean)).toHaveLength(1);
    expect(count(db, 'accounts')).toBe(1);
  });
});

describe('recovery code', () => {
  let db: Db;
  let id = 0;
  let code = '';
  beforeEach(async () => {
    db = openDb(':memory:');
    id = guest(db, 1);
    const r = await upgradeGuest(db, id, { username: 'Mira', password: 'long-enough-pw', age13: true }, 4, NOW);
    if (!r.ok) throw new Error(r.error);
    code = r.recoveryCode;
  });
  afterEach(() => db.close());

  it('sets a new password once, ends every session, and answers a new code', async () => {
    const old = createSession(db, id, 'ip', 30, NOW);
    const r = await recoverAccount(db, { username: 'mira', code: formatRecoveryCode(code).toLowerCase(), password: 'a-brand-new-pw' }, 4, NOW);
    if (!r.ok) throw new Error(r.error);
    expect(r).toMatchObject({ accountId: id, username: 'Mira' });
    expect(r.recoveryCode).not.toBe(code);
    expect(authenticate(db, old, 30, NOW)).toBeNull();
    expect((await checkLogin(db, 'Mira', 'long-enough-pw', 4, NOW)).ok).toBe(false);
    expect((await checkLogin(db, 'Mira', 'a-brand-new-pw', 4, NOW)).ok).toBe(true);
    // The used code is gone; the new one works.
    expect(await recoverAccount(db, { username: 'Mira', code, password: 'yet-another-pw' }, 4, NOW)).toEqual({ ok: false, error: 'bad_recovery' });
    expect((await recoverAccount(db, { username: 'Mira', code: r.recoveryCode, password: 'yet-another-pw' }, 4, NOW)).ok).toBe(true);
  });

  it('one answer for a wrong code, an unknown name, a guest, an account without a code and nonsense', async () => {
    await registerAccount(db, { username: 'NoCode', password: 'long-enough-pw', age13: true }, 4, NOW);
    const g = guest(db, 2);
    const hidden = (db.prepare('SELECT username FROM accounts WHERE id = ?').get(g) as { username: string }).username;
    const wrong = code.startsWith('A') ? `B${code.slice(1)}` : `A${code.slice(1)}`;
    for (const [username, c] of [['Mira', wrong], ['Nobody', code], [hidden, code], ['NoCode', code], ['NoCode', ''], ['Mira', undefined], [42, code], ['Mira', 'x'.repeat(500)]] as const) {
      expect(await recoverAccount(db, { username, code: c, password: 'a-brand-new-pw' }, 4, NOW)).toEqual({ ok: false, error: 'bad_recovery' });
    }
    expect(await recoverAccount(db, { username: 'Mira', code, password: 'short' }, 4, NOW)).toEqual({ ok: false, error: 'password_short' });
    expect((await checkLogin(db, 'Mira', 'long-enough-pw', 4, NOW)).ok).toBe(true);
  });

  it('a banned account keeps its ban and its code', async () => {
    db.prepare('UPDATE accounts SET banned_until = ? WHERE id = ?').run(NOW + DAY, id);
    expect(await recoverAccount(db, { username: 'Mira', code, password: 'a-brand-new-pw' }, 4, NOW)).toEqual({ ok: false, error: 'banned' });
    expect((await recoverAccount(db, { username: 'Mira', code, password: 'a-brand-new-pw' }, 4, NOW + 2 * DAY)).ok).toBe(true);
  });
});

describe('guest delete and cleanup', () => {
  let db: Db;
  beforeEach(() => {
    db = openDb(':memory:');
  });
  afterEach(() => db.close());

  it('a guest deletes itself with the device secret; a wrong secret deletes nothing', () => {
    const a = guest(db, 1);
    const b = guest(db, 2);
    createSession(db, a, 'ip', 30, NOW);
    putSave(db, a, saveText(NOW - 1000), NOW, 2);
    for (const bad of [secret(2), undefined, '', 'x']) expect(deleteGuestOwn(db, a, bad)).toEqual({ ok: false, error: 'bad_device' });
    expect(count(db, 'accounts')).toBe(2);
    expect(deleteGuestOwn(db, a, secret(1))).toEqual({ ok: true });
    expect(count(db, 'accounts', `id = ${a}`) + count(db, 'sessions') + count(db, 'saves')).toBe(0);
    expect(count(db, 'accounts', `id = ${b}`)).toBe(1);
    expect(deleteGuestOwn(db, a, secret(1))).toEqual({ ok: false, error: 'no_such_user' });
  });

  it('the cleanup removes only guests without play for N days, with session, save and backups; never an account', async () => {
    const old = guest(db, 1, NOW - 61 * DAY);
    const active = guest(db, 2, NOW - 61 * DAY);
    const young = guest(db, 3, NOW - 59 * DAY);
    const upgraded = guest(db, 4, NOW - 400 * DAY);
    expect((await upgradeGuest(db, upgraded, { username: 'Kept', password: 'long-enough-pw', age13: true }, 4, NOW - 399 * DAY)).ok).toBe(true);
    const reg = await registerAccount(db, { username: 'Reg', password: 'long-enough-pw', age13: true }, 4, NOW - 400 * DAY);
    for (const id of [old, active, young, upgraded]) {
      putSave(db, id, saveText(NOW - 500 * DAY), NOW - 400 * DAY, 2);
      putSave(db, id, saveText(NOW - 499 * DAY), NOW - 400 * DAY, 2, true, getSaveMeta(db, id)!.proof);
    }
    const oldToken = createSession(db, old, 'ip', 400, NOW - 61 * DAY);
    const token = createSession(db, active, 'ip', 400, NOW - 61 * DAY);
    expect(authenticate(db, token, 400, NOW - DAY)).not.toBeNull(); // played yesterday
    expect(expiredGuests(db, NOW, 60).map((g) => g.id)).toEqual([old]);
    expect(cleanupGuests(db, NOW, 0)).toBe(0);
    expect(cleanupGuests(db, NOW, Number.NaN)).toBe(0);
    expect(cleanupGuests(db, NOW, 60)).toBe(1);
    expect(count(db, 'accounts', `id = ${old}`) + count(db, 'saves', `account_id = ${old}`) + count(db, 'save_backups', `account_id = ${old}`)).toBe(0);
    expect(authenticate(db, oldToken, 400, NOW)).toBeNull();
    for (const id of [active, young, upgraded]) expect(count(db, 'saves', `account_id = ${id}`)).toBe(1);
    expect(count(db, 'accounts')).toBe(4);
    expect(reg.ok).toBe(true);
    expect(cleanupGuests(db, NOW, 60)).toBe(0);
    expect(cleanupGuests(db, NOW, 30)).toBe(1); // a shorter N takes the 59-day one too
  });
});

describe('device secret encoding', () => {
  it('the shared pure encoder equals node base64url for random bytes', () => {
    for (let n = 0; n < 50; n++) {
      const bytes = Array.from({ length: 32 }, (_, i) => (i * 131 + n * 97 + ((i * n) % 7) * 31) & 255);
      expect(deviceSecretFromBytes(bytes)).toBe(Buffer.from(bytes).toString('base64url'));
    }
  });
});

describe('config', () => {
  it('guests are off by default; limits are checked', () => {
    expect(loadConfig({})).toMatchObject({ guestAccounts: false, guestAgeAtStart: true, guestInactiveDays: 60, guestBackupsKept: 2, guestMax: 20_000 });
    expect(loadConfig({ PB_GUEST_ACCOUNTS: '1', PB_GUEST_AGE_AT_START: '0', PB_GUEST_INACTIVE_DAYS: '30' })).toMatchObject({ guestAccounts: true, guestAgeAtStart: false, guestInactiveDays: 30 });
    expect(configProblems({ PB_GUEST_INACTIVE_DAYS: '0' }).join()).toMatch(/GUEST_INACTIVE_DAYS/);
    expect(configProblems({ PB_GUEST_BACKUPS_KEPT: '0' }).join()).toMatch(/GUEST_BACKUPS_KEPT/);
    expect(configProblems({ PB_GUEST_MAX: '-1' }).join()).toMatch(/GUEST_MAX/);
  });
});

describe('HTTP guest endpoints', () => {
  let now = NOW;
  let db: Db;
  let base = '';
  let close: () => Promise<void> = async () => {};
  async function start(env: Record<string, string>): Promise<void> {
    now = NOW;
    db = openDb(':memory:');
    const config = loadConfig({ PB_BCRYPT_COST: '4', PB_IP_KEY: 'test-key', PB_ORIGINS: 'https://pocketbarrel.com', ...env });
    const server = createApiServer({ config, db, now: () => now });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    close = () => new Promise<void>((r) => server.close(() => r()));
  }
  afterEach(async () => {
    await close();
    db.close();
  });
  const call = (method: string, path: string, body?: unknown, token?: string) =>
    fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) });
  const post = (path: string, body: unknown, token?: string) => call('POST', path, body, token);
  const json = async (r: Response): Promise<Record<string, unknown>> => (await r.json()) as Record<string, unknown>;
  const ON = { PB_GUEST_ACCOUNTS: '1', PB_GUEST_AGE_AT_START: '0' };

  it('flag off (the default): every guest endpoint is unknown and nothing is made', async () => {
    await start({});
    expect((await post(GUEST_PATHS.guest, { device: secret(1), age13: true })).status).toBe(401); // falls through to "needs a session", like any unknown path
    expect((await post(GUEST_PATHS.guestSession, { device: secret(1) })).status).toBe(401);
    expect((await post(GUEST_PATHS.recover, { username: 'a', code: 'b', password: 'c' })).status).toBe(401);
    const reg = await json(await post(API_PATHS.register, { username: 'Tester', password: 'correct horse', age13: true }));
    const up = await post(GUEST_PATHS.guestUpgrade, { username: 'Other', password: 'correct horse', age13: true }, reg.token as string);
    expect(up.status).toBe(404);
    expect(count(db, 'accounts')).toBe(1);
  });

  it('the whole path: guest, save, new session by the secret, upgrade, the old password-less ways are shut, recover', async () => {
    await start(ON);
    const made = await post(GUEST_PATHS.guest, { device: secret(1) });
    expect(made.status).toBe(201);
    const g = await json(made);
    expect(g).toEqual({ token: expect.any(String), guest: true }); // no name, no id
    const again = await post(GUEST_PATHS.guest, { device: secret(1) });
    expect(again.status).toBe(200);
    expect(count(db, 'accounts')).toBe(1);
    const token = g.token as string;
    const text = saveText(now - 1000);
    expect((await call('PUT', API_PATHS.save, text, token)).status).toBe(200);
    // A second "device session" (30 days later the token is gone; the secret still opens the guest).
    const s2 = await post(GUEST_PATHS.guestSession, { device: secret(1) });
    expect(s2.status).toBe(200);
    const token2 = (await json(s2)).token as string;
    expect(JSON.stringify(((await json(await call('GET', API_PATHS.save, undefined, token2))).save))).toBe(text);
    expect((await post(GUEST_PATHS.guestSession, { device: secret(2) })).status).toBe(401);
    expect((await json(await post(GUEST_PATHS.guestSession, { device: 'nope' }))).error).toBe('bad_device');

    expect((await json(await post(GUEST_PATHS.guestUpgrade, { username: 'Mira', password: 'correct horse' }, token))).error).toBe('age_required');
    const up = await post(GUEST_PATHS.guestUpgrade, { username: 'Mira', password: 'correct horse', age13: true }, token);
    expect(up.status).toBe(200);
    const u = await json(up);
    expect(u).toEqual({ username: 'Mira', recoveryCode: expect.stringMatching(/^[A-Z2-9]{20}$/) });
    expect(count(db, 'accounts')).toBe(1);
    // Same session, same save, now a named account that may use the social endpoints.
    expect(JSON.stringify(((await json(await call('GET', API_PATHS.save, undefined, token))).save))).toBe(text);
    expect((await call('GET', API_PATHS.roomsMine, undefined, token)).status).toBe(200);
    expect((await post(GUEST_PATHS.guestUpgrade, { username: 'Twice', password: 'correct horse', age13: true }, token)).status).toBe(409);
    expect((await post(GUEST_PATHS.guestSession, { device: secret(1) })).status).toBe(401);
    expect((await post(API_PATHS.login, { username: 'Mira', password: 'correct horse' })).status).toBe(200);

    const bad = await post(GUEST_PATHS.recover, { username: 'Mira', code: 'AAAA-AAAA-AAAA-AAAA-AAAA', password: 'new horse pw' });
    expect(bad.status).toBe(401);
    expect((await json(bad)).error).toBe('bad_recovery');
    const rec = await post(GUEST_PATHS.recover, { username: 'Mira', code: u.recoveryCode, password: 'new horse pw' });
    expect(rec.status).toBe(200);
    const r = await json(rec);
    expect(r).toEqual({ token: expect.any(String), username: 'Mira', recoveryCode: expect.stringMatching(/^[A-Z2-9]{20}$/) });
    expect((await call('GET', API_PATHS.saveMeta, undefined, token)).status).toBe(401); // old sessions ended
    expect((await call('GET', API_PATHS.saveMeta + '?protocol=revision', undefined, r.token as string)).status).toBe(200);
    expect((await post(API_PATHS.login, { username: 'Mira', password: 'correct horse' })).status).toBe(401);
    expect((await post(API_PATHS.login, { username: 'Mira', password: 'new horse pw' })).status).toBe(200);
  });

  it('a guest reaches only its save, the upgrade, logout and delete', async () => {
    await start(ON);
    const token = (await json(await post(GUEST_PATHS.guest, { device: secret(1) }))).token as string;
    const shut: [string, string, unknown?][] = [
      ['GET', API_PATHS.publicName], ['POST', API_PATHS.publicName, { name: 'Guesty' }], ['GET', API_PATHS.roomsMine], ['PUT', API_PATHS.roomsShare, { roomId: 1, visibility: 'open' }],
      ['GET', `${API_PATHS.roomsPublic}?page=0`], ['POST', API_PATHS.roomsBlock, { username: 'x', blocked: true }], ['GET', `${API_PATHS.visit}ABCDEF`], ['GET', `${API_PATHS.visitName}Someone`],
      ['POST', API_PATHS.visitReport, { code: 'ABCDEF', kind: 'room' }], ['GET', '/api/some/future/chat'],
    ];
    for (const [m, p, b] of shut) {
      const r = await call(m, p, b, token);
      expect([m, p, r.status]).toEqual([m, p, 403]);
      expect((await json(r)).error).toBe('guest_not_allowed');
    }
    expect((await call('GET', API_PATHS.saveMeta, undefined, token)).status).toBe(404); // allowed: no save yet
    expect((await post(API_PATHS.logout, {}, token)).status).toBe(200);
  });

  it('a guest keeps 2 replaced saves, an account 10', async () => {
    await start(ON);
    const token = (await json(await post(GUEST_PATHS.guest, { device: secret(1) }))).token as string;
    let proof = 'empty';
    for (let i = 0; i < 5; i++) {
      now += 3000;
      const response = await call('PUT', API_PATHS.save + '/revision?proof=' + proof, saveText(now - 1000), token);
      expect(response.status).toBe(200);
      proof = (await json(response)).proof as string;
    }
    expect(count(db, 'save_backups')).toBe(2);
  });

  it('delete for a guest asks the device secret, not a password', async () => {
    await start(ON);
    const token = (await json(await post(GUEST_PATHS.guest, { device: secret(1) }))).token as string;
    await call('PUT', API_PATHS.save, saveText(now - 1000), token);
    const automatic = await post(API_PATHS.accountDelete, { device: secret(1) }, token);
    expect(automatic.status).toBe(409);
    expect(count(db, 'saves')).toBe(1);
    const wrong = await post(API_PATHS.accountDelete, { confirmDelete: true, device: secret(2) }, token);
    expect(wrong.status).toBe(403);
    expect((await json(wrong)).error).toBe('bad_device');
    expect((await post(API_PATHS.accountDelete, { confirmDelete: true, password: '!' }, token)).status).toBe(403);
    expect(count(db, 'accounts')).toBe(1);
    const ok = await post(API_PATHS.accountDelete, { confirmDelete: true, device: secret(1) }, token);
    expect(ok.status).toBe(200);
    expect(count(db, 'accounts') + count(db, 'saves') + count(db, 'sessions')).toBe(0);
    expect((await call('GET', API_PATHS.saveMeta, undefined, token)).status).toBe(401);
  });

  it('the 13+ line mode (default): no guest without the tick', async () => {
    await start({ PB_GUEST_ACCOUNTS: '1' });
    const r = await post(GUEST_PATHS.guest, { device: secret(1) });
    expect(r.status).toBe(400);
    expect((await json(r)).error).toBe('age_required');
    expect(count(db, 'accounts')).toBe(0);
    expect((await post(GUEST_PATHS.guest, { device: secret(1), age13: true })).status).toBe(201);
    expect(db.prepare('SELECT age_ok FROM accounts').get()).toEqual({ age_ok: 1 });
  });

  it('quiet limits: 5 new guests an hour per IP (an existing guest still gets in); the cap answers 503', async () => {
    await start({ ...ON, PB_GUEST_MAX: '6' });
    for (let i = 1; i <= 5; i++) {
      expect((await post(GUEST_PATHS.guest, { device: secret(i) })).status).toBe(201);
      now += 11_000; // stay under the general 50 per 10 s
    }
    expect((await post(GUEST_PATHS.guest, { device: secret(6) })).status).toBe(429);
    expect((await post(GUEST_PATHS.guest, { device: secret(1) })).status).toBe(200);
    now += 3_600_000;
    expect((await post(GUEST_PATHS.guest, { device: secret(6) })).status).toBe(201);
    const full = await post(GUEST_PATHS.guest, { device: secret(7) });
    expect(full.status).toBe(503);
    expect((await json(full)).error).toBe('guests_full');
  });

  it('recover is throttled per name: 5 tries an hour, right or wrong', async () => {
    await start(ON);
    for (let i = 0; i < 5; i++) {
      expect((await post(GUEST_PATHS.recover, { username: 'Mira', code: 'AAAA-AAAA-AAAA-AAAA-AAAA', password: 'new horse pw' })).status).toBe(401);
      now += 61_000;
    }
    expect((await post(GUEST_PATHS.recover, { username: 'mira', code: 'AAAA-AAAA-AAAA-AAAA-AAAA', password: 'new horse pw' })).status).toBe(429);
  });
});
