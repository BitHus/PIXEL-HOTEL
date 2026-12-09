import { describe, expect, it } from 'vitest';
import { cloudNotSavingText } from '../ui/accountText.ts';
import {
  CLOUD_AUTOSYNC_FAILS_BEFORE_NOTICE, CLOUD_AUTOSYNC_MS, CLOUD_AUTOSYNC_RETRY_MS, CLOUD_AUTOSYNC_STOPPED_RETRY_MS, CLOUD_AUTOSYNC_TOO_NEW_RETRY_MS, createCloudAutoSync,
} from './cloudAutoSync.ts';
import type { PushResult } from './cloudSave.ts';

/** Fake timers: run() fires every timer due by `at`. */
function clock() {
  let now = 0;
  let next = 1;
  const timers = new Map<number, { at: number; fn: () => void }>();
  return {
    setTimer: (fn: () => void, ms: number) => {
      const id = next++;
      timers.set(id, { at: now + ms, fn });
      return id;
    },
    clearTimer: (h: unknown) => void timers.delete(h as number),
    pending: () => [...timers.values()].map((t) => t.at - now),
    async advance(ms: number) {
      now += ms;
      for (const [id, t] of [...timers]) {
        if (t.at <= now) {
          timers.delete(id);
          t.fn();
        }
      }
      await new Promise((r) => setTimeout(r, 0));
    },
  };
}

function fakeCloud(answers: PushResult[], user: string | null = 'Tester') {
  const pushed: (string | null)[] = [];
  return {
    pushed,
    cloud: {
      username: () => user,
      pushIfAhead: async (t: string | null): Promise<PushResult> => {
        pushed.push(t);
        return answers.shift() ?? { ok: true, action: 'unchanged' };
      },
    },
  };
}

describe('cloud auto sync', () => {
  it('too_new: one notice, retry after 10 minutes, notice again only after an upload worked', async () => {
    const c = clock();
    const tooNew: PushResult = { ok: false, error: 'too_new' };
    const f = fakeCloud([tooNew, tooNew, { ok: true, action: 'uploaded' }, tooNew]);
    let told = 0;
    const a = createCloudAutoSync({ cloud: f.cloud, localText: () => 'SAVE', ...c, onTooNew: () => told++ });
    await a.flush();
    expect(told).toBe(1);
    expect(c.pending()).toEqual([CLOUD_AUTOSYNC_TOO_NEW_RETRY_MS]);
    await c.advance(CLOUD_AUTOSYNC_TOO_NEW_RETRY_MS - 1);
    expect(f.pushed).toHaveLength(1);
    await c.advance(1);
    expect(f.pushed).toHaveLength(2);
    expect(told).toBe(1);
    await c.advance(CLOUD_AUTOSYNC_TOO_NEW_RETRY_MS);
    expect(f.pushed).toHaveLength(3);
    await a.flush();
    expect(told).toBe(2);
    expect(f.pushed.every((t) => t === 'SAVE')).toBe(true);
  });
  it('pushes once per CLOUD_AUTOSYNC_MS while the game keeps saving (a throttle, not a debounce)', async () => {
    const c = clock();
    const f = fakeCloud([]);
    const a = createCloudAutoSync({ cloud: f.cloud, localText: () => 'SAVE', ...c });
    for (let i = 0; i < 120; i++) {
      a.changed();
      await c.advance(100);
    }
    expect(f.pushed).toHaveLength(Math.floor((120 * 100) / CLOUD_AUTOSYNC_MS));
    a.changed();
    await c.advance(CLOUD_AUTOSYNC_MS);
    expect(f.pushed.length).toBeGreaterThanOrEqual(1);
    expect(f.pushed.every((t) => t === 'SAVE')).toBe(true);
  });
  it('does nothing while signed out', async () => {
    const c = clock();
    const f = fakeCloud([], null);
    const a = createCloudAutoSync({ cloud: f.cloud, localText: () => 'SAVE', ...c });
    a.changed();
    await a.flush();
    await c.advance(CLOUD_AUTOSYNC_MS * 2);
    expect(f.pushed).toEqual([]);
    expect(c.pending()).toEqual([]);
  });
  it('flush pushes at once and cancels the pending timer', async () => {
    const c = clock();
    const f = fakeCloud([]);
    const a = createCloudAutoSync({ cloud: f.cloud, localText: () => 'SAVE', ...c });
    a.changed();
    await a.flush();
    expect(f.pushed).toHaveLength(1);
    expect(c.pending()).toEqual([]);
  });
  it('says "behind" once until an upload works again; never downloads', async () => {
    const c = clock();
    let told = 0;
    const f = fakeCloud([{ ok: true, action: 'behind' }, { ok: true, action: 'behind' }, { ok: true, action: 'uploaded' }, { ok: true, action: 'behind' }]);
    const a = createCloudAutoSync({ cloud: f.cloud, localText: () => 'SAVE', ...c, onBehind: () => told++ });
    await a.flush();
    await a.flush();
    expect(told).toBe(1);
    await a.flush();
    await a.flush();
    expect(told).toBe(2);
  });
  it('retries soon after a network failure or a rate limit, much later after a refusal', async () => {
    const c = clock();
    const f = fakeCloud([{ ok: false, error: 'network' }, { ok: false, error: 'too_large' }]);
    const a = createCloudAutoSync({ cloud: f.cloud, localText: () => 'SAVE', ...c });
    await a.flush();
    expect(c.pending()).toEqual([CLOUD_AUTOSYNC_RETRY_MS]);
    await c.advance(CLOUD_AUTOSYNC_RETRY_MS);
    expect(f.pushed).toHaveLength(2);
    expect(c.pending()).toEqual([CLOUD_AUTOSYNC_STOPPED_RETRY_MS]);
  });
  it('AU-4: a refused upload (fast device clock) is told ONCE, changes do not hammer the server, a fixed clock saves again', async () => {
    const c = clock();
    const badTime: PushResult = { ok: false, error: 'bad_time' };
    const f = fakeCloud([badTime, badTime, { ok: true, action: 'uploaded' }, badTime]);
    const told: string[] = [];
    const a = createCloudAutoSync({ cloud: f.cloud, localText: () => 'SAVE', ...c, onNotSaving: (e) => told.push(e) });
    await a.flush();
    expect(told).toEqual(['bad_time']);
    for (let i = 0; i < 50; i++) {
      a.changed(); // the game keeps saving
      await c.advance(1000);
    }
    expect(f.pushed).toHaveLength(1); // waits CLOUD_AUTOSYNC_STOPPED_RETRY_MS, not every 5 s
    await c.advance(CLOUD_AUTOSYNC_STOPPED_RETRY_MS);
    expect(f.pushed).toHaveLength(2);
    expect(told).toEqual(['bad_time']);
    await c.advance(CLOUD_AUTOSYNC_STOPPED_RETRY_MS); // clock fixed: uploads
    expect(f.pushed).toHaveLength(3);
    await a.flush(); // wrong again later: told again
    expect(told).toEqual(['bad_time', 'bad_time']);
  });
  it('AU-4: the server unreachable for about 2 minutes is told once', async () => {
    const c = clock();
    const net: PushResult = { ok: false, error: 'network' };
    const f = fakeCloud(Array.from({ length: CLOUD_AUTOSYNC_FAILS_BEFORE_NOTICE + 2 }, () => net));
    const told: string[] = [];
    const a = createCloudAutoSync({ cloud: f.cloud, localText: () => 'SAVE', ...c, onNotSaving: (e) => told.push(e) });
    await a.flush();
    for (let i = 1; i < CLOUD_AUTOSYNC_FAILS_BEFORE_NOTICE - 1; i++) await c.advance(CLOUD_AUTOSYNC_RETRY_MS);
    expect(told).toEqual([]);
    await c.advance(CLOUD_AUTOSYNC_RETRY_MS);
    await c.advance(CLOUD_AUTOSYNC_RETRY_MS);
    expect(told).toEqual(['network']);
  });
  it('AU-4: the notice text says it is not saving and why, and that the game is safe', () => {
    expect(cloudNotSavingText('bad_time')).toBe('Cloud save is not saving. This device clock looks wrong. Fix the date and time, then try again. Your game is safe on this device.');
    expect(cloudNotSavingText('network')).toBe('Cloud save is not saving. Could not reach the server. Your game is safe on this device.');
  });
});
