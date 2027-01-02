import { describe, expect, it } from 'vitest';
import { HOUSE_RULES_KEY, acceptHouseRules, needsHouseRules } from '@pixel-hotel/shared';
import { CLOUD_DEVICE_KEY, CLOUD_PROOF_KEY, CLOUD_LASTSYNC_KEY, CLOUD_LASTSYNC_USER_KEY, CLOUD_SENT_KEY, CLOUD_SESSION_KEY, cloudConfig, createCloudSave, decideSync, forgetCloudSync, sessionToken } from './cloudSave.ts';
import { memoryStorage } from './saveStorage.ts';

type Call = { url: string; method: string; auth: string | null; body: string | null };

/** A fake server: a scripted answer per "METHOD path", every call recorded. */
function fakeFetch(answers: Record<string, { status: number; body?: unknown } | 'network'>): { fn: typeof fetch; calls: Call[] } {
  const calls: Call[] = [];
  const fn = (async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    const headers = (init?.headers ?? {}) as Record<string, string>;
    calls.push({ url, method, auth: headers.authorization ?? null, body: typeof init?.body === 'string' ? init.body : null });
    const key = `${method} ${new URL(url).pathname}`;
    const a = answers[key];
    if (a === 'network' || a === undefined) throw new TypeError('offline');
    // As the real server: a stored save is answered with its own save time.
    const stored = key === 'PUT /api/save' && a.status === 200 ? { proof: 'tester.fresh', savedAt: (JSON.parse(String(init?.body)) as { savedAt: number }).savedAt } : {};
    return new Response(JSON.stringify({ ...(a.body as object | undefined), ...stored }), { status: a.status });
  }) as unknown as typeof fetch;
  return { fn, calls };
}

const cfg = { baseUrl: 'https://server.example' };
const local = (savedAt: number) => JSON.stringify({ version: 32, savedAt, state: { a: 1 } });

const synced = (savedAt: number, proof = 'tester.shared') => ({
  [CLOUD_LASTSYNC_KEY]: String(savedAt),
  [CLOUD_PROOF_KEY]: JSON.stringify({ savedAt, proof }),
});

describe('feature flag', () => {
  it('is off unless VITE_CLOUD_SAVE is 1 and a server URL is set', () => {
    expect(cloudConfig({})).toBeNull();
    expect(cloudConfig({ VITE_SERVER_URL: 'https://x' })).toBeNull();
    expect(cloudConfig({ VITE_CLOUD_SAVE: '1' })).toBeNull();
    expect(cloudConfig({ VITE_CLOUD_SAVE: '0', VITE_SERVER_URL: 'https://x' })).toBeNull();
    expect(cloudConfig({ VITE_CLOUD_SAVE: '1', VITE_SERVER_URL: 'https://x/' })).toEqual({ baseUrl: 'https://x' });
  });
});

describe('decideSync: the newest savedAt wins', () => {
  it('covers every case', () => {
    expect(decideSync(null, null)).toBe('none');
    expect(decideSync(5, null)).toBe('upload');
    expect(decideSync(null, 5)).toBe('download');
    expect(decideSync(9, 5)).toBe('upload');
    expect(decideSync(5, 9)).toBe('download');
    expect(decideSync(5, 5)).toBe('none');
  });
});

describe('CloudSave with a fake server', () => {
  it('discards both room picture formats on account switch and logout', async () => {
    const storage = memoryStorage({
      [CLOUD_SESSION_KEY]: JSON.stringify({ token: 'A', username: 'Ann' }),
      hotelPicture: 'legacy',
      'hotelPicture:v2': 'room A',
    });
    const c = createCloudSave(cfg, storage, fakeFetch({
      'POST /api/login': { status: 200, body: { token: 'B', username: 'Ben' } },
      'POST /api/logout': { status: 200 },
    }).fn);
    expect(c.username()).toBe('Ann');
    expect(await c.login('Ben', 'correct horse')).toEqual({ ok: true });
    expect(storage.get('hotelPicture')).toBeNull();
    expect(storage.get('hotelPicture:v2')).toBeNull();
    storage.set('hotelPicture:v2', 'room B');
    await c.logout();
    expect(storage.get('hotelPicture:v2')).toBeNull();
  });

  it('register and login keep the session; logout clears it', async () => {
    const storage = memoryStorage();
    const { fn, calls } = fakeFetch({
      'POST /api/register': { status: 201, body: { token: 'T1', username: 'Tester' } },
      'POST /api/login': { status: 200, body: { token: 'T2', username: 'Tester' } },
      'POST /api/logout': { status: 200 },
    });
    const c = createCloudSave(cfg, storage, fn);
    expect(c.username()).toBeNull();
    expect(await c.register('Tester', 'correct horse', true)).toEqual({ ok: true });
    expect(c.username()).toBe('Tester');
    expect(JSON.parse(calls[0]!.body!)).toEqual({ username: 'Tester', password: 'correct horse', age13: true });
    expect(await c.login('Tester', 'correct horse')).toEqual({ ok: true });
    expect(JSON.parse(storage.get(CLOUD_SESSION_KEY)!).token).toBe('T2');
    await c.logout();
    expect(c.username()).toBeNull();
    expect(calls.at(-1)).toMatchObject({ url: 'https://server.example/api/logout', auth: 'Bearer T2' });
  });

  it('reports the server error and a network failure; a wrong login stores nothing', async () => {
    const storage = memoryStorage();
    const bad = createCloudSave(cfg, storage, fakeFetch({ 'POST /api/login': { status: 401, body: { error: 'bad_login' } } }).fn);
    expect(await bad.login('a', 'b')).toEqual({ ok: false, error: 'bad_login' });
    expect(storage.get(CLOUD_SESSION_KEY)).toBeNull();
    const off = createCloudSave(cfg, storage, fakeFetch({ 'POST /api/login': 'network' }).fn);
    expect(await off.login('a', 'b')).toEqual({ ok: false, error: 'network' });
  });

  it('sync: uploads from a shared revision, downloads to a fresh device, compares ties', async () => {
    const storage = memoryStorage({ [CLOUD_SESSION_KEY]: JSON.stringify({ token: 'T', username: 'Tester' }), ...synced(1000) });
    const answers = {
      'GET /api/save/meta': { status: 200, body: { revision: 3, proof: 'tester.shared', version: 32, savedAt: 1000 } },
      'PUT /api/save': { status: 200, body: { revision: 4, version: 32, savedAt: 2000 } },
      'GET /api/save': { status: 200, body: { revision: 3, proof: 'tester.shared', version: 32, savedAt: 1000, save: { version: 32, savedAt: 1000, state: { cloud: true } } } },
    };
    const f = fakeFetch(answers);
    const c = createCloudSave(cfg, storage, f.fn);
    expect(await c.syncNow(local(2000))).toEqual({ ok: true, action: 'uploaded' });
    expect(f.calls.find((x) => x.method === 'PUT')).toMatchObject({ url: cfg.baseUrl + '/api/save?base=1000&proof=tester.shared', auth: 'Bearer T', body: local(2000) });
    const fresh = createCloudSave(cfg, memoryStorage({ [CLOUD_SESSION_KEY]: storage.get(CLOUD_SESSION_KEY)! }), f.fn);
    const down = await fresh.syncNow(null);
    expect(down).toMatchObject({ ok: true, action: 'download', savedAt: 1000 });
    expect(JSON.parse((down as { text: string }).text).state).toEqual({ cloud: true });
    expect(await fresh.syncNow((down as { text: string }).text)).toEqual({ ok: true, action: 'unchanged' });
    expect(await fresh.syncNow(local(1000))).toMatchObject({ ok: true, action: 'conflict' });
  });

  it('sync with no cloud save uploads; with no local save downloads; the server can still refuse an upload', async () => {
    const storage = memoryStorage({ [CLOUD_SESSION_KEY]: JSON.stringify({ token: 'T', username: 'Tester' }) });
    const none = createCloudSave(cfg, storage, fakeFetch({ 'GET /api/save/meta': { status: 404, body: { error: 'no_save' } }, 'PUT /api/save': { status: 200 } }).fn);
    expect(await none.syncNow(local(10))).toEqual({ ok: true, action: 'uploaded' });
    expect(await none.syncNow(null)).toEqual({ ok: true, action: 'unchanged' });
    const race = createCloudSave(cfg, memoryStorage({ [CLOUD_SESSION_KEY]: storage.get(CLOUD_SESSION_KEY)! }), fakeFetch({ 'GET /api/save/meta': { status: 404, body: { error: 'no_save' } }, 'PUT /api/save': { status: 409, body: { error: 'newer_on_server' } } }).fn);
    expect(await race.syncNow(local(10))).toEqual({ ok: false, error: 'newer_on_server' });
  });

  it('a signed-out sync does not call the server, an expired session is cleared', async () => {
    const storage = memoryStorage();
    const f = fakeFetch({});
    const c = createCloudSave(cfg, storage, f.fn);
    expect(await c.syncNow(local(1))).toEqual({ ok: false, error: 'unauthorized' });
    expect(f.calls).toHaveLength(0);
    storage.set(CLOUD_SESSION_KEY, JSON.stringify({ token: 'old', username: 'Tester' }));
    const expired = createCloudSave(cfg, storage, fakeFetch({ 'GET /api/save/meta': { status: 401, body: { error: 'unauthorized' } } }).fn);
    expect(await expired.syncNow(local(1))).toEqual({ ok: false, error: 'unauthorized' });
    expect(expired.username()).toBeNull();
  });
});

describe('sync conflicts', () => {
  const session = { [CLOUD_SESSION_KEY]: JSON.stringify({ token: 'T', username: 'Tester' }) };
  const answers = {
    'GET /api/save/meta': { status: 200, body: { revision: 3, proof: 'tester.shared', version: 32, savedAt: 1500 } },
    'PUT /api/save': { status: 200, body: { revision: 4, version: 32, savedAt: 2600 } },
    'GET /api/save': { status: 200, body: { revision: 3, proof: 'tester.shared', version: 32, savedAt: 1500, save: { version: 32, savedAt: 1500, state: { cloud: true } } } },
  };

  it('asks when both changed since the last sync, and when two different saves have no shared past', async () => {
    const f = fakeFetch(answers);
    const c = createCloudSave(cfg, memoryStorage({ ...session, [CLOUD_LASTSYNC_KEY]: '1000' }), f.fn);
    expect(await c.syncNow(local(2000))).toEqual({ ok: true, action: 'conflict', localAt: 2000, remoteAt: 1500, proof: 'tester.shared' });
    expect(f.calls.some((x) => x.method === 'PUT')).toBe(false);
    const first = createCloudSave(cfg, memoryStorage(session), fakeFetch(answers).fn);
    expect(await first.syncNow(local(2000))).toMatchObject({ action: 'conflict' });
  });

  it('choosing the cloud save fetches it; the sync time counts from the moment it is really loaded', async () => {
    const storage = memoryStorage(session);
    const c = createCloudSave(cfg, storage, fakeFetch(answers).fn);
    const r = await c.resolve('cloud', local(2000), 9000);
    expect(r).toMatchObject({ ok: true, action: 'download', savedAt: 1500 });
    expect(c.lastSyncedAt()).toBeNull();
    c.markLoaded((r as { text: string }).text);
    expect(c.lastSyncedAt()).toBe(1500);
  });

  it('keeping this device uploads it re-stamped above the cloud save', async () => {
    const storage = memoryStorage(session);
    const f = fakeFetch(answers);
    const c = createCloudSave(cfg, storage, f.fn);
    const r = await c.resolve('local', local(1200), 1000);
    expect(r).toMatchObject({ ok: true, action: 'kept', savedAt: 1501 });
    expect(JSON.parse(f.calls.find((x) => x.method === 'PUT')!.body!).savedAt).toBe(1501);
    expect(c.lastSyncedAt()).toBe(1501);
    expect(await c.resolve('local', null, 1)).toEqual({ ok: false, error: 'not_a_save' });
  });

  it('logging in as ANOTHER account forgets the sync time, so A\'s game is never pushed into B silently', async () => {
    const storage = memoryStorage({ ...session, [CLOUD_LASTSYNC_KEY]: '1600', [CLOUD_LASTSYNC_USER_KEY]: 'tester' });
    const f = fakeFetch({ ...answers, 'POST /api/login': { status: 200, body: { token: 'B', username: 'Other' } } });
    const c = createCloudSave(cfg, storage, f.fn);
    expect(await c.login('Other', 'correct horse')).toEqual({ ok: true });
    expect(c.lastSyncedAt()).toBeNull();
    // With A's sync time (1600) kept, local 1700 vs Other's cloud 1500 planned a silent UPLOAD of A's game into Other's account; now it asks.
    expect(await c.syncNow(local(1700))).toMatchObject({ action: 'conflict' });
    expect(f.calls.some((x) => x.method === 'PUT')).toBe(false);
  });

  it('logging in again as the SAME account keeps the sync time', async () => {
    const storage = memoryStorage({ ...synced(1500), [CLOUD_LASTSYNC_USER_KEY]: 'tester' });
    const f = fakeFetch({ ...answers, 'POST /api/login': { status: 200, body: { token: 'T', username: 'Tester' } } });
    const c = createCloudSave(cfg, storage, f.fn);
    expect(await c.login('tester', 'correct horse')).toEqual({ ok: true });
    expect(c.lastSyncedAt()).toBe(1500);
    expect(await c.syncNow(local(2000))).toEqual({ ok: true, action: 'uploaded' });
    expect(storage.get(CLOUD_LASTSYNC_USER_KEY)).toBe('tester');
  });

  it('pushIfAhead uploads only when this device alone changed; never downloads or asks', async () => {
    const storage = memoryStorage({ ...session, ...synced(1500) });
    const f = fakeFetch(answers);
    const c = createCloudSave(cfg, storage, f.fn);
    expect(await c.pushIfAhead(local(2000))).toEqual({ ok: true, action: 'uploaded' });
    expect(await c.pushIfAhead(local(1500))).toEqual({ ok: true, action: 'behind' }); // cloud clock regressed
    expect(await c.pushIfAhead(null)).toEqual({ ok: true, action: 'unchanged' });
    const behind = createCloudSave(cfg, memoryStorage({ ...session, [CLOUD_LASTSYNC_KEY]: '1000' }), fakeFetch(answers).fn);
    expect(await behind.pushIfAhead(local(2000))).toEqual({ ok: true, action: 'behind' }); // both changed
    expect(await behind.pushIfAhead(local(900))).toEqual({ ok: true, action: 'behind' }); // the cloud is newer
    expect(f.calls.filter((x) => x.method === 'GET' && x.url.endsWith('/api/save'))).toHaveLength(0);
    const race = createCloudSave(cfg, memoryStorage({ ...session, ...synced(1500) }), fakeFetch({ ...answers, 'PUT /api/save': { status: 409, body: { error: 'newer_on_server' } } }).fn);
    expect(await race.pushIfAhead(local(2000))).toEqual({ ok: true, action: 'behind' });
    const off = createCloudSave(cfg, memoryStorage({ ...session, ...synced(1500) }), fakeFetch({}).fn);
    expect(await off.pushIfAhead(local(2000))).toEqual({ ok: false, error: 'network' });
  });

  it('sends nothing if the pending upload cannot be recorded', async () => {
    const storage = memoryStorage({ ...session, ...synced(1500) });
    const set = storage.set;
    storage.set = (key, value) => key !== CLOUD_SENT_KEY && set(key, value);
    const f = fakeFetch(answers);
    const cloud = createCloudSave(cfg, storage, f.fn);
    expect(await cloud.pushIfAhead(local(2000))).toEqual({ ok: false, error: 'no_storage' });
    expect(f.calls.some(x => x.method === 'PUT')).toBe(false);
    expect(cloud.lastSyncedAt()).toBe(1500);
  });

  it('a PUT reply after a local restore cannot silently enable the next upload', async () => {
    const storage = memoryStorage({ ...session, ...synced(1500) });
    const meta = { ...answers['GET /api/save/meta'].body };
    const f = fakeFetch({ ...answers, 'GET /api/save/meta': { status: 200, body: meta } });
    const cloud = createCloudSave(cfg, storage, async (url, init) => {
      const reply = await f.fn(url, init);
      if (init?.method === 'PUT') {
        Object.assign(meta, await reply.clone().json());
        forgetCloudSync(storage); // restore in the same tab, before the upload reply arrives
      }
      return reply;
    });
    expect(await cloud.pushIfAhead(local(2000))).toMatchObject({ action: 'behind' });
    expect(cloud.lastSyncedAt()).toBeNull();
    expect(storage.get(CLOUD_PROOF_KEY)).toBeNull();
    expect(await cloud.pushIfAhead(local(3000))).toMatchObject({ action: 'behind' });
    expect(f.calls.filter(x => x.method === 'PUT')).toHaveLength(1);
  });

  it('a banned login reports banned; logout forgets the sync time', async () => {
    const storage = memoryStorage({ ...session, [CLOUD_LASTSYNC_KEY]: '5' });
    const c = createCloudSave(cfg, storage, fakeFetch({ 'POST /api/login': { status: 403, body: { error: 'banned' } }, 'POST /api/logout': { status: 200 } }).fn);
    expect(await c.login('a', 'b')).toEqual({ ok: false, error: 'banned' });
    await c.logout();
    expect(c.lastSyncedAt()).toBeNull();
  });

  it('delete account: asks with the password and the session; success signs this device out and leaves the local save alone', async () => {
    const storage = memoryStorage();
    storage.set('pixel-hotel-save', local(10));
    const f = fakeFetch({ 'POST /api/login': { status: 200, body: { token: 'T1', username: 'Ann' } }, 'GET /api/save/meta': { status: 200, body: { proof: 'ann.first', savedAt: 10 } }, 'GET /api/save': { status: 200, body: { proof: 'ann.first', savedAt: 10, save: JSON.parse(local(10)) } }, 'POST /api/account/delete': { status: 200, body: { ok: true } } });
    const c = createCloudSave(cfg, storage, f.fn);
    await c.login('Ann', 'pw123456');
    await c.syncNow(local(10));
    expect(storage.get(CLOUD_LASTSYNC_KEY)).toBe('10');
    storage.set('hotelPicture:v2', 'room');
    storage.set(HOUSE_RULES_KEY, acceptHouseRules(acceptHouseRules(null, 'ann', 1), 'Bo', 2));
    expect(await c.deleteAccount('pw123456')).toEqual({ ok: true });
    expect(needsHouseRules(storage.get(HOUSE_RULES_KEY), 'Ann')).toBe(true); // a new Ann reads the house rules herself
    expect(needsHouseRules(storage.get(HOUSE_RULES_KEY), 'Bo')).toBe(false);
    expect(storage.get('hotelPicture:v2')).toBeNull();
    expect(f.calls.at(-1)).toMatchObject({ url: 'https://server.example/api/account/delete', method: 'POST', auth: 'Bearer T1', body: JSON.stringify({ password: 'pw123456' }) });
    expect(c.username()).toBeNull();
    for (const k of [CLOUD_SESSION_KEY, CLOUD_LASTSYNC_KEY, CLOUD_LASTSYNC_USER_KEY, CLOUD_PROOF_KEY]) expect(storage.get(k)).toBeNull();
    expect(storage.get('pixel-hotel-save')).toBe(local(10));
  });

  it('delete account: a wrong password, a limit or no network deletes nothing and keeps the session; an ended session signs out', async () => {
    const answers: Record<string, { status: number; body?: unknown } | 'network'> = { 'POST /api/login': { status: 200, body: { token: 'T1', username: 'Ann' } }, 'POST /api/account/delete': { status: 403, body: { error: 'bad_password' } } };
    const storage = memoryStorage();
    const c = createCloudSave(cfg, storage, fakeFetch(answers).fn);
    await c.login('Ann', 'pw123456');
    storage.set('hotelPicture:v2', 'room');
    expect(await c.deleteAccount('nope')).toEqual({ ok: false, error: 'bad_password' });
    expect(c.username()).toBe('Ann');
    answers['POST /api/account/delete'] = { status: 429, body: { error: 'rate_limited' } };
    expect(await c.deleteAccount('pw123456')).toEqual({ ok: false, error: 'rate_limited' });
    answers['POST /api/account/delete'] = 'network';
    expect(await c.deleteAccount('pw123456')).toEqual({ ok: false, error: 'network' });
    expect(c.username()).toBe('Ann');
    answers['POST /api/account/delete'] = { status: 401, body: { error: 'unauthorized' } };
    expect(storage.get('hotelPicture:v2')).toBe('room');
    expect(await c.deleteAccount('pw123456')).toEqual({ ok: false, error: 'unauthorized' });
    expect(storage.get('hotelPicture:v2')).toBeNull();
    expect(c.username()).toBeNull();
  });

  it('delete account: signed out never calls the server', async () => {
    const f = fakeFetch({});
    expect(await createCloudSave(cfg, memoryStorage(), f.fn).deleteAccount('pw123456')).toEqual({ ok: false, error: 'unauthorized' });
    expect(f.calls).toHaveLength(0);
  });
});

describe('L8 guest (docs/PLAN-GUEST-ACCOUNTS.md)', () => {
  const bytes = (n: number): Uint8Array => new Uint8Array(n).fill(7);
  const SECRET = 'BwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwc';
  const guestOk = { status: 201, body: { token: 'G1', guest: true } };

  it('a new device makes its secret, keeps it, and becomes a guest without a name', async () => {
    const storage = memoryStorage();
    const { fn, calls } = fakeFetch({ 'POST /api/guest': guestOk });
    const c = createCloudSave(cfg, storage, fn, bytes);
    expect(c.signedIn()).toBe(false);
    expect(await c.ensureGuest()).toEqual({ ok: true, created: true });
    expect(storage.get(CLOUD_DEVICE_KEY)).toBe(SECRET);
    expect(JSON.parse(calls[0]!.body!)).toEqual({ device: SECRET });
    expect([c.signedIn(), c.isGuest(), c.username()]).toEqual([true, true, null]);
    // A second call does nothing: one guest per device.
    expect(await c.ensureGuest()).toEqual({ ok: true, created: false });
    expect(calls).toHaveLength(1);
  });

  it('the 13+ tick of this device goes along when the guest is made', async () => {
    const storage = memoryStorage();
    const { fn, calls } = fakeFetch({ 'POST /api/guest': guestOk });
    const c = createCloudSave(cfg, storage, fn, bytes);
    expect(c.ageOk()).toBe(false);
    c.setAgeOk();
    expect(c.ageOk()).toBe(true);
    await c.ensureGuest();
    expect(JSON.parse(calls[0]!.body!)).toEqual({ device: SECRET, age13: true });
  });

  it('a known secret signs in again; a secret the server forgot starts a fresh guest with the same secret', async () => {
    const storage = memoryStorage({ [CLOUD_DEVICE_KEY]: SECRET });
    const a = fakeFetch({ 'POST /api/guest/session': { status: 200, body: { token: 'G2', guest: true } } });
    const c = createCloudSave(cfg, storage, a.fn, bytes);
    expect(await c.ensureGuest()).toEqual({ ok: true, created: false });
    expect(a.calls.map((x) => new URL(x.url).pathname)).toEqual(['/api/guest/session']);

    const storage2 = memoryStorage({ [CLOUD_DEVICE_KEY]: SECRET });
    const b = fakeFetch({ 'POST /api/guest/session': { status: 401, body: { error: 'bad_device' } }, 'POST /api/guest': guestOk });
    expect(await createCloudSave(cfg, storage2, b.fn, bytes).ensureGuest()).toEqual({ ok: true, created: true });
    expect(b.calls.map((x) => new URL(x.url).pathname)).toEqual(['/api/guest/session', '/api/guest']);
    expect(JSON.parse(b.calls[1]!.body!).device).toBe(SECRET);
  });

  it('failures are plain results and leave the device as it was (the caller stays quiet)', async () => {
    const storage = memoryStorage({ [CLOUD_DEVICE_KEY]: SECRET });
    const c = createCloudSave(cfg, storage, fakeFetch({}).fn, bytes);
    expect(await c.ensureGuest()).toEqual({ ok: false, error: 'network' });
    const limited = createCloudSave(cfg, memoryStorage(), fakeFetch({ 'POST /api/guest': { status: 429, body: { error: 'rate_limited' } } }).fn, bytes);
    expect(await limited.ensureGuest()).toEqual({ ok: false, error: 'rate_limited' });
    expect(limited.signedIn()).toBe(false);
    expect(storage.get(CLOUD_DEVICE_KEY)).toBe(SECRET);
    // Storage that cannot keep the secret: no guest at all (it could never be opened again).
    const blocked = { get: () => null, set: () => false, remove: () => {} };
    const f = fakeFetch({ 'POST /api/guest': guestOk });
    expect(await createCloudSave(cfg, blocked, f.fn, bytes).ensureGuest()).toEqual({ ok: false, error: 'no_storage' });
    expect(f.calls).toHaveLength(0);
  });

  it('switched off on this device = no guest', async () => {
    const storage = memoryStorage();
    const f = fakeFetch({ 'POST /api/guest': guestOk });
    const c = createCloudSave(cfg, storage, f.fn, bytes);
    c.setGuestOff(true);
    expect(c.guestOff()).toBe(true);
    expect(await c.ensureGuest()).toEqual({ ok: false, error: 'guest_off' });
    expect(f.calls).toHaveLength(0);
    c.setGuestOff(false);
    expect((await c.ensureGuest()).ok).toBe(true);
  });

  it('a guest uploads and syncs like an account', async () => {
    const storage = memoryStorage();
    const { fn, calls } = fakeFetch({ 'POST /api/guest': guestOk, 'GET /api/save/meta': { status: 404, body: { error: 'no_save' } }, 'PUT /api/save': { status: 200, body: { revision: 1, version: 32, savedAt: 50 } } });
    const c = createCloudSave(cfg, storage, fn, bytes);
    await c.ensureGuest();
    expect(await c.pushIfAhead(local(50))).toEqual({ ok: true, action: 'uploaded' });
    expect(calls.at(-1)!.auth).toBe('Bearer G1');
    expect(c.lastSyncedAt()).toBe(50);
  });

  it('upgrade: same session, the name appears, the secret is dropped, the sync time carries over; the code comes back once', async () => {
    const storage = memoryStorage();
    const { fn, calls } = fakeFetch({
      'POST /api/guest': guestOk,
      'GET /api/save/meta': { status: 404, body: { error: 'no_save' } },
      'PUT /api/save': { status: 200 },
      'POST /api/guest/upgrade': { status: 200, body: { username: 'Mira', recoveryCode: 'ABCDEFGHJKMNPQRSTUVW' } },
    });
    const c = createCloudSave(cfg, storage, fn, bytes);
    await c.ensureGuest();
    await c.pushIfAhead(local(50));
    expect(await c.upgrade('Mira', 'correct horse', true)).toEqual({ ok: true, recoveryCode: 'ABCDEFGHJKMNPQRSTUVW' });
    expect(calls.at(-1)).toMatchObject({ auth: 'Bearer G1', body: JSON.stringify({ username: 'Mira', password: 'correct horse', age13: true }) });
    expect([c.username(), c.isGuest(), c.signedIn()]).toEqual(['Mira', false, true]);
    expect(JSON.parse(storage.get(CLOUD_SESSION_KEY)!)).toEqual({ token: 'G1', username: 'Mira' });
    expect(storage.get(CLOUD_DEVICE_KEY)).toBeNull();
    expect(storage.get(CLOUD_LASTSYNC_USER_KEY)).toBe('mira');
    expect(c.lastSyncedAt()).toBe(50);
    expect(JSON.stringify([...storage.data])).not.toContain('ABCDEFGHJKMNPQRSTUVW'); // the code is never stored on the device
    expect(await c.upgrade('Again', 'correct horse', true)).toEqual({ ok: false, error: 'not_guest' });
  });

  it('a refused upgrade changes nothing', async () => {
    const storage = memoryStorage();
    const { fn } = fakeFetch({ 'POST /api/guest': guestOk, 'POST /api/guest/upgrade': { status: 409, body: { error: 'username_taken' } } });
    const c = createCloudSave(cfg, storage, fn, bytes);
    await c.ensureGuest();
    expect(await c.upgrade('Mira', 'correct horse', true)).toEqual({ ok: false, error: 'username_taken' });
    expect(c.isGuest()).toBe(true);
    expect(storage.get(CLOUD_DEVICE_KEY)).toBe(SECRET);
  });

  it('a guest who types a wrong password at Log in stays a guest', async () => {
    const storage = memoryStorage();
    const { fn } = fakeFetch({ 'POST /api/guest': guestOk, 'POST /api/login': { status: 401, body: { error: 'bad_login' } } });
    const c = createCloudSave(cfg, storage, fn, bytes);
    await c.ensureGuest();
    expect(await c.login('Mira', 'wrong horse')).toEqual({ ok: false, error: 'bad_login' });
    expect(c.isGuest()).toBe(true);
  });

  it('709: logging in keeps the guest and its key recoverable if named sync fails', async () => {
    const storage = memoryStorage();
    const { fn, calls } = fakeFetch({ 'POST /api/guest': guestOk, 'POST /api/login': { status: 200, body: { token: 'T9', username: 'Mira' } }, 'POST /api/account/delete': { status: 200, body: { ok: true } } });
    const c = createCloudSave(cfg, storage, fn, bytes);
    await c.ensureGuest();
    expect(await c.login('Mira', 'correct horse')).toEqual({ ok: true });
    expect(await c.syncNow(local(20))).toEqual({ ok: false, error: 'network' });
    expect(calls.some((x) => x.url.endsWith('/api/account/delete'))).toBe(false);
    expect([c.username(), c.isGuest(), c.guestOff()]).toEqual(['Mira', false, true]);
    expect(storage.get(CLOUD_DEVICE_KEY)).toBe(SECRET);
    expect(c.lastSyncedAt()).toBeNull(); // the first sync as Mira asks instead of overwriting

    await c.logout();
    const recovery = fakeFetch({
      'POST /api/guest/session': { status: 200, body: { token: 'G2', guest: true } },
      'GET /api/save': { status: 200, body: { proof: 'guest.later', savedAt: 50, save: JSON.parse(local(50)) } },
    });
    const guest = createCloudSave(cfg, storage, recovery.fn, bytes);
    guest.setGuestOff(false);
    expect(await guest.ensureGuest()).toEqual({ ok: true, created: false });
    expect(JSON.parse(recovery.calls[0]!.body!)).toEqual({ device: SECRET });
    expect(await guest.peekCloud()).toMatchObject({ ok: true, text: local(50) });
    expect(recovery.calls.at(-1)?.auth).toBe('Bearer G2');
  });

  it('delete as a guest sends the device secret, forgets it and switches guests off; a refusal keeps everything', async () => {
    const storage = memoryStorage();
    const a = fakeFetch({ 'POST /api/guest': guestOk, 'POST /api/account/delete': { status: 403, body: { error: 'bad_device' } } });
    const c = createCloudSave(cfg, storage, a.fn, bytes);
    await c.ensureGuest();
    expect(await c.deleteAccount('(guest)')).toEqual({ ok: false, error: 'bad_device' });
    expect(c.isGuest()).toBe(true);
    const b = fakeFetch({ 'POST /api/account/delete': { status: 200, body: { ok: true } } });
    const c2 = createCloudSave(cfg, storage, b.fn, bytes);
    expect(await c2.deleteAccount('(guest)')).toEqual({ ok: true });
    expect(JSON.parse(b.calls[0]!.body!)).toEqual({ device: SECRET });
    expect([c2.signedIn(), c2.guestOff(), storage.get(CLOUD_DEVICE_KEY)]).toEqual([false, true, null]);
    expect((await c2.ensureGuest()).ok).toBe(false);
  });

  it('log out of a named account does not turn the device into a guest', async () => {
    const storage = memoryStorage();
    const { fn } = fakeFetch({ 'POST /api/login': { status: 200, body: { token: 'T', username: 'Mira' } }, 'POST /api/logout': { status: 200 }, 'POST /api/guest': guestOk });
    const c = createCloudSave(cfg, storage, fn, bytes);
    await c.login('Mira', 'correct horse');
    await c.logout();
    expect(await c.ensureGuest()).toEqual({ ok: false, error: 'guest_off' });
  });

  it('recover signs in under the name and hands the NEW code on', async () => {
    const storage = memoryStorage();
    const { fn, calls } = fakeFetch({ 'POST /api/recover': { status: 200, body: { token: 'R1', username: 'Mira', recoveryCode: 'WVUTSRQPNMKJHGFEDCBA' } } });
    const c = createCloudSave(cfg, storage, fn, bytes);
    expect(await c.recover('mira', 'ABCDEFGHJKMNPQRSTUVW', 'new horse pw')).toEqual({ ok: true, recoveryCode: 'WVUTSRQPNMKJHGFEDCBA' });
    expect(JSON.parse(calls[0]!.body!)).toEqual({ username: 'mira', code: 'ABCDEFGHJKMNPQRSTUVW', password: 'new horse pw' });
    expect(c.username()).toBe('Mira');
    const bad = createCloudSave(cfg, memoryStorage(), fakeFetch({ 'POST /api/recover': { status: 401, body: { error: 'bad_recovery' } } }).fn, bytes);
    expect(await bad.recover('mira', 'x', 'new horse pw')).toEqual({ ok: false, error: 'bad_recovery' });
  });
});

describe('S0 invite word + S1 session token', () => {
  it('register sends the invite only when given; inviteNeeded reads /api/health; sessionToken reads the stored session', async () => {
    const storage = memoryStorage();
    const { fn, calls } = fakeFetch({
      'POST /api/register': { status: 403, body: { error: 'bad_invite' } },
      'GET /api/health': { status: 200, body: { ok: true, flags: [], invite: true } },
    });
    const c = createCloudSave(cfg, storage, fn);
    expect(sessionToken(storage)).toBeNull();
    expect(await c.inviteNeeded()).toBe(true);
    expect(await c.register('Tester', 'correct horse', true, 'barrelword')).toEqual({ ok: false, error: 'bad_invite' });
    expect(JSON.parse(calls[1]!.body!)).toEqual({ username: 'Tester', password: 'correct horse', age13: true, invite: 'barrelword' });
    storage.set(CLOUD_SESSION_KEY, JSON.stringify({ token: 'T9', username: 'Tester' }));
    expect(sessionToken(storage)).toBe('T9');
    const off = createCloudSave(cfg, memoryStorage(), fakeFetch({}).fn);
    expect(await off.inviteNeeded()).toBe(false);
  });
});
