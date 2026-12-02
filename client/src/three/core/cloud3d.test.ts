import { describe, expect, it, vi } from 'vitest';
import { saveKey } from '@pixel-hotel/shared';
import { CLOUD_SESSION_KEY } from '../../api/cloudSave.ts';
import { memoryStorage } from '../../api/saveStorage.ts';
import { cloudConfig2d } from '../../game/cloudFlag2d.ts';
import { wireCloud3d } from './cloud3d.ts';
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

  it('too_new says Server is updating once and retries later', async () => {
    const s = setup({
      'POST /api/login': { status: 200, body: { token: 't', username: 'Ann' } },
      'GET /api/save/meta': { status: 404 },
      'PUT /api/save': { status: 409, body: { error: 'too_new', saveVersion: 40 } },
    });
    await s.c.cloud.login('Ann', 'pw123456');
    s.storage.set(saveKey(), file(20));
    await s.c.auto.flush();
    expect(s.toast).toHaveBeenCalledWith(expect.stringContaining('Server is updating'));
    expect(s.timers.length).toBeGreaterThan(0);
    await s.c.auto.flush();
    expect(s.toast).toHaveBeenCalledTimes(1);
  });
});
