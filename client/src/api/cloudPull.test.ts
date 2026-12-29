// O1 + O2 SAVE SAFETY: the pull on start / on return never changes a save (here or in the cloud) without the player's yes.
// Real CloudSave on a memory storage against a small stateful fake server (no network, no real account).
import fc from 'fast-check';
import { SAVE_BACKUP_KEY, saveKey } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { CLOUD_PROOF_KEY, CLOUD_LASTSYNC_KEY, CLOUD_LASTSYNC_USER_KEY, CLOUD_SESSION_KEY, createCloudSave } from './cloudSave.ts';
import { createCloudPull, RETURN_CHECK_MS, type PullSides } from './cloudPull.ts';
import { memoryStorage } from './saveStorage.ts';

const SAVE_KEY = saveKey();
const file = (savedAt: number, tag: string, level = 1) => JSON.stringify({ version: 55, savedAt, state: { tag, player: { level, wallet: { gems: 10 } } } });

interface World {
  cloudAt: number | null;
  cloudText: string | null;
  puts: string[];
  down: boolean;
}

function fakeServer(w: World): typeof fetch {
  return (async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    const path = new URL(url).pathname;
    if (w.down) throw new TypeError('offline');
    const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
    if (method === 'GET' && path === '/api/save/meta') return w.cloudAt === null ? json(404, { error: 'no_save' }) : json(200, { proof: 'tester.' + w.cloudAt, savedAt: w.cloudAt });
    if (method === 'GET' && path === '/api/save') return w.cloudText === null ? json(404, { error: 'no_save' }) : json(200, { proof: 'tester.' + w.cloudAt, savedAt: w.cloudAt, save: JSON.parse(w.cloudText) });
    if (method === 'PUT' && path === '/api/save/revision') {
      const body = String(init?.body);
      const at = (JSON.parse(body) as { savedAt: number }).savedAt;
      w.puts.push(body);
      if (w.cloudAt !== null && at <= w.cloudAt) return json(409, { error: 'newer_on_server' }); // the server never takes an older save
      w.cloudAt = at;
      w.cloudText = body;
      return json(200, { proof: 'tester.' + at, savedAt: at });
    }
    return json(404, {});
  }) as unknown as typeof fetch;
}

interface Rig {
  w: World;
  storage: ReturnType<typeof memoryStorage>;
  imported: string[];
  kept: string[];
  asked: { load: PullSides[]; choose: PullSides[] };
  said: string[];
  clock: { t: number };
  pull: ReturnType<typeof createCloudPull>;
}

function rig(o: {
  localAt: number | null;
  bootAt?: number | null;
  cloudAt: number | null;
  lastSync: number | null;
  signedIn?: boolean;
  load?: boolean;
  choose?: 'local' | 'cloud' | null;
}): Rig {
  const w: World = { cloudAt: o.cloudAt, cloudText: o.cloudAt === null ? null : file(o.cloudAt, 'cloud', 7), puts: [], down: false };
  const init: Record<string, string> = {};
  if (o.signedIn !== false) init[CLOUD_SESSION_KEY] = JSON.stringify({ token: 'T', username: 'Tester' });
  if (o.lastSync !== null) {
    init[CLOUD_PROOF_KEY] = JSON.stringify({ savedAt: o.lastSync, proof: 'tester.' + o.lastSync });
    init[CLOUD_LASTSYNC_KEY] = String(o.lastSync);
    init[CLOUD_LASTSYNC_USER_KEY] = 'tester';
  }
  if (o.localAt !== null) init[SAVE_KEY] = file(o.localAt, 'local', 3);
  const storage = memoryStorage(init);
  const cloud = createCloudSave({ baseUrl: 'https://server.test' }, storage, fakeServer(w));
  const imported: string[] = [];
  const kept: string[] = [];
  const asked = { load: [] as PullSides[], choose: [] as PullSides[] };
  const said: string[] = [];
  const clock = { t: 1_000_000 };
  const pull = createCloudPull({
    cloud,
    localText: () => storage.get(SAVE_KEY),
    bootLocalAt: o.bootAt === undefined ? o.localAt : o.bootAt,
    now: () => clock.t,
    offerLoad: async (s) => (asked.load.push(s), o.load ?? false),
    chooseSide: async (s) => (asked.choose.push(s), o.choose ?? null),
    importSave: (t) => void imported.push(t),
    tooNew: () => void said.push('RELOAD'),
    keepLocal: () => void kept.push(storage.get(SAVE_KEY)!),
    say: (t) => void said.push(t),
  });
  return { w, storage, imported, kept, asked, said, clock, pull };
}

describe('O1 pull on start: only the cloud moved on', () => {
  it('offers the cloud save; Not now changes NOTHING (no upload, no import, same sync time, same local save)', async () => {
    const r = rig({ localAt: 100, cloudAt: 200, lastSync: 100, load: false });
    const before = r.storage.get(SAVE_KEY);
    expect(await r.pull.start()).toBe('declined');
    expect(r.asked.load).toHaveLength(1);
    expect(r.asked.load[0]!.cloud?.level).toBe(7); // O2 facts of the other side
    expect(r.asked.load[0]!.local?.level).toBe(3);
    expect(r.w.puts).toEqual([]);
    expect(r.imported).toEqual([]);
    expect(r.storage.get(SAVE_KEY)).toBe(before);
    expect(r.storage.get(CLOUD_LASTSYNC_KEY)).toBe('100');
    // Asked once per cloud save: the same cloud time is not asked again; a newer one is.
    expect(await r.pull.start()).toBe('declined');
    expect(r.asked.load).toHaveLength(1);
    r.w.cloudAt = 300;
    r.w.cloudText = file(300, 'cloud2');
    await r.pull.start();
    expect(r.asked.load).toHaveLength(2);
  });
  it('Load = the cloud save is imported, nothing is uploaded', async () => {
    const r = rig({ localAt: 100, cloudAt: 200, lastSync: 100, load: true });
    expect(await r.pull.start()).toBe('loaded');
    expect(r.imported).toHaveLength(1);
    expect(JSON.parse(r.imported[0]!).state.tag).toBe('cloud');
    expect(r.w.puts).toEqual([]);
    expect(r.w.cloudAt).toBe(200);
  });
  it('uses the save time from BEFORE this session wrote: the opening writes do not turn it into a conflict', async () => {
    // The game wrote at open (savedAt 500 > last sync), but the save it was opened from (100) was the synced one.
    const r = rig({ localAt: 500, bootAt: 100, cloudAt: 200, lastSync: 100 });
    await r.pull.start();
    expect(r.asked.load).toHaveLength(1);
    expect(r.asked.choose).toHaveLength(0);
  });
});

describe('O2 pull on start: both moved on', () => {
  it('asks the two-sided choice; Decide later changes nothing', async () => {
    const r = rig({ localAt: 150, cloudAt: 200, lastSync: 100, choose: null });
    expect(await r.pull.start()).toBe('declined');
    expect(r.asked.choose).toHaveLength(1);
    expect(r.asked.load).toHaveLength(0);
    expect(r.w.puts).toEqual([]);
    expect(r.imported).toEqual([]);
  });
  it('Keep this device = this save re-stamped above the cloud and uploaded; the running game is written, NEVER loaded back (27 Dec: that undid the seconds of the upload)', async () => {
    const r = rig({ localAt: 150, cloudAt: 200, lastSync: 100, choose: 'local' });
    expect(await r.pull.start()).toBe('kept');
    expect(r.w.puts).toHaveLength(1);
    expect(JSON.parse(r.w.cloudText!).state.tag).toBe('local');
    expect(r.imported).toEqual([]);
    expect(r.kept).toHaveLength(1);
  });
  it('Use the cloud save = the cloud save is loaded, nothing uploaded', async () => {
    const r = rig({ localAt: 150, cloudAt: 200, lastSync: 100, choose: 'cloud' });
    expect(await r.pull.start()).toBe('loaded');
    expect(r.w.puts).toEqual([]);
    expect(JSON.parse(r.imported[0]!).state.tag).toBe('cloud');
  });
  it('two saves with no shared past (a first login) are a choice, never a load', async () => {
    const r = rig({ localAt: 150, cloudAt: 200, lastSync: null });
    await r.pull.start();
    expect(r.asked.choose).toHaveLength(1);
  });
});

describe('O1 nothing to ask', () => {
  it('only this device moved on / equal / no cloud save: no card, no upload (the autosync does that)', async () => {
    for (const o of [{ localAt: 300, cloudAt: 200, lastSync: 200 }, { localAt: 200, cloudAt: 200, lastSync: 200 }, { localAt: 200, cloudAt: null, lastSync: null }]) {
      const r = rig(o);
      expect(await r.pull.start()).toBe('none');
      expect(r.asked.load.length + r.asked.choose.length).toBe(0);
      expect(r.w.puts).toEqual([]);
    }
  });
  it('not signed in: no call at all', async () => {
    const r = rig({ localAt: 100, cloudAt: 200, lastSync: 100, signedIn: false });
    expect(await r.pull.start()).toBe('skipped');
    expect(r.asked.load).toHaveLength(0);
  });
  it('the server away: failed quietly, nothing changed', async () => {
    const r = rig({ localAt: 100, cloudAt: 200, lastSync: 100, load: true });
    r.w.down = true;
    expect(await r.pull.start()).toBe('failed');
    expect(r.imported).toEqual([]);
  });
  it('the server goes away between the yes and the load: nothing is imported, the player is told', async () => {
    const r = rig({ localAt: 100, cloudAt: 200, lastSync: 100 });
    const cloud = createCloudSave({ baseUrl: 'https://server.test' }, r.storage, fakeServer(r.w));
    const imported: string[] = [];
    const said: string[] = [];
    const pull = createCloudPull({
      cloud,
      localText: () => r.storage.get(SAVE_KEY),
      bootLocalAt: 100,
      now: () => 0,
      offerLoad: async () => ((r.w.down = true), true),
      chooseSide: async () => null,
      importSave: (t) => void imported.push(t),
      tooNew: () => {},
      keepLocal: () => {},
      say: (t) => void said.push(t),
    });
    expect(await pull.start()).toBe('failed');
    expect(imported).toEqual([]);
    expect(said).toHaveLength(1);
  });
});

describe('O1 on return', () => {
  it('checks only after RETURN_CHECK_MS hidden, with the save time of the moment it was hidden', async () => {
    const r = rig({ localAt: 100, cloudAt: 100, lastSync: 100 });
    r.pull.hidden();
    r.clock.t += RETURN_CHECK_MS - 1;
    expect(await r.pull.visible()).toBe('skipped');
    r.pull.hidden();
    // Meanwhile: another device played, and this device's clock wrote the save by itself (guests, catch-up).
    r.w.cloudAt = 400;
    r.w.cloudText = file(400, 'phone');
    r.storage.set(SAVE_KEY, file(450, 'local-clock'));
    r.clock.t += RETURN_CHECK_MS;
    await r.pull.visible();
    expect(r.asked.load).toHaveLength(1);
    expect(r.asked.choose).toHaveLength(0);
    expect(await r.pull.visible()).toBe('skipped'); // once per hide
  });
});

describe('REVIEW 647: the same save time is not the same save', () => {
  it('equal timestamps with different saves require a choice on startup, and nothing goes up before it', async () => {
    const r = rig({ localAt: 100, cloudAt: 100, lastSync: null });
    expect(await r.pull.start()).toBe('declined');
    expect([r.asked.load.length, r.asked.choose.length]).toEqual([0, 1]);
    expect(r.storage.get(CLOUD_LASTSYNC_KEY)).toBeNull();
    const cloud = createCloudSave({ baseUrl: 'https://server.test' }, r.storage, fakeServer(r.w));
    expect(await cloud.pushIfAhead(file(200, 'local', 4))).toEqual({ ok: true, action: 'behind' });
    expect(r.w.puts).toEqual([]);
  });
  it('a matching backup cannot authorize a different active save at the same time', async () => {
    const r = rig({ localAt: 100, cloudAt: 100, lastSync: null });
    r.storage.set(SAVE_BACKUP_KEY, r.w.cloudText!);
    expect(await r.pull.start()).toBe('declined');
    expect(r.storage.get(CLOUD_PROOF_KEY)).toBeNull();
    expect(r.w.puts).toEqual([]);
  });
  it('really the same save: nothing is asked, also when the game wrote its own save again since it opened (then the backup is the opened one)', async () => {
    for (const at of [SAVE_KEY, SAVE_BACKUP_KEY]) {
      const r = rig({ localAt: 100, cloudAt: 100, lastSync: null });
      if (at === SAVE_BACKUP_KEY) r.storage.set(SAVE_KEY, file(150, 'local', 3));
      r.storage.set(at, r.w.cloudText!);
      expect(await r.pull.start()).toBe('none');
      expect(r.storage.get(CLOUD_LASTSYNC_KEY)).toBe('100');
    }
  });
});

describe('SAVE SAFETY property: without a yes nothing changes', () => {
  it('for any save times and any refusal, no upload, no import, the local save and the sync time stay', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.option(fc.integer({ min: 1, max: 40 }), { nil: null }),
        fc.option(fc.integer({ min: 1, max: 40 }), { nil: null }),
        fc.option(fc.integer({ min: 1, max: 40 }), { nil: null }),
        async (localAt, cloudAt, lastSync) => {
          const r = rig({ localAt, cloudAt, lastSync, load: false, choose: null });
          const before = { save: r.storage.get(SAVE_KEY), last: r.storage.get(CLOUD_LASTSYNC_KEY), cloud: r.w.cloudText };
          await r.pull.start();
          r.pull.hidden();
          r.clock.t += RETURN_CHECK_MS;
          await r.pull.visible();
          expect(r.w.puts).toEqual([]);
          expect(r.imported).toEqual([]);
          expect(r.storage.get(SAVE_KEY)).toBe(before.save);
          expect(r.storage.get(CLOUD_LASTSYNC_KEY)).toBe(before.last); // the two saves differ here, also when their times are equal
          expect(r.w.cloudText).toBe(before.cloud);
        },
      ),
      { numRuns: 200 },
    );
  });
  it('a yes to LOAD never uploads: the cloud save is never overwritten by the load path', async () => {
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 1, max: 40 }), fc.integer({ min: 1, max: 40 }), fc.integer({ min: 1, max: 40 }), async (localAt, cloudAt, lastSync) => {
        const r = rig({ localAt, cloudAt, lastSync, load: true, choose: 'cloud' });
        await r.pull.start();
        expect(r.w.puts).toEqual([]);
        expect(r.w.cloudAt).toBe(cloudAt);
      }),
      { numRuns: 200 },
    );
  });
});
