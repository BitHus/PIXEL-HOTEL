import { describe, expect, it, vi } from 'vitest';
import { SAVE_PROMPT_RECORD_KEY, saveKey } from '@pixel-hotel/shared';
import { CLOUD_DEVICE_KEY, CLOUD_LASTSYNC_KEY, CLOUD_SESSION_KEY } from '../../api/cloudSave.ts';
import { memoryStorage } from '../../api/saveStorage.ts';
import { cloudConfig2d } from '../../game/cloudFlag2d.ts';
import { loadCloudText, quietGuest, savePromptNow, wireCloud3d } from './cloud3d.ts';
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
    return new Response(JSON.stringify(a.body ?? {}), { status: a.status });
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
      'GET /api/save/meta': { status: 404 },
      'PUT /api/save': { status: 200 },
    });
    s.storage.set(saveKey(), file(10));
    expect(s.timers).toHaveLength(0);
    await s.c.cloud.login('Ann', 'pw123456');
    s.storage.set(saveKey(), file(20));
    expect(s.timers).toHaveLength(1);
    s.timers[0]!();
    await new Promise((r) => setTimeout(r, 0));
    expect(s.calls).toContain('PUT /api/save');
  });

  it('too_new says Server updating once (TEXT TRIM 15 Dec: shorter toast) and retries later', async () => {
    const s = setup({
      'POST /api/login': { status: 200, body: { token: 't', username: 'Ann' } },
      'GET /api/save/meta': { status: 404 },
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
  const guestOk = { 'POST /api/guest': { status: 201, body: { token: 'G', guest: true } }, 'GET /api/save/meta': { status: 404 }, 'PUT /api/save': { status: 200 } };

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

describe('loadCloudText (27 Dec)', () => {
  it('a cloud save that cannot be loaded forgets the sync time, so the next push asks instead of writing over it', () => {
    const storage = memoryStorage({ [CLOUD_LASTSYNC_KEY]: '500' });
    const said: string[] = [];
    let reloads = 0;
    const load = (ok: boolean) => loadCloudText('x', { importSave: () => ({ ok }) }, { storage, toast: (t) => void said.push(t) }, () => reloads++);
    load(true);
    expect([storage.get(CLOUD_LASTSYNC_KEY), reloads, said.length]).toEqual(['500', 1, 0]);
    load(false);
    expect([storage.get(CLOUD_LASTSYNC_KEY), reloads, said.length]).toEqual([null, 1, 1]);
  });
});
