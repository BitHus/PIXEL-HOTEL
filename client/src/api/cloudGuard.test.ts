// BUG HUNT ONLINE 27 DEC (audit points 2, 3, 7, 8, 12, 13, 19, 20, 24): the ways one save could be written over another one without a
// question. Real CloudSave / CloudApi / autosync on memory storage against a small server that knows accounts (no network).
import { applyChange, createNewPlayer, SAVE_BACKUP_KEY, SAVE_VERSION, saveKey, toSaveText } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { createCloudApi } from './cloudApi.ts';
import { createCloudAutoSync, CLOUD_AUTOSYNC_MS, CLOUD_AUTOSYNC_RETRY_MS } from './cloudAutoSync.ts';
import { CLOUD_PROOF_KEY, CLOUD_LASTSYNC_KEY, CLOUD_LASTSYNC_USER_KEY, CLOUD_OWNER_KEY, CLOUD_SENT_KEY, CLOUD_SESSION_KEY, createCloudSave } from './cloudSave.ts';
import { createCloudPull, type PullSides } from './cloudPull.ts';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

const cfg = { baseUrl: 'https://server.test' };
const save = (savedAt: number, tag: string, version = SAVE_VERSION) => JSON.stringify({ version, savedAt, state: { tag } });
const tagOf = (text: string | undefined) => (text === undefined ? null : (JSON.parse(text) as { state: { tag: string } }).state.tag);

function world() {
  // The fixture names the initial revision by its seed time. Every write after that gets a fresh id even for equal times.
  const proofs: Record<string, string> = {};
  let sequence = 0;
  const saves = new Proxy<Record<string, string>>({}, {
    set(target, name: string, value: string) {
      proofs[name] = name + '.' + (target[name] === undefined ? JSON.parse(value).savedAt : 'r' + ++sequence);
      target[name] = value;
      return true;
    },
  });
  const calls: { method: string; path: string; who: string | null; signal: boolean }[] = [];
  const w = {
    legacy: false,
    /** The server knows of no other device of this account. */
    alone: false,
    saves,
    proofs,
    calls,
    /** Runs before an answer is made (a login or another device in between). */
    before: null as ((path: string, method: string) => void | Promise<void>) | null,
    /** The server did the work but its answer is lost. */
    loseAnswer: null as ((path: string, method: string) => boolean) | null,
    raw: null as ((path: string, method: string) => Response | null) | null,
    dead: new Set<string>(),
    fetch: (async (url: string, init?: RequestInit) => {
      const u = new URL(url);
      const method = init?.method ?? 'GET';
      const path = u.pathname;
      const token = ((init?.headers ?? {}) as Record<string, string>).authorization?.slice(7) ?? null;
      calls.push({ method, path, who: token, signal: init?.signal instanceof AbortSignal });
      await w.before?.(path, method);
      const forced = w.raw?.(path, method);
      if (forced) return forced;
      const json = (status: number, body: unknown) => {
        if (w.loseAnswer?.(path, method)) throw new TypeError('lost');
        return new Response(JSON.stringify(body), { status });
      };
      if (path === '/api/login') return json(200, { token: (JSON.parse(String(init?.body)) as { username: string }).username, username: (JSON.parse(String(init?.body)) as { username: string }).username });
      if (path === '/api/logout') return json(200, { ok: true });
      if (token === null || w.dead.has(token)) return json(401, { error: 'unauthorized' });
      const mine = saves[token];
      const at = mine === undefined ? null : (JSON.parse(mine) as { savedAt: number }).savedAt;
      const version = mine === undefined ? null : (JSON.parse(mine) as { version: number }).version;
      const meta = { revision: 1, savedAt: at, version, proof: w.legacy ? undefined : proofs[token] };
      if (path === '/api/save/meta') return at === null ? json(404, { error: 'no_save' }) : json(200, { ...meta, base: true, ...(w.alone ? { alone: true } : {}) });
      if (path === '/api/save' && method === 'GET') return at === null ? json(404, { error: 'no_save' }) : json(200, { ...meta, save: JSON.parse(mine!) });
      if (path === '/api/save' && method === 'PUT') {
        const text = String(init?.body);
        const f = JSON.parse(text) as { savedAt: number; version: number };
        if (u.searchParams.get('base') !== String(at ?? 0)) return json(409, { error: 'newer_on_server' });
        if (!w.legacy && u.searchParams.get('proof') !== (proofs[token] ?? 'empty')) return json(409, { error: 'newer_on_server' });
        if (at !== null && (at >= f.savedAt || version! > f.version)) return json(409, { error: 'newer_on_server' });
        saves[token] = text;
        return json(200, { savedAt: f.savedAt, revision: 2, proof: w.legacy ? undefined : proofs[token] });
      }
      return json(404, { error: 'not_found' });
    }) as unknown as typeof fetch,
  };
  return w;
}
const session = (name: string, last: number | null = null) => ({
  [CLOUD_SESSION_KEY]: JSON.stringify({ token: name, username: name }),
  ...(last === null ? {} : { [CLOUD_PROOF_KEY]: JSON.stringify({ savedAt: last, proof: name + '.' + last }), [CLOUD_LASTSYNC_KEY]: String(last), [CLOUD_LASTSYNC_USER_KEY]: name.toLowerCase() }),
});

describe('709: only a shared account and revision can authorise replacement', () => {
  it('a restored database followed by play elsewhere conflicts even with a newer local clock', async () => {
    const w = world();
    w.saves.Ann = save(100, 'restored');
    w.saves.Ann = save(200, 'phone');
    const local = save(400, 'pc');
    const st = memoryStorage({ ...session('Ann', 300), [saveKey()]: local });
    const c = createCloudSave(cfg, st, w.fetch);
    expect(await c.pushIfAhead(local)).toEqual({ ok: true, action: 'behind' });
    expect(await c.syncNow(local)).toMatchObject({ action: 'conflict' });
    expect(await c.checkCloud(400)).toMatchObject({ action: 'conflict' });
    expect(w.calls.some(x => x.method === 'PUT')).toBe(false);
    expect(w.saves.Ann).toBe(save(200, 'phone'));
    expect(st.get(saveKey())).toBe(local);
  });

  it('a missing cloud after a previous sync needs confirmation before creating a save', async () => {
    const w = world();
    const c = createCloudSave(cfg, memoryStorage(session('Ann', 100)), w.fetch);
    const local = save(200, 'local');
    expect(await c.pushIfAhead(local)).toMatchObject({ action: 'behind' });
    expect(await c.syncNow(local)).toMatchObject({ action: 'conflict', remoteAt: null });
    expect(w.saves.Ann).toBeUndefined();
    expect(await c.resolve('local', local, 300, null)).toMatchObject({ action: 'kept' });
  });

  it('a reused username after expiration cannot inherit write permission', async () => {
    const w = world();
    const c = createCloudSave(cfg, memoryStorage(session('Ann', 100)), w.fetch);
    w.dead.add('Ann');
    expect(await c.pushIfAhead(save(200, 'old'))).toEqual({ ok: false, error: 'unauthorized' });
    w.dead.clear();
    w.saves.Ann = save(100, 'recreated');
    w.proofs.Ann = 'different.100';
    expect(await c.login('Ann', 'pw')).toEqual({ ok: true });
    expect(await c.pushIfAhead(save(200, 'old'))).toEqual({ ok: true, action: 'behind' });
    expect(await c.syncNow(save(200, 'old'))).toMatchObject({ action: 'conflict' });
    expect(w.calls.some(x => x.method === 'PUT')).toBe(false);
    expect(w.saves.Ann).toBe(save(100, 'recreated'));
  });

  it('a timestamp recorded by a cached client after a lost rejection cannot authorise replacement', async () => {
    const w = world();
    w.saves.Ann = save(200, 'winner');
    const st = memoryStorage(session('Ann', 100));
    st.set(CLOUD_LASTSYNC_KEY, '200');
    const c = createCloudSave(cfg, st, w.fetch);
    expect(await c.pushIfAhead(save(300, 'loser'))).toEqual({ ok: true, action: 'behind' });
    expect(w.calls.some(x => x.method === 'PUT')).toBe(false);
    expect(w.saves.Ann).toBe(save(200, 'winner'));
  });

  it('a different revision at the same time invalidates both choices on an open card', async () => {
    const w = world();
    w.saves.Ann = save(200, 'shown');
    const c = createCloudSave(cfg, memoryStorage(session('Ann', 100)), w.fetch);
    const local = save(300, 'pc');
    const card = await c.syncNow(local);
    if (!card.ok || card.action !== 'conflict') throw new Error('Expected conflict');
    expect(card.proof).toBe('Ann.200');
    w.saves.Ann = save(200, 'unseen');
    for (const side of ['local', 'cloud'] as const) {
      expect(await c.resolve(side, local, 400, card.remoteAt, card.proof)).toEqual({ ok: false, error: 'cloud_changed' });
    }
    expect(w.saves.Ann).toBe(save(200, 'unseen'));
  });

  it('zero is a valid shared time for automatic and explicit replacement', async () => {
    const w = world();
    const st = memoryStorage(session('Ann'));
    const c = createCloudSave(cfg, st, w.fetch);
    expect(await c.pushIfAhead(save(0, 'start'))).toEqual({ ok: true, action: 'uploaded' });
    expect(c.lastSyncedAt()).toBe(0);
    expect(await createCloudSave(cfg, st, w.fetch).pushIfAhead(save(1, 'next'))).toEqual({ ok: true, action: 'uploaded' });
    w.saves.Ann = save(0, 'restored');
    const card = await c.syncNow(save(1, 'next'));
    if (!card.ok || card.action !== 'conflict') throw new Error('Expected conflict');
    expect(await c.resolve('local', save(1, 'next'), 2, card.remoteAt, card.proof)).toMatchObject({ action: 'kept' });
    expect(w.saves.Ann).toBe(save(2, 'next'));
  });
});

describe('2: a cloud save counts as synced only when it is really loaded', () => {
  it('a download or a chosen cloud save that never loads: the next automatic save sends nothing over it', async () => {
    for (const how of ['sync', 'resolve'] as const) {
      const w = world();
      w.saves.Ann = save(200, 'phone');
      const c = createCloudSave(cfg, memoryStorage(session('Ann', 100)), w.fetch);
      const r = how === 'sync' ? await c.syncNow(save(100, 'old')) : await c.resolve('cloud', save(100, 'old'), 300);
      expect(r).toMatchObject({ ok: true, action: 'download' });
      // The import failed (storage full): the old game plays on and saves itself.
      expect(await c.pushIfAhead(save(300, 'old'))).toEqual({ ok: true, action: 'behind' });
      expect(tagOf(w.saves.Ann)).toBe('phone');
    }
  });
  it('loaded for real = synced, and playing on uploads again', async () => {
    const w = world();
    w.saves.Ann = save(200, 'phone');
    const c = createCloudSave(cfg, memoryStorage(session('Ann', 100)), w.fetch);
    await c.syncNow(save(100, 'old'));
    c.markLoaded(w.saves.Ann);
    expect(c.lastSyncedAt()).toBe(200);
    expect(await c.pushIfAhead(save(300, 'phone'))).toEqual({ ok: true, action: 'uploaded' });
  });
  it('a cloud save of a newer version is told as such, everywhere the player can end up', async () => {
    const w = world();
    w.saves.Ann = save(200, 'new', SAVE_VERSION + 1);
    const c = createCloudSave(cfg, memoryStorage(session('Ann', 100)), w.fetch);
    const no = { ok: false, error: 'cloud_too_new' };
    expect(await c.syncNow(save(300, 'old'))).toEqual(no);
    expect(await c.checkCloud(100)).toEqual(no);
    expect(await c.resolve('local', save(300, 'old'), 400)).toEqual(no);
    expect(await c.pushIfAhead(save(300, 'old'))).toEqual({ ok: true, action: 'behind' });
    expect(tagOf(w.saves.Ann)).toBe('new');
  });
});

describe('2b: an answer that is not one never reads as "no cloud save"', () => {
  it('a wifi login page (200, no save time) or a bare 404 of a proxy uploads nothing', async () => {
    for (const status of [200, 404]) {
      const w = world();
      w.saves.Ann = save(200, 'phone');
      w.raw = (path) => (path === '/api/save/meta' ? new Response('<html>', { status }) : null);
      const c = createCloudSave(cfg, memoryStorage(session('Ann', 100)), w.fetch);
      expect((await c.pushIfAhead(save(300, 'old'))).ok).toBe(false);
      expect((await c.syncNow(save(300, 'old'))).ok).toBe(false);
      expect((await c.checkCloud(100)).ok).toBe(false);
      expect((await c.resolve('local', save(300, 'old'), 400)).ok).toBe(false);
      expect(tagOf(w.saves.Ann)).toBe('phone');
    }
  });
});

describe('3: another account on the device', () => {
  const afterLogout = async (w: ReturnType<typeof world>) => {
    const storage = memoryStorage(session('Ann', 100));
    const c = createCloudSave(cfg, storage, w.fetch);
    await c.logout();
    await c.login('Bob', 'pw');
    return c;
  };
  it('says whose game it is, and asks also when the new account has no cloud save yet', async () => {
    const w = world();
    const c = await afterLogout(w);
    expect(await c.syncNow(save(150, 'ann'))).toEqual({ ok: true, action: 'conflict', localAt: 150, remoteAt: null, owner: 'ann' });
    expect(await c.checkCloud(150)).toEqual({ ok: true, action: 'conflict', remoteAt: null, owner: 'ann' });
    expect(await c.pushIfAhead(save(160, 'ann'))).toEqual({ ok: true, action: 'behind' });
    expect(w.saves).toEqual({});
    // The yes: from then on it is Bob's game.
    expect(await c.resolve('local', save(160, 'ann'), 170)).toMatchObject({ ok: true, action: 'kept' });
    expect(c.otherOwner()).toBeNull();
    expect(await c.pushIfAhead(save(400, 'bob'))).toEqual({ ok: true, action: 'uploaded' });
  });
  it('the same person signing in again, a first account, and a deleted account ask nothing extra', async () => {
    const w = world();
    const c = createCloudSave(cfg, memoryStorage(session('Ann', 100)), w.fetch);
    await c.logout();
    await c.login('Ann', 'pw');
    expect(c.otherOwner()).toBeNull();
    const fresh = createCloudSave(cfg, memoryStorage(), w.fetch);
    await fresh.login('Bob', 'pw');
    expect(await fresh.syncNow(save(10, 'bob'))).toEqual({ ok: true, action: 'uploaded' });
  });
  it('a device from before this change still knows its last owner', async () => {
    const w = world();
    const storage = memoryStorage(session('Ann', 100));
    const c = createCloudSave(cfg, storage, w.fetch);
    await c.login('Bob', 'pw'); // no log out first
    expect(storage.get(CLOUD_OWNER_KEY)).toBe('ann');
    expect(c.otherOwner()).toBe('ann');
  });
});

describe('8: a tab that played on in the background is not "another device"', () => {
  it('the cloud holding what THIS device sent last is nothing to ask', async () => {
    const w = world();
    w.saves.Ann = save(100, 'ann');
    const c = createCloudSave(cfg, memoryStorage(session('Ann', 100)), w.fetch);
    await c.pushIfAhead(save(200, 'ann'));
    expect(await c.checkCloud(100)).toMatchObject({ ok: true, action: 'none' }); // 100 = the save time when the tab was hidden
  });
});

describe('12 and 13: slow, lost and closing uploads', () => {
  it('every request has a time limit', async () => {
    const w = world();
    w.saves.Ann = save(100, 'a');
    const storage = memoryStorage(session('Ann', 100));
    const c = createCloudSave(cfg, storage, w.fetch);
    await c.syncNow(save(200, 'a'));
    await createCloudApi(cfg, storage, w.fetch).publicName();
    expect(w.calls.length).toBeGreaterThan(2);
    expect(w.calls.every((x) => x.signal)).toBe(true);
  });
  it('697 #2: a lost rejection and different wardrobes at the same millisecond keep both copies after restart', async () => {
    const w = world();
    const state = createNewPlayer(undefined, 0);
    const outfit = (piece: string) => toSaveText({ ...state, player: { ...state.player, wardrobe: { ...state.player.wardrobe, [piece]: 2 } } }, 200);
    const local = outfit('cloak');
    const remote = outfit('gold_crown');
    const storage = memoryStorage({ ...session('Ann', 100), [saveKey()]: local });
    w.saves.Ann = save(100, 'both');
    w.before = (_, method) => { if (method === 'PUT') w.saves.Ann = remote; };
    w.loseAnswer = (_, method) => method === 'PUT';
    expect(await createCloudSave(cfg, storage, w.fetch).pushIfAhead(local)).toEqual({ ok: false, error: 'network' });
    w.before = w.loseAnswer = null;
    const c = createCloudSave(cfg, storage, w.fetch);
    expect(await c.checkCloud(200)).toMatchObject({ action: 'conflict' });
    expect(await c.syncNow(local)).toMatchObject({ action: 'conflict' });
    expect(await c.pushIfAhead(save(300, 'played on'))).toMatchObject({ action: 'behind' });
    expect(w.calls.filter(x => x.method === 'PUT')).toHaveLength(1);
    expect(c.lastSyncedAt()).toBe(100);
    expect(storage.get(saveKey())).toBe(local);
    expect(w.saves.Ann).toBe(remote);
  });
  it('never promotes an old timestamp-only upload marker to a shared base', async () => {
    const w = world();
    w.saves.Ann = save(200, 'phone');
    const storage = memoryStorage({ ...session('Ann', 100), [CLOUD_SENT_KEY]: '200' });
    const c = createCloudSave(cfg, storage, w.fetch);
    expect(await c.pushIfAhead(save(300, 'pc'))).toMatchObject({ action: 'behind' });
    expect(await c.syncNow(save(200, 'pc'))).toMatchObject({ action: 'conflict' });
    expect(c.lastSyncedAt()).toBe(100);
    expect(w.calls.some(x => x.method === 'PUT')).toBe(false);
  });
  it('an upload whose answer got lost is recognised later: no false "two saves"', async () => {
    for (const existing of [false, true]) {
      const w = world();
      if (existing) w.saves.Ann = save(100, 'ann');
      const storage = memoryStorage(session('Ann', existing ? 100 : null));
      const c = createCloudSave(cfg, storage, w.fetch);
      w.loseAnswer = (path, method) => path === '/api/save' && method === 'PUT';
      expect(await c.pushIfAhead(save(200, 'ann'))).toEqual({ ok: false, error: 'network' });
      expect(tagOf(w.saves.Ann)).toBe('ann');
      w.loseAnswer = null;
      const next = createCloudSave(cfg, storage, w.fetch); // the page was closed; the game opens again
      w.loseAnswer = (path, method) => path === '/api/save' && method === 'GET';
      expect(await next.checkCloud(200)).toEqual({ ok: false, error: 'network' });
      expect(next.lastSyncedAt()).toBe(existing ? 100 : null);
      w.loseAnswer = null;
      expect(await next.checkCloud(200)).toMatchObject({ action: 'none' });
      expect(next.lastSyncedAt()).toBe(200);
      expect(storage.get(CLOUD_SENT_KEY)).toBeNull();
      expect(await next.pushIfAhead(save(300, 'later'))).toEqual({ ok: true, action: 'uploaded' });
      expect(tagOf(w.saves.Ann)).toBe('later');
    }
  });
  it('an upload checks metadata then compares the shared revision, and still never loses another device\'s save', async () => {
    const w = world();
    w.saves.Ann = save(100, 'ann');
    const c = createCloudSave(cfg, memoryStorage(session('Ann', 100)), w.fetch);
    await c.pushIfAhead(save(200, 'ann'));
    w.calls.length = 0;
    expect(await c.pushIfAhead(save(300, 'ann'))).toEqual({ ok: true, action: 'uploaded' });
    expect(w.calls.map((x) => `${x.method} ${x.path}`)).toEqual(['GET /api/save/meta', 'PUT /api/save']);
    w.saves.Ann = save(350, 'phone');
    expect(await c.pushIfAhead(save(400, 'ann'))).toEqual({ ok: true, action: 'behind' });
    expect(tagOf(w.saves.Ann)).toBe('phone');
  });
  it('a rollback still accepts uploads, checks the base and supports downloads', async () => {
    const w = world();
    w.legacy = true;
    w.saves.Ann = save(100, 'ann');
    const storage = memoryStorage(session('Ann', 100));
    const c = createCloudSave(cfg, storage, w.fetch);
    expect(await c.pushIfAhead(save(200, 'ann'))).toEqual({ ok: true, action: 'uploaded' });
    expect(storage.get(CLOUD_PROOF_KEY)).toBeNull();
    expect(c.lastSyncedAt()).toBe(200);
    w.before = (_, method) => { if (method === 'PUT') w.saves.Ann = save(250, 'phone'); };
    expect(await c.pushIfAhead(save(300, 'ann'))).toMatchObject({ action: 'behind' });
    expect(await c.syncNow(null)).toMatchObject({ action: 'download', text: save(250, 'phone') });
  });
  it('715: a named account continues offline across the update without a manual choice', async () => {
    const w = world();
    const st = memoryStorage(session('Ann'));
    w.legacy = true;
    expect(await createCloudSave(cfg, st, w.fetch).pushIfAhead(save(100, 'start'))).toMatchObject({ action: 'uploaded' });
    expect(st.get(CLOUD_PROOF_KEY)).toBeNull();
    w.legacy = false;
    w.alone = true;
    const c = createCloudSave(cfg, st, w.fetch);
    expect(await c.checkCloud(200)).toMatchObject({ action: 'none' });
    expect(await c.pushIfAhead(save(200, 'offline'))).toMatchObject({ action: 'uploaded' });
    expect(w.saves.Ann).toBe(save(200, 'offline'));
    expect(st.get(CLOUD_PROOF_KEY)).toContain(w.proofs.Ann);
    w.saves.Ann = save(200, 'changed');
    expect(await c.pushIfAhead(save(300, 'later'))).toMatchObject({ action: 'behind' });
  });
  it('a named account whose last upload went out while the page closed for the update goes on without a question', async () => {
    const w = world();
    const sent = save(200, 'stored, answer never read');
    // The game opened from it (now the backup) and has saved again since.
    const st = memoryStorage({ ...session('Ann'), [CLOUD_LASTSYNC_KEY]: '100', [CLOUD_LASTSYNC_USER_KEY]: 'ann', [CLOUD_SENT_KEY]: '200', [saveKey()]: save(210, 'on'), [SAVE_BACKUP_KEY]: sent });
    w.saves.Ann = sent;
    const c = createCloudSave(cfg, st, w.fetch);
    expect(await c.checkCloud(210)).toMatchObject({ action: 'none' });
    expect(await c.pushIfAhead(save(300, 'later'))).toMatchObject({ action: 'uploaded' });
    // The upload did not land and a phone played on: still a question.
    const st2 = memoryStorage({ ...session('Ann'), [CLOUD_LASTSYNC_KEY]: '100', [CLOUD_LASTSYNC_USER_KEY]: 'ann', [CLOUD_SENT_KEY]: '200' });
    w.saves.Ann = save(250, 'phone');
    const d = createCloudSave(cfg, st2, w.fetch);
    expect(await d.checkCloud(210)).toMatchObject({ action: 'conflict' });
    expect(await d.pushIfAhead(save(300, 'pc'))).toMatchObject({ action: 'behind' });
    expect(tagOf(w.saves.Ann)).toBe('phone');
  });
  it('731: an upload refused for being too fast is not noted as sent, and one the old client noted is no proof', async () => {
    for (const old of [false, true]) {
      const w = world();
      w.saves.Ann = save(100, 'both');
      const st = memoryStorage({ ...session('Ann', 100), [saveKey()]: save(101, 'b') });
      const b = createCloudSave(cfg, st, w.fetch);
      if (old) {
        st.remove(CLOUD_PROOF_KEY);
        st.set(CLOUD_SENT_KEY, '101');
      } else {
        w.raw = (path, method) => (method === 'PUT' ? new Response(JSON.stringify({ error: 'rate_limited' }), { status: 429 }) : null);
        expect(await b.pushIfAhead(save(101, 'b'))).toEqual({ ok: false, error: 'rate_limited' });
        expect(st.get(CLOUD_SENT_KEY)).toBeNull();
        w.raw = null;
      }
      w.saves.Ann = save(101, 'a'); // the other device, at the same time
      expect(await b.checkCloud(102)).toMatchObject({ action: 'conflict' });
      expect(await b.pushIfAhead(save(102, 'b'))).toMatchObject({ action: 'behind' });
      expect(tagOf(w.saves.Ann)).toBe('a');
    }
  });
  it('746: after the update the same time is no shared past: another save with it is never replaced without a question', async () => {
    const start = (local: string, backup: string | null, sent: string | null = null) => {
      const w = world();
      const st = memoryStorage({ ...session('Ann'), [CLOUD_LASTSYNC_KEY]: '100', [CLOUD_LASTSYNC_USER_KEY]: 'ann', [saveKey()]: local, ...(backup ? { [SAVE_BACKUP_KEY]: backup } : {}), ...(sent ? { [CLOUD_SENT_KEY]: sent } : {}) });
      return { w, st, c: createCloudSave(cfg, st, w.fetch) };
    };
    for (const sent of [null, '150']) {
      const x = start(save(200, 'b'), save(100, 'b'), sent);
      x.w.saves.Ann = save(100, 'a'); // the other device, at the same time
      expect(await x.c.checkCloud(200)).toMatchObject({ action: 'conflict' });
      expect(await x.c.pushIfAhead(save(200, 'b'))).toMatchObject({ action: 'behind' });
      expect(await x.c.syncNow(save(200, 'b'))).toMatchObject({ action: 'conflict' });
      expect(tagOf(x.w.saves.Ann)).toBe('a');
    }
    // The synced save is still on this device: no question.
    const same = start(save(200, 'on'), save(100, 'mine'));
    same.w.saves.Ann = save(100, 'mine');
    expect(await same.c.checkCloud(200)).toMatchObject({ action: 'none' });
    expect(await same.c.pushIfAhead(save(200, 'on'))).toMatchObject({ action: 'uploaded' });
  });
  it('715: a guest upload with a lost reply leaves the timestamp the previous client reads', async () => {
    const w = world();
    const st = memoryStorage({ [CLOUD_SESSION_KEY]: JSON.stringify({ token: 'G', username: '', guest: true }) });
    const c = createCloudSave(cfg, st, w.fetch);
    w.loseAnswer = (_, method) => method === 'PUT';
    expect(await c.pushIfAhead(save(200, 'guest'))).toEqual({ ok: false, error: 'network' });
    expect(w.saves.G).toBe(save(200, 'guest'));
    expect(st.get(CLOUD_SENT_KEY)).toBe('200');
    w.loseAnswer = null;
    expect(await c.pushIfAhead(save(300, 'later'))).toMatchObject({ action: 'uploaded' });
    expect(st.get(CLOUD_SENT_KEY)).toBeNull();
  });
  it.each([false, true])('offline guests resume automatically after upgrading (lost reply: %s)', async (lost) => {
    const w = world();
    w.saves.G = save(100, 'guest');
    const st = memoryStorage({
      [CLOUD_SESSION_KEY]: JSON.stringify({ token: 'G', username: '', guest: true }),
      [CLOUD_LASTSYNC_USER_KEY]: '(guest)',
      [CLOUD_LASTSYNC_KEY]: lost ? '50' : '100',
      ...(lost ? { [CLOUD_SENT_KEY]: '100' } : {}),
    });
    const c = createCloudSave(cfg, st, w.fetch);
    expect(await c.checkCloud(200)).toMatchObject({ action: 'none' });
    expect(await c.pushIfAhead(save(200, 'offline'))).toMatchObject({ action: 'uploaded' });
    expect(w.saves.G).toBe(save(200, 'offline'));
    expect(st.get(CLOUD_PROOF_KEY)).toContain(w.proofs.G);
    w.saves.G = save(200, 'changed');
    expect(await c.pushIfAhead(save(300, 'later'))).toMatchObject({ action: 'behind' });
    expect(w.saves.G).toBe(save(200, 'changed'));
  });
});

describe('19 and 20: an account switch while a request is under way', () => {
  it('Ann\'s upload never lands in Bob\'s account and never marks Bob as synced', async () => {
    for (const at of ['/api/save/meta', '/api/save']) {
      const w = world();
      w.saves.Bob = save(50, 'bob');
      w.saves.Ann = save(100, 'ann');
      const storage = memoryStorage(session('Ann', 100));
      const c = createCloudSave(cfg, storage, w.fetch);
      w.before = async (path) => {
        if (path !== at) return;
        w.before = null;
        await c.login('Bob', 'pw');
      };
      await c.pushIfAhead(save(200, 'ann'));
      expect(tagOf(w.saves.Bob)).toBe('bob');
      expect(c.username()).toBe('Bob');
      expect(c.lastSyncedAt()).toBeNull();
      expect(await c.pushIfAhead(save(210, 'ann'))).toEqual({ ok: true, action: 'behind' });
    }
  });
  it('a 401 on the old session leaves the new one alone (save client and rooms client)', async () => {
    for (const which of ['save', 'rooms'] as const) {
      const w = world();
      w.dead.add('Ann');
      const storage = memoryStorage(session('Ann', 100));
      const c = createCloudSave(cfg, storage, w.fetch);
      w.before = async (path) => {
        if (path === '/api/login') return;
        w.before = null;
        await c.login('Bob', 'pw');
      };
      if (which === 'save') await c.checkCloud(1);
      else await createCloudApi(cfg, storage, w.fetch).publicName();
      expect(c.username()).toBe('Bob');
    }
  });
});

describe('7, 23, 24: the player hears that nothing is saved online', () => {
  const clock = () => {
    const timers: { fn: () => void; ms: number }[] = [];
    return { timers, setTimer: (fn: () => void, ms: number) => (timers.push({ fn, ms }), timers.at(-1)), clearTimer: (h: unknown) => void timers.splice(timers.indexOf(h as never), 1) };
  };
  it('a session that ended while the online part asked something: told once at the next save, also after a reload', async () => {
    const w = world();
    w.dead.add('Ann');
    const storage = memoryStorage(session('Ann', 100));
    await createCloudApi(cfg, storage, w.fetch).publicName();
    for (let load = 0; load < 2; load++) {
      const c = createCloudSave(cfg, storage, w.fetch);
      const said: string[] = [];
      const a = createCloudAutoSync({ cloud: c, localText: () => save(200, 'a'), ...clock(), onNotSaving: (e) => said.push(e), ended: () => c.sessionEnded() !== null });
      a.changed();
      a.changed();
      expect(said).toEqual(['unauthorized']);
      expect(a.trouble).toBe('unauthorized');
    }
    const c = createCloudSave(cfg, storage, w.fetch);
    expect(c.sessionEnded()).toBe('Ann');
    w.dead.clear();
    await c.login('Ann', 'pw');
    expect(c.sessionEnded()).toBeNull();
    await c.logout();
    expect(c.sessionEnded()).toBeNull(); // signed out by choice
  });
  it('a change during a failing upload keeps the longer wait', async () => {
    const t = clock();
    const a: ReturnType<typeof createCloudAutoSync> = createCloudAutoSync({
      cloud: { username: () => 'Ann', pushIfAhead: async () => (a.changed(), { ok: false, error: 'network' }) },
      localText: () => 'x',
      ...t,
    });
    await a.flush();
    expect(t.timers.map((x) => x.ms)).toEqual([CLOUD_AUTOSYNC_RETRY_MS]);
    expect(CLOUD_AUTOSYNC_MS).toBeLessThan(CLOUD_AUTOSYNC_RETRY_MS);
  });
  it('"behind" stays marked until an upload works again', async () => {
    let action: 'behind' | 'uploaded' = 'behind';
    const seen: (string | null)[] = [];
    const a = createCloudAutoSync({ cloud: { username: () => 'Ann', pushIfAhead: async () => ({ ok: true, action }) }, localText: () => 'x', ...clock(), onTrouble: (t) => seen.push(t) });
    await a.flush();
    await a.flush();
    expect(a.trouble).toBe('behind');
    action = 'uploaded';
    await a.flush();
    expect(seen).toEqual(['behind', null]);
  });
});

// REVIEW SAVE 81 (27 Dec), point 3: the live 79 client notes 'in sync' BEFORE the import, so a refused newer save still counts as loaded.
describe('a device that updates after its old version refused the newer cloud save', () => {
  const T = 1_800_000_000_000;
  const OLD = SAVE_VERSION - 1;
  const game = (savedAt: number, version: number, turnip: number): string => {
    const s = applyChange({ ...createNewPlayer(undefined, 0), playerCreated: true }, { reason: 'debug', materials: { turnip } }, 1)!;
    return JSON.stringify({ ...(JSON.parse(toSaveText(s, savedAt)) as object), version });
  };
  /** The phone: its old save, played at `playedAt`, with a last sync at `syncedAt`; the cloud holds `cloud`. */
  const phone = (playedAt: number, syncedAt: number, cloud: string, hasProof = false) => {
    const w = world();
    w.saves.T = cloud;
    const st = memoryStorage({ [CLOUD_SESSION_KEY]: JSON.stringify({ token: 'T', username: 'Ann' }), [CLOUD_LASTSYNC_KEY]: String(syncedAt), [CLOUD_LASTSYNC_USER_KEY]: 'ann', [CLOUD_OWNER_KEY]: 'Ann', [saveKey(OLD)]: game(playedAt, OLD, 1) });
    if (hasProof) st.set(CLOUD_PROOF_KEY, JSON.stringify({ savedAt: syncedAt, proof: 'T.' + syncedAt }));
    let t = T + 100_000;
    const asked: { load: PullSides[]; choose: PullSides[] } = { load: [], choose: [] };
    const open = () => {
      t += 10_000;
      const api = LocalGameAPI.open(st, () => t, () => 0.5).api;
      const cloudSave = createCloudSave(cfg, st, w.fetch);
      const pull = createCloudPull({
        cloud: cloudSave, localText: () => st.get(saveKey()), bootLocalAt: api.openedSavedAt, now: () => t,
        offerLoad: async (s) => (asked.load.push(s), false), chooseSide: async (s) => (asked.choose.push(s), null),
        importSave: () => {}, tooNew: () => {}, keepLocal: () => {}, say: () => {},
      });
      return { api, cloud: cloudSave, pull, text: () => st.get(saveKey())! };
    };
    return { w, st, asked, open };
  };

  it.each([true, false])('the five steps: the player gets the two-sided question, the PC game stays (stored proof: %s)', async (hasProof) => {
    const pc = game(T, SAVE_VERSION, 90); // 1. the PC uploaded with the new version
    const p = phone(T + 5000, T, pc, hasProof); // 2, 3. the old phone said yes, refused it, noted T as synced and played on
    const old = createCloudSave(cfg, p.st, p.w.fetch);
    expect(await old.uploadLocal(game(T + 5000, OLD, 1))).toEqual({ ok: false, error: 'newer_on_server' }); // 4. refused while it is old
    let g = p.open(); // 5. the phone updates
    expect(await g.cloud.pushIfAhead(g.text())).toEqual({ ok: true, action: 'behind' }); // autosync faster than the card
    expect(await g.pull.start()).toBe('declined');
    expect([p.asked.load.length, p.asked.choose.length]).toEqual([0, 1]);
    expect(await g.cloud.syncNow(g.text())).toMatchObject({ ok: true, action: 'conflict' });
    g = p.open(); // 'later' and a reload: its own save has the new version now, the question stays
    expect(await g.cloud.pushIfAhead(g.text())).toEqual({ ok: true, action: 'behind' });
    expect(await g.pull.start()).toBe('declined');
    expect(p.asked.choose).toHaveLength(2);
    expect(p.w.saves.T).toBe(pc);
    // The player's own choice still works, and afterwards everything goes up by itself again.
    expect(await g.cloud.resolve('local', g.text(), T + 200_000)).toMatchObject({ ok: true, action: 'kept' });
    expect(await g.cloud.pushIfAhead(game(T + 300_000, SAVE_VERSION, 2))).toEqual({ ok: true, action: 'uploaded' });
  });
  it('also when the first new session is offline: the reload after it still asks', async () => {
    const pc = game(T, SAVE_VERSION, 90);
    const p = phone(T + 5000, T, pc);
    p.open();
    const g = p.open();
    expect(await g.cloud.pushIfAhead(g.text())).toEqual({ ok: true, action: 'behind' });
    expect(p.w.saves.T).toBe(pc);
  });
  it('a normal update asks nothing extra: its own old cloud save is replaced, a game played on elsewhere is one offer to load', async () => {
    const own = phone(T, T, game(T, OLD, 1), true);
    const a = own.open();
    expect(await a.pull.start()).toBe('none');
    expect(await a.cloud.pushIfAhead(a.text())).toEqual({ ok: true, action: 'uploaded' });
    const b = own.open();
    expect(await b.pull.start()).toBe('none');
    const away = phone(T, T, game(T + 5000, SAVE_VERSION, 90), true);
    expect(await away.open().pull.start()).toBe('declined');
    expect([away.asked.load.length, away.asked.choose.length]).toEqual([1, 0]);
  });
});

describe('CODEX REVIEW 27 DEC: uploads that did not land, and a cloud that moves on during the question', () => {
  it('two slow clocks stamp two games with the same time: the refused one never counts as synced', async () => {
    const w = world();
    w.saves.Ann = save(100, 'both');
    const b = createCloudSave(cfg, memoryStorage(session('Ann', 100)), w.fetch);
    w.before = (_, method) => { if (method === 'PUT') w.saves.Ann = save(101, 'a'); };
    expect(await b.pushIfAhead(save(101, 'b'))).toEqual({ ok: true, action: 'behind' });
    w.before = null;
    expect(await b.pushIfAhead(save(101, 'b'))).toEqual({ ok: true, action: 'behind' }); // logout retry
    expect(w.calls.filter(x => x.method === 'PUT')).toHaveLength(1);
    expect(await b.pushIfAhead(save(102, 'b'))).toEqual({ ok: true, action: 'behind' });
    expect(b.lastSyncedAt()).toBe(100);
    expect(await b.syncNow(save(101, 'b'))).toMatchObject({ ok: true, action: 'conflict' });
    expect(tagOf(w.saves.Ann)).toBe('a');
  });
  it('checks a lost answer before the next upload can replace its fingerprint', async () => {
    const w = world();
    w.saves.Ann = save(100, 'mine');
    const c = createCloudSave(cfg, memoryStorage(session('Ann', 100)), w.fetch);
    await c.checkCloud(100);
    w.loseAnswer = (path, method) => path === '/api/save' && method === 'PUT';
    expect((await c.pushIfAhead(save(200, 'mine'))).ok).toBe(false);
    w.loseAnswer = null;
    expect(await c.pushIfAhead(save(300, 'mine'))).toEqual({ ok: true, action: 'uploaded' });
  });
  it('the cloud changed while the question was open: this device is not kept over a game nobody saw', async () => {
    const w = world();
    w.saves.Ann = save(200, 'phone');
    const c = createCloudSave(cfg, memoryStorage(session('Ann', 100)), w.fetch);
    expect(await c.syncNow(save(150, 'pc'))).toMatchObject({ action: 'conflict', remoteAt: 200 });
    w.saves.Ann = save(250, 'phone, later');
    expect(await c.resolve('local', save(150, 'pc'), 400, 200, 'Ann.200')).toEqual({ ok: false, error: 'cloud_changed' });
    w.before = (path, method) => void (method === 'PUT' && path === '/api/save' && (w.saves.Ann = save(260, 'phone, last')));
    expect(await c.resolve('local', save(150, 'pc'), 400, 250, 'Ann.r1')).toEqual({ ok: false, error: 'cloud_changed' });
    w.before = null;
    expect(tagOf(w.saves.Ann)).toBe('phone, last');
    expect(await c.resolve('local', save(150, 'pc'), 400, 260, 'Ann.r2')).toMatchObject({ ok: true, action: 'kept' });
  });
  it('the cloud changed while the question was open: another cloud save than the one on the card is not loaded', async () => {
    const w = world();
    w.saves.Ann = save(200, 'phone');
    const c = createCloudSave(cfg, memoryStorage(session('Ann', 100)), w.fetch);
    expect(await c.syncNow(save(150, 'pc'))).toMatchObject({ action: 'conflict', remoteAt: 200 });
    w.saves.Ann = save(250, 'phone, later');
    expect(await c.resolve('cloud', save(150, 'pc'), 400, 200, 'Ann.200')).toEqual({ ok: false, error: 'cloud_changed' });
    expect(await c.resolve('cloud', save(150, 'pc'), 400, 250, 'Ann.r1')).toMatchObject({ ok: true, action: 'download', savedAt: 250 });
    expect(await c.resolve('cloud', save(150, 'pc'), 400)).toMatchObject({ ok: true, savedAt: 250 }); // no card was shown
  });
  it('the load card asks again with the newer cloud save, then loads that one', async () => {
    const w = world();
    w.saves.Ann = save(200, 'phone');
    const c = createCloudSave(cfg, memoryStorage(session('Ann', 100)), w.fetch);
    const seen: (number | null)[] = [];
    const loaded: string[] = [];
    const pull = createCloudPull({
      cloud: c, localText: () => save(100, 'pc'), bootLocalAt: 100, now: () => 400, chooseSide: async () => null,
      offerLoad: async (s) => {
        seen.push(s.remoteAt);
        if (seen.length === 1) w.saves.Ann = save(250, 'phone, later');
        return true;
      },
      importSave: (t) => void loaded.push(t), tooNew: () => {}, keepLocal: () => {}, say: () => {},
    });
    expect(await pull.start()).toBe('loaded');
    expect(seen).toEqual([200, 250]);
    expect(loaded.map(tagOf)).toEqual(['phone, later']);
  });
  it('the start card asks again with the newer save', async () => {
    const w = world();
    w.saves.Ann = save(200, 'phone');
    const c = createCloudSave(cfg, memoryStorage(session('Ann', 100)), w.fetch);
    const seen: (number | null)[] = [];
    const pull = createCloudPull({
      cloud: c, localText: () => save(150, 'pc'), bootLocalAt: 150, now: () => 400, offerLoad: async () => false,
      chooseSide: async (s) => {
        seen.push(s.remoteAt);
        if (seen.length === 1) w.saves.Ann = save(250, 'phone, later');
        return seen.length === 1 ? 'local' : null;
      },
      importSave: () => {}, tooNew: () => {}, keepLocal: () => {}, say: () => {},
    });
    expect(await pull.start()).toBe('declined');
    expect(seen).toEqual([200, 250]);
    expect(pull.busy).toBe(false);
    expect(tagOf(w.saves.Ann)).toBe('phone, later');
  });
  it('a wifi login page that answers 200 to an upload is no upload', async () => {
    for (const body of ['<html>', '{}', JSON.stringify({ savedAt: 7 })]) {
      const w = world();
      w.saves.Ann = save(100, 'old');
      w.raw = (path, method) => (path === '/api/save' && method === 'PUT' ? new Response(body, { status: 200 }) : null);
      const c = createCloudSave(cfg, memoryStorage(session('Ann', 100)), w.fetch);
      expect(await c.pushIfAhead(save(300, 'new'))).toEqual({ ok: false, error: 'network' });
      expect(c.lastSyncedAt()).toBe(100);
      w.raw = null;
      expect(await c.pushIfAhead(save(300, 'new'))).toEqual({ ok: true, action: 'uploaded' });
    }
  });
});
