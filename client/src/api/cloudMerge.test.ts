// 27 DEC, two bug hunts together: the account rules (api/cloudSave.ts) and the save stamp (LocalGameAPI.stamp) with a clock that runs behind.
import { saveKey } from '@pixel-hotel/shared';
import { expect, it } from 'vitest';
import { hasBeforeCloud, replaceKeeping } from './beforeCloud.ts';
import { CLOUD_SESSION_KEY, createCloudSave } from './cloudSave.ts';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

const savedAt = (t: string) => (JSON.parse(t) as { savedAt: number }).savedAt;

it('a cloud save from a device whose clock is ahead: loaded, then the next play here goes up over it', async () => {
  let cloud = LocalGameAPI.open(memoryStorage(), () => 900_000).api.exportSave();
  const fetchFn = (async (url: string, init?: RequestInit) => {
    const u = new URL(url);
    if (init?.method === 'PUT') {
      if (u.searchParams.get('base') !== null && Number(u.searchParams.get('base')) !== savedAt(cloud)) return new Response('{"error":"newer_on_server"}', { status: 409 });
      cloud = String(init.body);
    }
    return new Response(JSON.stringify({ revision: 1, version: 1, savedAt: savedAt(cloud), base: true }), { status: 200 });
  }) as typeof fetch;
  const storage = memoryStorage({ [CLOUD_SESSION_KEY]: JSON.stringify({ token: 't', username: 'Ann' }) });
  const { api } = LocalGameAPI.open(storage, () => 1_000);
  const c = createCloudSave({ baseUrl: 'https://server.test' }, storage, fetchFn);
  const text = cloud;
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
