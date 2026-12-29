// 27 DEC, two bug hunts together: the account rules (api/cloudSave.ts) and the save stamp (LocalGameAPI.stamp) with a clock that runs behind.
import { SAVE_BACKUP_KEY, saveKey } from '@pixel-hotel/shared';
import { expect, it } from 'vitest';
import { BEFORE_CLOUD_KEY, hasBeforeCloud, replaceKeeping } from './beforeCloud.ts';
import { CLOUD_SESSION_KEY, createCloudSave } from './cloudSave.ts';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

const savedAt = (t: string) => (JSON.parse(t) as { savedAt: number }).savedAt;

it('a cloud save from a device whose clock is ahead: loaded, then the next play here goes up over it', async () => {
  let cloud = LocalGameAPI.open(memoryStorage(), () => 900_000).api.exportSave();
  const fetchFn = (async (url: string, init?: RequestInit) => {
    const u = new URL(url);
    if (init?.method === 'PUT') {
      if (u.searchParams.get('proof') !== 'ann.first') return new Response('{"error":"newer_on_server"}', { status: 409 });
      cloud = String(init.body);
    }
    return new Response(JSON.stringify({ revision: 1, version: 1, savedAt: savedAt(cloud), proof: init?.method === 'PUT' ? 'ann.next' : 'ann.first', save: JSON.parse(cloud) }), { status: 200 });
  }) as typeof fetch;
  const storage = memoryStorage({ [CLOUD_SESSION_KEY]: JSON.stringify({ token: 't', username: 'Ann' }) });
  const { api } = LocalGameAPI.open(storage, () => 1_000);
  const c = createCloudSave({ baseUrl: 'https://server.test' }, storage, fetchFn);
  const download = await c.syncNow(null);
  if (!download.ok || download.action !== 'download') throw new Error('Expected cloud save');
  const text = download.text;
  expect(replaceKeeping(storage, text, (t) => api.importSave(t))).toEqual({ ok: true });
  c.markLoaded(text);
  expect(api.save()).toBe(true);
  expect(savedAt(storage.get(saveKey())!)).toBeGreaterThan(900_000);
  expect(await c.pushIfAhead(storage.get(saveKey()))).toEqual({ ok: true, action: 'uploaded' });
  expect(savedAt(cloud)).toBeGreaterThan(900_000);
});

it('a tab that another tab took over never loads a cloud save over that game', () => {
  const storage = memoryStorage();
  const first = LocalGameAPI.open(storage, () => 1_000).api;
  const other = first.exportSave();
  LocalGameAPI.open(storage, () => 2_000);
  const now = storage.get(saveKey());
  expect(replaceKeeping(storage, other, (t) => first.importSave(t)).ok).toBe(false);
  expect(storage.get(saveKey())).toBe(now);
  expect(hasBeforeCloud(storage)).toBe(false);
});

it('a cloud save that does not fit leaves the older kept game where it was, on a full device', () => {
  const start = { [saveKey()]: 'c'.repeat(50), [SAVE_BACKUP_KEY]: 'b'.repeat(20), [BEFORE_CLOUD_KEY]: JSON.stringify({ text: 'o'.repeat(200), owner: null }) };
  const data = memoryStorage(start);
  const limit = Object.values(start).join('').length + 10;
  const storage = { ...data, set: (key: string, value: string) => [...data.data].reduce((n, [k, v]) => n + (k === key ? 0 : v.length), value.length) <= limit && data.set(key, value) };
  // As savesApi.importSave: the current game becomes the backup, larger than the one before; then the new save does not fit.
  const importSave = (text: string) => {
    expect(storage.set(SAVE_BACKUP_KEY, 'c'.repeat(50))).toBe(true);
    return { ok: storage.set(saveKey(), text) };
  };
  expect(replaceKeeping(storage, 'n'.repeat(400), importSave)).toEqual({ ok: false, message: 'That save could not be loaded here. Nothing was changed.' });
  expect(Object.fromEntries(data.data)).toEqual(start);
});
