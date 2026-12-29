import { describe, expect, it, vi } from 'vitest';
import { SAVE_PROMPT_RECORD_KEY, saveKey } from '@pixel-hotel/shared';
import { backBeforeCloud, hasBeforeCloud } from '../../api/beforeCloud.ts';
import { CLOUD_DEVICE_KEY, CLOUD_LASTSYNC_KEY, CLOUD_LASTSYNC_USER_KEY, CLOUD_OWNER_KEY, CLOUD_SESSION_KEY, type PushResult } from '../../api/cloudSave.ts';
import { LocalGameAPI } from '../../api/localGameAPI.ts';
import { NOT_STORED_TEXT, syncedText } from '../../ui/accountText.ts';
import { memoryStorage } from '../../api/saveStorage.ts';
import { cloudConfig2d } from '../../game/cloudFlag2d.ts';
import { LAST_SYNC_MS, lastSync, loadCloudText, quietGuest, savePromptNow, wireCloud3d } from './cloud3d.ts';
import { prefixedStorage } from './storage3d.ts';

const ON = { VITE_CLOUD_SAVE: '1', VITE_SERVER_URL: 'https://server.example' };
const file = (savedAt: number) => JSON.stringify({ version: 52, savedAt, state: {} });

function setup(answers: Record<string, { status: number; body?: unknown }>) {
  const base = memoryStorage();
  const storage = prefixedStorage(base);
  const calls: string[] = [];
  const fetchFn = (async (url: string, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${new URL(url).pathname}`;
    calls.push(key);
    const a = answers[key];
    if (!a) throw new TypeError('offline');
    const stored = key === 'PUT /api/save' && a.status === 200
      ? { savedAt: JSON.parse(String(init?.body)).savedAt, proof: 'tester.fresh' } : {};
    return new Response(JSON.stringify(a.body ?? stored), { status: a.status });
  }) as unknown as typeof fetch;
  const timers: (() => void)[] = [];
  const toast = vi.fn();
  const c = wireCloud3d(ON, { storage, toast, fetchFn, setTimer: (fn) => timers.push(fn), clearTimer: () => {} })!;
  return { base, storage, calls, timers, toast, c };
}

describe('3D cloud save wiring', () => {
  it('is off without the flag, and always off on the 2D page', () => {
    expect(wireCloud3d({}, { storage: memoryStorage(), toast: () => {} })).toBeNull();
    expect(cloudConfig2d(ON)).toBeNull();
  });

  it('keeps the session under the ph3d: prefix', async () => {
    const s = setup({ 'POST /api/login': { status: 200, body: { token: 't', username: 'Ann' } } });
    expect((await s.c.cloud.login('Ann', 'pw123456')).ok).toBe(true);
    expect(s.base.get('ph3d:' + CLOUD_SESSION_KEY)).not.toBeNull();
    expect(s.base.get(CLOUD_SESSION_KEY)).toBeNull();
  });

  it('a save write schedules a push; signed out does nothing', async () => {
    const s = setup({
      'POST /api/login': { status: 200, body: { token: 't', username: 'Ann' } },
      'GET /api/save/meta': { status: 404, body: { error: 'no_save' } },
      'PUT /api/save': { status: 200 },
    });
    s.storage.set(saveKey(), file(10));
    expect(s.timers).toHaveLength(0);
    await s.c.cloud.login('Ann', 'pw123456');
    s.storage.set(saveKey(), file(20));
    expect(s.timers).toHaveLength(1);
    s.timers[0]!();
    await vi.waitFor(() => expect(s.calls).toContain('PUT /api/save'));
  });

  it('too_new says Server updating once (TEXT TRIM 15 Dec: shorter toast) and retries later', async () => {
    const s = setup({
      'POST /api/login': { status: 200, body: { token: 't', username: 'Ann' } },
      'GET /api/save/meta': { status: 404, body: { error: 'no_save' } },
      'PUT /api/save': { status: 409, body: { error: 'too_new', saveVersion: 40 } },
    });
    await s.c.cloud.login('Ann', 'pw123456');
    s.storage.set(saveKey(), file(20));
    await s.c.auto.flush();
    expect(s.toast).toHaveBeenCalledWith(expect.stringContaining('Server updating'));
    expect(s.timers.length).toBeGreaterThan(0);
    await s.c.auto.flush();
    expect(s.toast).toHaveBeenCalledTimes(1);
  });
});

describe('L8 guests on the 3D page', () => {
  const GUEST = { ...ON, VITE_GUEST_ACCOUNTS: '1' };
  const NOW = 1_800_000_000_000;
  const DAY = 86_400_000;
  function guestSetup(env: Record<string, string>, answers: Record<string, { status: number; body?: unknown }>) {
    const base = memoryStorage();
    const storage = prefixedStorage(base);
    const calls: string[] = [];
    const fetchFn = (async (url: string, init?: RequestInit) => {
      const key = `${init?.method ?? 'GET'} ${new URL(url).pathname}`;
      calls.push(key);
      const a = answers[key];
      if (!a) throw new TypeError('offline');
      return new Response(JSON.stringify(a.body ?? {}), { status: a.status });
    }) as unknown as typeof fetch;
    const timers: (() => void)[] = [];
    const c = wireCloud3d(env, { storage, toast: () => {}, fetchFn, setTimer: (fn) => timers.push(fn), clearTimer: () => {} })!;
    return { base, storage, calls, timers, c };
  }
  const guestOk = { 'POST /api/guest': { status: 201, body: { token: 'G', guest: true } }, 'GET /api/save/meta': { status: 404, body: { error: 'no_save' } }, 'PUT /api/save': { status: 200 } };

  it('guests are off unless VITE_GUEST_ACCOUNTS=1: nothing is asked of the server', async () => {
    const s = guestSetup(ON, guestOk);
    expect(s.c.guest.on).toBe(false);
    expect(await quietGuest(s.c)).toBe('no');
    expect(s.calls).toEqual([]);
  });

  it('default mode: no guest before the 13+ line was ticked on this device', async () => {
    const s = guestSetup(GUEST, guestOk);
    expect(s.c.guest).toEqual({ on: true, ageAtStart: true });
    expect(await quietGuest(s.c)).toBe('no');
    expect(s.calls).toEqual([]);
    s.c.cloud.setAgeOk();
    expect(await quietGuest(s.c)).toBe('ok');
    expect(s.c.cloud.isGuest()).toBe(true);
  });

  it('silent mode: the guest is made at once, its secret and session live under ph3d:, and the save goes up by itself', async () => {
    const s = guestSetup({ ...GUEST, VITE_GUEST_AGE_AT_START: '0' }, guestOk);
    s.storage.set(saveKey(), file(100));
    s.timers.length = 0;
    expect(await quietGuest(s.c)).toBe('ok');
    expect(s.base.get('ph3d:' + CLOUD_DEVICE_KEY)).toHaveLength(43);
    expect(s.base.get(CLOUD_DEVICE_KEY)).toBeNull();
    expect(s.timers).toHaveLength(1); // auto.changed()
    await s.c.auto.flush();
    expect(s.calls).toEqual(['POST /api/guest', 'GET /api/save/meta', 'PUT /api/save']);
    expect(await quietGuest(s.c)).toBe('no'); // already a guest
  });

  it('an existing offline guest retries on reconnect without opening a panel', async () => {
    const answers: Record<string, { status: number; body: unknown }> = {};
    const s = guestSetup(GUEST, answers);
    s.storage.set(CLOUD_SESSION_KEY, JSON.stringify({ token: 'G', guest: true, username: '' }));
    s.storage.set(CLOUD_LASTSYNC_USER_KEY, '(guest)');
    s.storage.set(CLOUD_LASTSYNC_KEY, '100');
    s.storage.set(saveKey(), file(200));
    await s.c.auto.flush();
    expect(s.calls).toEqual(['GET /api/save/meta']);
    answers['GET /api/save/meta'] = { status: 200, body: { savedAt: 100, proof: 'guest.first' } };
    answers['PUT /api/save'] = { status: 200, body: { savedAt: 200, proof: 'guest.next' } };
    s.timers[s.timers.length - 1]!();
    await vi.waitFor(() => expect(s.c.cloud.lastSyncedAt()).toBe(200));
    expect(s.calls).toEqual(['GET /api/save/meta', 'GET /api/save/meta', 'PUT /api/save']);
  });

  it('a server that is away or full is a quiet failure; switched off on the device = not tried', async () => {
    const s = guestSetup({ ...GUEST, VITE_GUEST_AGE_AT_START: '0' }, {});
    expect(await quietGuest(s.c)).toBe('failed');
    expect(s.c.cloud.signedIn()).toBe(false);
    s.c.cloud.setGuestOff(true);
    s.calls.length = 0;
    expect(await quietGuest(s.c)).toBe('no');
    expect(s.calls).toEqual([]);
  });

  it('onSaved is called after every successful write of the game save only', () => {
    const s = guestSetup(GUEST, guestOk);
    const seen: string[] = [];
    s.c.onSaved = (t) => seen.push(t);
    s.storage.set('something-else', 'x');
    s.storage.set(saveKey(), file(5));
    expect(seen).toEqual([file(5)]);
  });

  it('the save prompt reads the save and the device record: reason, pace, never in a run, never for a named account', () => {
    const storage = memoryStorage();
    const save = (state: object) => JSON.stringify({ version: 53, savedAt: 1, state });
    const lvl3 = save({ player: { level: 3, packsOpened: {} }, run: null, tavern: { nightRestUntil: 0 } });
    expect(savePromptNow(true, storage, save({ player: { level: 1, packsOpened: {} }, run: null, tavern: { nightRestUntil: 0 } }), NOW)).toBeNull();
    expect(savePromptNow(true, storage, lvl3, NOW)).toBe('level');
    expect(savePromptNow(true, storage, save({ player: { level: 1, packsOpened: { seeds: 1 } }, run: null, tavern: {} }), NOW)).toBe('pack');
    expect(savePromptNow(true, storage, save({ player: { level: 1 }, run: null, tavern: { nightRestUntil: 5 } }), NOW)).toBe('night');
    expect(savePromptNow(true, storage, save({ player: { level: 9 }, run: { floor: 1 }, tavern: {} }), NOW)).toBeNull();
    expect(savePromptNow(false, storage, lvl3, NOW)).toBeNull();
    expect(savePromptNow(true, storage, null, NOW)).toBeNull();
    expect(savePromptNow(true, storage, 'not json', NOW)).toBeNull();
    storage.set(SAVE_PROMPT_RECORD_KEY, JSON.stringify({ lastAt: NOW, shown: 1 }));
    expect(savePromptNow(true, storage, lvl3, NOW + DAY - 1)).toBeNull();
    expect(savePromptNow(true, storage, lvl3, NOW + DAY)).toBe('level');
  });
});

describe('27 DEC: loading a cloud save, and logging out', () => {
  const at = (savedAt: number, tag: string) => JSON.stringify({ version: 1, savedAt, tag });
  it('a refused load changes nothing; a good one keeps the old game, marks the sync and reloads; going back swaps and forgets the sync', () => {
    const storage = memoryStorage({ [saveKey()]: at(1, 'here'), [CLOUD_LASTSYNC_KEY]: '5', [CLOUD_OWNER_KEY]: 'Ann' });
    const did: string[] = [];
    const h = { saveNow: () => void did.push('save'), importSave: (t: string) => (storage.set(saveKey(), t), { ok: true }) };
    const d = { storage, toast: (t: string) => void did.push(t) };
    const cloud = { markLoaded: () => void did.push('marked') };
    const load = (ok: boolean) => loadCloudText(at(9, 'cloud'), ok ? h : { ...h, importSave: () => ({ ok: false, message: 'full' }) }, d, cloud, () => did.push('reload'));
    load(false);
    expect(did).toEqual(['save', 'full']);
    expect(hasBeforeCloud(storage)).toBe(false);
    did.length = 0;
    load(true);
    expect(did).toEqual(['save', 'marked', 'save', 'reload']);
    storage.set(CLOUD_OWNER_KEY, 'Bob');
    expect(backBeforeCloud(storage, h.importSave)).toEqual({ ok: true });
    expect(storage.get(saveKey())).toBe(at(1, 'here'));
    expect([storage.get(CLOUD_LASTSYNC_KEY), storage.get(CLOUD_OWNER_KEY)]).toEqual([null, 'Ann']);
    expect(backBeforeCloud(storage, h.importSave)).toEqual({ ok: true }); // and back again
    expect([storage.get(saveKey()), storage.get(CLOUD_OWNER_KEY)]).toEqual([at(9, 'cloud'), 'Bob']);
  });
  it('no room to keep the game of this device = it is not replaced', () => {
    const storage = memoryStorage({ [saveKey()]: at(1, 'here') });
    let loads = 0;
    const full = { ...storage, set: () => false };
    loadCloudText(at(9, 'cloud'), { saveNow: () => {}, importSave: () => (loads++, { ok: true }) }, { storage: full, toast: () => {} }, { markLoaded: () => loads++ }, () => loads++);
    expect(loads).toBe(0);
  });
  it('746: the last changes cannot be written = the cloud save is not loaded over them', () => {
    const storage = memoryStorage({ [saveKey()]: at(1, 'here') });
    const said: string[] = [];
    let loads = 0;
    loadCloudText(at(9, 'cloud'), { saveNow: () => false, importSave: () => (loads++, { ok: true }) }, { storage, toast: (t) => said.push(t) }, { markLoaded: () => loads++ }, () => loads++);
    expect([loads, said, storage.get(saveKey())]).toEqual([0, [NOT_STORED_TEXT], at(1, 'here')]);
  });
  it('a real game: a save that cannot be written is refused and the game stays', () => {
    const storage = memoryStorage();
    const { api } = LocalGameAPI.open(storage, () => 1000);
    const other = LocalGameAPI.open(memoryStorage(), () => 1000).api.exportSave();
    const before = storage.get(saveKey());
    const state = api.state;
    const set = storage.set;
    storage.set = (k, v) => (k === saveKey() ? false : set(k, v));
    expect(api.importSave(other).ok).toBe(false);
    expect(storage.get(saveKey())).toBe(before);
    expect(api.state).toBe(state);
    storage.set = set;
    expect(api.importSave(other).ok).toBe(true);
  });
  it('log out: the last changes go up first; a busy server is asked twice; a dead one is given up', async () => {
    const never = () => new Promise<void>(() => {});
    const now = () => Promise.resolve();
    const push = (...a: PushResult[]) => ({ pushIfAhead: async () => a.shift()! });
    expect(await lastSync(push({ ok: true, action: 'uploaded' }), () => {}, () => 'x', never)).toBe(true);
    expect(await lastSync(push({ ok: false, error: 'rate_limited' }, { ok: true, action: 'uploaded' }), () => {}, () => 'x', (ms) => (ms < LAST_SYNC_MS ? now() : never()))).toBe(true);
    expect(await lastSync(push({ ok: true, action: 'behind' }), () => {}, () => 'x', never)).toBe(false);
    expect(await lastSync({ pushIfAhead: () => new Promise(() => {}) }, () => {}, () => 'x', now)).toBe(false);
    expect(await lastSync(push({ ok: true, action: 'unchanged' }), () => false, () => 'x', never)).toBe(false); // 731: storage full
  });
  it('731: with full storage Sync now does not say that all is saved', () => {
    const storage = memoryStorage();
    const { api } = LocalGameAPI.open(storage, () => 1000);
    api.confirmStarted();
    api.save();
    const storeNow = (): boolean => (api.flushSave(), !api.savePending);
    expect(syncedText('unchanged', storeNow())).toBe('Already up to date.');
    const set = storage.set;
    storage.set = () => false;
    api.setLayout(api.layout());
    expect(syncedText('unchanged', storeNow())).toContain('Not everything is saved');
    storage.set = set;
    expect(syncedText('uploaded', storeNow())).toBe('Saved to the cloud.');
  });
});
