// SAVE SAFETY (27 Dec, audit saves-en-geld.md): two tabs, a slow device clock, gifts that could not be stored. Nothing owned may go.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyChange, createNewPlayer, FORGE, readSave, SAVE_BACKUP_KEY, SAVE_VERSION, saveKey, toSaveText, type GiftItem, type MaterialId } from '@pixel-hotel/shared';
import { CLOUD_PROOF_KEY, CLOUD_LASTSYNC_KEY, CLOUD_LASTSYNC_USER_KEY, CLOUD_SESSION_KEY, createCloudSave } from './cloudSave.ts';
import { LocalGameAPI } from './localGameAPI.ts';
import { createCloudPull, type PullSides } from './cloudPull.ts';
import { recipeViewer } from './recipeViewer.ts';
import { NOT_BOUGHT_NOTICE, NOT_MADE_NOTICE, notMadeNotice, replaceSave, SAVE_TAB_KEY } from './safeLoad.ts';
import { memoryStorage } from './saveStorage.ts';
import { takeOverTab, type TabDeps } from './tabGuard.ts';

const start = (gems = 0): string => {
  const s = { ...createNewPlayer(undefined, 0), playerCreated: true };
  return toSaveText(gems ? applyChange(s, { reason: 'debug', gems }, 1)! : s, 1000);
};
const earn = (api: LocalGameAPI, n = 1, id = 'turnip'): void => void api.commit(applyChange(api.state, { reason: 'debug', materials: { [id]: n } }, 2)!);
const stored = (st: ReturnType<typeof memoryStorage>) => {
  const r = readSave(st.data.get(saveKey())!);
  if (!r.ok) throw new Error(r.problem);
  return r.state;
};
const turnips = (s: { player: { materials: Partial<Record<MaterialId, number>> } }): number => s.player.materials.turnip ?? 0;

describe('two tabs on one save', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  const two = () => {
    const st = memoryStorage({ [saveKey()]: start() });
    const a = LocalGameAPI.open(st, () => 5000, () => 0.5).api;
    earn(a, 3);
    const b = LocalGameAPI.open(st, () => 6000, () => 0.5).api;
    return { st, a, b };
  };

  it('the old tab never writes over what the new tab earned, now or later', () => {
    const { st, a, b } = two();
    const had = turnips(b.state);
    earn(b, 5);
    earn(a, 1);
    a.saveSoon();
    vi.advanceTimersByTime(5000);
    a.confirmStarted();
    expect(turnips(stored(st))).toBe(had + 5);
    expect(a.save()).toBe(false);
    earn(b, 1);
    expect(turnips(stored(st))).toBe(had + 6);
  });

  it('a thing given away in one tab does not come back from the other', async () => {
    const { st, a, b } = two();
    const had = turnips(b.state);
    expect(await b.giftTake({ kind: 'material', id: 'turnip' }, 'Anna', 'abcdefgh12')).toBe(true);
    a.save();
    expect(turnips(stored(st))).toBe(had - 1);
    // and the stopped tab cannot send its old copy either
    expect(await a.giftTake({ kind: 'material', id: 'turnip' }, 'Anna', 'abcdefgh13')).toBe(false);
  });

  it('asked to give way, the old tab first writes what was still waiting, then stops and says so once', () => {
    const st = memoryStorage({ [saveKey()]: start() });
    const a = LocalGameAPI.open(st, () => 5000, () => 0.5).api;
    let told = 0;
    a.onTakenOver(() => told++);
    a.commitSoon(applyChange(a.state, { reason: 'debug', materials: { turnip: 4 } }, 2)!);
    a.giveWay();
    a.giveWay();
    expect(told).toBe(1);
    expect(turnips(stored(st))).toBe(turnips(a.state));
    const b = LocalGameAPI.open(st, () => 6000, () => 0.5).api;
    expect(turnips(b.state)).toBe(turnips(a.state));
    b.giveWay();
    expect(told).toBe(1);
  });

  it('a cleared mark or a full storage never stops a lone tab', () => {
    const st = memoryStorage({ [saveKey()]: start(), [SAVE_TAB_KEY]: 'an-old-tab' });
    const set = st.set;
    st.set = (k, v) => k !== SAVE_TAB_KEY && set(k, v);
    const a = LocalGameAPI.open(st, () => 5000, () => 0.5).api;
    expect(a.save()).toBe(true);
    st.remove(SAVE_TAB_KEY);
    expect(a.save()).toBe(true);
  });

  it('three tabs: the third waits for the one that plays, not for the one that stopped earlier', async () => {
    const st = memoryStorage({ [saveKey()]: start() });
    const channels: NonNullable<TabDeps['channel']>[] = [];
    let held: (() => void) | null = null;
    /** One page as main.ts opens it; `lateMs` = how long a busy page takes to hear the others. */
    const page = async (lateMs: number): Promise<LocalGameAPI> => {
      let opened: LocalGameAPI | null = null;
      const channel: NonNullable<TabDeps['channel']> = {
        onmessage: null,
        postMessage: (data) => { for (const c of channels) if (c !== channel) c.onmessage?.call({} as BroadcastChannel, { data } as MessageEvent); },
      };
      channels.push(channel);
      await takeOverTab(() => opened?.giveWay() ?? false, {
        channel,
        taken: async () => held !== null,
        hold: (lost) => { const before = held; held = lost; if (before) setTimeout(before, 0); },
        wait: (ms) => new Promise((ok) => setTimeout(ok, ms)),
      });
      const hear = channel.onmessage!;
      channel.onmessage = (e) => (lateMs ? void setTimeout(() => hear.call({} as BroadcastChannel, e), lateMs) : hear.call({} as BroadcastChannel, e));
      opened = LocalGameAPI.open(st, () => 5000, () => 0.5).api;
      return opened;
    };
    const next = async (lateMs: number): Promise<LocalGameAPI> => {
      const p = page(lateMs);
      await vi.advanceTimersByTimeAsync(3000);
      return p;
    };
    const a = await next(0);
    const b = await next(50);
    expect(a.takenOver).toBe(true);
    const had = turnips(b.state);
    b.commitSoon(applyChange(b.state, { reason: 'debug', materials: { turnip: 7 } }, 2)!); // the last harvest, not written yet
    const third = page(0);
    await vi.advanceTimersByTimeAsync(49);
    expect(b.takenOver).toBe(false);
    await vi.advanceTimersByTimeAsync(3000);
    const c = await third;
    expect(b.takenOver).toBe(true);
    expect(turnips(c.state)).toBe(had + 7);
    expect(turnips(stored(st))).toBe(had + 7);
  });

  // REVIEW 640, point 3: a tab that is stuck for a moment never hears the question; what it earned must be on the device already.
  it('money is written at once: a stuck tab that never answers loses none', () => {
    const { st, a } = two();
    const c = LocalGameAPI.open(st, () => 7000, () => 0.5).api; // the tab that plays now
    expect(a.save()).toBe(false);
    const had = c.state.player.wallet.gems;
    c.commitSoon(applyChange(c.state, { reason: 'debug', gems: 12 }, 2)!);
    expect(c.savePending).toBe(false);
    const d = LocalGameAPI.open(st, () => 8000, () => 0.5).api;
    vi.advanceTimersByTime(5000);
    expect(d.state.player.wallet.gems).toBe(had + 12);
    expect(stored(st).player.wallet.gems).toBe(had + 12);
  });
  it('a full storage does not write again at every hit after money came in', () => {
    const { st, b } = two();
    let tries = 0;
    st.set = (k) => (k === saveKey() && tries++, false);
    b.commitSoon(applyChange(b.state, { reason: 'debug', gems: 12 }, 2)!);
    for (let i = 0; i < 5; i++) b.commitSoon(applyChange(b.state, { reason: 'debug', materials: { turnip: 1 } }, 2)!);
    expect(tries).toBe(1);
  });

  it('the save tools of the old tab change nothing', () => {
    const { st, a, b } = two();
    earn(b, 5);
    b.confirmStarted();
    const before = new Map(st.data);
    expect(a.importSave(start(50)).ok).toBe(false);
    expect(a.restoreBackup().ok).toBe(false);
    a.newGame();
    expect(st.data).toEqual(before);
  });
});

describe('a device clock that runs behind', () => {
  const T = 2_000_000;
  /** A server that keeps the newest savedAt (server/src/saves.ts). */
  function server(text: string) {
    const w = { at: (JSON.parse(text) as { savedAt: number }).savedAt, text };
    const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
    const fetchFn = (async (url: string, init?: RequestInit) => {
      const path = new URL(url).pathname;
      if (path === '/api/save/meta') return json(200, { proof: 'tester.' + w.at, savedAt: w.at });
      if (init?.method !== 'PUT') return json(200, { proof: 'tester.' + w.at, savedAt: w.at, save: JSON.parse(w.text) });
      const at = (JSON.parse(String(init.body)) as { savedAt: number }).savedAt;
      if (new URL(url).searchParams.get('proof') !== 'tester.' + w.at || at <= w.at) return json(409, { error: 'newer_on_server' });
      w.at = at;
      w.text = String(init.body);
      return json(200, { proof: 'tester.' + at, savedAt: at });
    }) as unknown as typeof fetch;
    return { w, fetchFn };
  }
  const session = { [CLOUD_PROOF_KEY]: JSON.stringify({ savedAt: T, proof: 'tester.' + T }), [CLOUD_SESSION_KEY]: JSON.stringify({ token: 'T', username: 'Tester' }), [CLOUD_LASTSYNC_KEY]: String(T), [CLOUD_LASTSYNC_USER_KEY]: 'tester' };
  const at = (n: number): string => JSON.stringify({ ...(JSON.parse(start()) as object), savedAt: n });

  it('keeps saving online after a cloud save from a later clock was loaded', async () => {
    const st = memoryStorage({ ...session, [saveKey()]: at(T) });
    const { w, fetchFn } = server(at(T));
    const cloud = createCloudSave({ baseUrl: 'https://server.test' }, st, fetchFn);
    const api = LocalGameAPI.open(st, () => T - 3_600_000, () => 0.5).api;
    for (let i = 1; i <= 3; i++) {
      earn(api);
      expect(await cloud.pushIfAhead(st.get(saveKey()))).toEqual({ ok: true, action: 'uploaded' });
      const up = readSave(w.text);
      expect(up.ok && turnips(up.state)).toBe(turnips(api.state));
    }
  });

  // REVIEW 27 DEC: the slow-clock rule took an older backup for play on a slow clock and wrote it over the better cloud save.
  const older = (n: number, turnip: number): string => {
    const s = applyChange({ ...createNewPlayer(undefined, 0), playerCreated: true }, { reason: 'debug', materials: { turnip } }, 1)!;
    return JSON.stringify({ ...(JSON.parse(toSaveText(s, n)) as object), savedAt: n });
  };
  it.each([true, false])('matching recovery still needs consent before uploading, writable proof=%s', async writable => {
    const copy = older(T, 90);
    const st = memoryStorage({ ...session, [saveKey()]: '{broken', [SAVE_BACKUP_KEY]: copy });
    const write = st.set;
    if (!writable) st.set = (key, value) => key !== CLOUD_PROOF_KEY && write(key, value);
    const { w, fetchFn } = server(copy);
    const cloud = createCloudSave({ baseUrl: 'https://server.test' }, st, fetchFn);
    const { api } = LocalGameAPI.open(st, () => T + 1000);
    api.confirmStarted();
    expect(await cloud.checkCloud(api.openedSavedAt)).toMatchObject({ action: 'conflict' });
    earn(api);
    expect(await cloud.pushIfAhead(st.get(saveKey()))).toMatchObject({ action: 'behind' });
    expect(w.text).toBe(copy);
    const reopened = memoryStorage(Object.fromEntries(st.data));
    LocalGameAPI.open(reopened, () => T + 2000);
    const next = createCloudSave({ baseUrl: 'https://server.test' }, reopened, fetchFn);
    expect(await next.syncNow(reopened.get(saveKey()))).toMatchObject({ action: 'conflict' });
    expect(await next.resolve('local', reopened.get(saveKey()), T + 3000)).toMatchObject({ action: 'kept' });
    expect(w.at).toBeGreaterThan(T);
    expect(await next.checkCloud(w.at)).toMatchObject({ action: 'none' });
  });
  const missing: [string, Record<string, string>][] = [
    ['a damaged save, opened from the backup', { [saveKey()]: '{broken', [SAVE_BACKUP_KEY]: older(T - 5000, 1) }],
    ['a save that is gone, opened from the backup', { [SAVE_BACKUP_KEY]: older(T - 5000, 1) }],
    ['a damaged save, opened from an older version', { [saveKey()]: '{broken', [saveKey(SAVE_VERSION - 1)]: older(T - 5000, 1) }],
    ['a save that is gone, an old version left behind', { [saveKey(SAVE_VERSION - 1)]: older(T - 5000, 1) }],
    ['nothing readable, a new game', { [saveKey()]: '{broken', [SAVE_BACKUP_KEY]: '{broken' }],
    ['no save at all, a new game', {}],
  ];
  it.each(missing)('%s: nothing goes up until the player chose, also after a reload; both games stay reachable', async (_n, init) => {
    for (const cloudAt of [T, T + 5000]) {
      const st = memoryStorage({ ...session, ...init });
      const best = older(cloudAt, 90);
      const { w, fetchFn } = server(best);
      let api = LocalGameAPI.open(st, () => T + 60_000, () => 0.5).api;
      const opened = api.openedSavedAt;
      const cloud = createCloudSave({ baseUrl: 'https://server.test' }, st, fetchFn);
      const asked: PullSides[] = [];
      const pull = createCloudPull({
        cloud, localText: () => st.get(saveKey()), bootLocalAt: opened, now: () => T + 60_000,
        offerLoad: async (s) => (asked.push(s), false), chooseSide: async (s) => (asked.push(s), null),
        importSave: () => {}, tooNew: () => {}, keepLocal: () => {}, say: () => {},
      });
      earn(api);
      expect(await cloud.pushIfAhead(st.get(saveKey()))).toEqual({ ok: true, action: 'behind' }); // autosync faster than the card
      expect(await pull.start()).toBe('declined');
      expect(asked).toHaveLength(1);
      if (opened !== null) expect(asked[0]!.localAt).toBe(opened); // shown with its real age, so the cloud is the suggested one
      api = LocalGameAPI.open(st, () => T + 90_000, () => 0.5).api;
      earn(api);
      expect(await cloud.pushIfAhead(st.get(saveKey()))).toEqual({ ok: true, action: 'behind' });
      expect(w.text).toBe(best);
      const got = await cloud.resolve('cloud', st.get(saveKey()), T + 90_000);
      expect(got.ok && got.action === 'download' && got.text).toBe(JSON.stringify(JSON.parse(best)));
      // keeping this device is still possible, as the player's own choice
      expect(await cloud.resolve('local', st.get(saveKey()), T + 90_000)).toMatchObject({ ok: true, action: 'kept' });
    }
  });
  it('a matching backup with no failed read still syncs normally', async () => {
    const st = memoryStorage({ ...session, [SAVE_BACKUP_KEY]: older(T, 90) });
    const { w, fetchFn } = server(older(T, 90));
    const cloud = createCloudSave({ baseUrl: 'https://server.test' }, st, fetchFn);
    const api = LocalGameAPI.open(st, () => T + 60_000, () => 0.5).api;
    expect(await cloud.checkCloud(api.openedSavedAt)).toMatchObject({ ok: true, action: 'none' });
    expect(await cloud.pushIfAhead(st.get(saveKey()))).toEqual({ ok: true, action: 'uploaded' });
    expect(w.at).toBeGreaterThan(T);
  });
  it('the backup chosen on the start-error screen asks too', async () => {
    const st = memoryStorage({ ...session, [saveKey()]: at(T) });
    expect(replaceSave(st, older(T - 5000, 1))).toBe(true);
    const { fetchFn } = server(older(T, 90));
    const cloud = createCloudSave({ baseUrl: 'https://server.test' }, st, fetchFn);
    LocalGameAPI.open(st, () => T + 60_000, () => 0.5);
    expect(await cloud.pushIfAhead(st.get(saveKey()))).toEqual({ ok: true, action: 'behind' });
  });
  it('a normal update of the game (the save under the older version) still goes up by itself', async () => {
    const st = memoryStorage({ ...session, [saveKey(SAVE_VERSION - 1)]: older(T, 90) });
    const { fetchFn } = server(older(T, 90));
    const cloud = createCloudSave({ baseUrl: 'https://server.test' }, st, fetchFn);
    LocalGameAPI.open(st, () => T + 60_000, () => 0.5);
    expect(await cloud.pushIfAhead(st.get(saveKey()))).toEqual({ ok: true, action: 'uploaded' });
  });

  // REVIEW 640, point 2: an old page played on its older copy and synced THAT; the newer copy must not go up over it as if it were a slow clock.
  it('the sync time of an older version\'s copy does not count for this one: the player is asked, the cloud stays', async () => {
    const synced = T + 5000;
    const st = memoryStorage({ ...session, [CLOUD_LASTSYNC_KEY]: String(synced), [saveKey()]: older(T, 40), [saveKey(SAVE_VERSION - 1)]: older(synced, 90) });
    const { w, fetchFn } = server(older(synced, 90));
    const cloud = createCloudSave({ baseUrl: 'https://server.test' }, st, fetchFn);
    const api = LocalGameAPI.open(st, () => T + 60_000, () => 0.5).api;
    expect(turnips(api.state)).toBeLessThan(90);
    expect(await cloud.pushIfAhead(st.get(saveKey()))).toEqual({ ok: true, action: 'behind' });
    expect(await cloud.checkCloud(api.openedSavedAt)).toMatchObject({ ok: true, action: 'conflict' });
    expect(w.text).toBe(older(synced, 90));
  });

  it('a device that is already stuck is not offered its own older cloud save, and heals', async () => {
    const st = memoryStorage({ ...session, [saveKey()]: at(T - 3_000_000 + 2_000_000) });
    const { fetchFn } = server(at(T));
    const cloud = createCloudSave({ baseUrl: 'https://server.test' }, st, fetchFn);
    const api = LocalGameAPI.open(st, () => T - 900_000, () => 0.5).api;
    expect(await cloud.checkCloud(api.openedSavedAt)).toMatchObject({ ok: true, action: 'none' });
    expect(await cloud.pushIfAhead(st.get(saveKey()))).toEqual({ ok: true, action: 'uploaded' });
  });

  it('a clock that once ran ahead leaves no future stamp behind (the server refuses those)', () => {
    const st = memoryStorage({ ...session, [saveKey()]: at(T + 9_000_000) });
    LocalGameAPI.open(st, () => T + 77, () => 0.5).api.save();
    expect(JSON.parse(st.data.get(saveKey())!).savedAt).toBe(T + 77);
  });

  it('a normal clock is stamped as it is', () => {
    const st = memoryStorage({ ...session, [saveKey()]: at(T) });
    LocalGameAPI.open(st, () => T + 77, () => 0.5).api.save();
    expect(JSON.parse(st.data.get(saveKey())!).savedAt).toBe(T + 77);
  });
});

describe('an opened gift is only confirmed when it is really kept', () => {
  const turnip: GiftItem = { kind: 'material', id: 'turnip' };
  it('storage full: every try says not_saved until the write works, and it is added once', async () => {
    const st = memoryStorage({ [saveKey()]: start() });
    const api = LocalGameAPI.open(st, () => 5000, () => 0.5).api;
    const had = turnips(api.state);
    const set = st.set;
    st.set = () => false;
    expect(await api.giftReceive(9, turnip)).toBe('not_saved');
    expect(await api.giftReceive(9, turnip)).toBe('not_saved');
    st.set = set;
    expect(await api.giftReceive(9, turnip)).toBe('had');
    expect(turnips(stored(st))).toBe(had + 1);
  });
  it('a thing this build does not know is not confirmed', async () => {
    const api = LocalGameAPI.open(memoryStorage({ [saveKey()]: start() }), () => 5000, () => 0.5).api;
    expect(await api.giftReceive(9, { kind: 'material', id: 'from_a_newer_build' as MaterialId })).toBe('unknown');
    expect(await api.giftReceive(10, { kind: 'furniture', typeId: 'from_a_newer_build' })).toBe('unknown');
  });
  it('a gift that cannot be written as taken is not sent', async () => {
    const st = memoryStorage({ [saveKey()]: start() });
    const api = LocalGameAPI.open(st, () => 5000, () => 0.5).api;
    earn(api);
    const had = turnips(api.state);
    st.set = () => false;
    expect(await api.giftTake(turnip, 'Anna', 'abcdefgh12')).toBe(false);
    expect(turnips(api.state)).toBe(had);
    expect(await api.giftsOut()).toEqual([]);
  });
});

describe('a save that is only tried', () => {
  it('a refused import leaves the lists on the recipes of the game that goes on', () => {
    const st = memoryStorage({ [saveKey()]: start() });
    const api = LocalGameAPI.open(st, () => 5000, () => 0.5).api;
    expect(recipeViewer()).toBe(api.state.player);
    const set = st.set;
    st.set = () => false; // no room: the current game cannot be kept, so nothing is imported
    const other = createNewPlayer(undefined, 0);
    expect(api.importSave(toSaveText({ ...other, player: { ...other.player, recipes: ['of-the-other-save'] } }, 1)).ok).toBe(false);
    expect(recipeViewer()).toBe(api.state.player);
    expect(api.canStart({ ...other, rooms: null } as never)).toBe(false); // also when the trial breaks
    expect(recipeViewer()).toBe(api.state.player);
    st.set = set;
    expect(api.importSave(toSaveText(other, 1)).ok).toBe(true);
    expect(recipeViewer()).toBe(api.state.player);
  });
});

describe('two tabs in the same moment (review 618)', () => {
  it('a tab whose mark was replaced while it opened does not take the other mark for its own', () => {
    const st = memoryStorage({ [saveKey()]: start() });
    const set = st.set;
    let b: LocalGameAPI | null = null;
    st.set = (k, v) => {
      const ok = set(k, v);
      if (k === SAVE_TAB_KEY && !b) {
        st.set = set;
        b = LocalGameAPI.open(st, () => 6000, () => 0.5).api;
      }
      return ok;
    };
    const a = LocalGameAPI.open(st, () => 5000, () => 0.5).api;
    const had = turnips(b!.state);
    earn(b!, 5);
    earn(a, 1);
    expect(a.takenOver).toBe(true);
    expect(turnips(stored(st))).toBe(had + 5);
  });
  it('another tab opens between the check and the write: the gift is not sent from here', async () => {
    const st = memoryStorage({ [saveKey()]: start() });
    const a = LocalGameAPI.open(st, () => 5000, () => 0.5).api;
    earn(a, 1);
    const set = st.set;
    let b: LocalGameAPI | null = null;
    st.set = (k, v) => {
      st.set = set;
      b = LocalGameAPI.open(st, () => 6000, () => 0.5).api; // it read the save from before the gift
      return set(k, v);
    };
    expect(await a.giftTake({ kind: 'material', id: 'turnip' }, 'Anna', 'abcdefgh12')).toBe(false);
    expect(b).not.toBeNull();
    expect(a.takenOver).toBe(true);
  });
});

describe('a gift is written once (review 618)', () => {
  const turnip: GiftItem = { kind: 'material', id: 'turnip' };
  it('refused = the device does not hold it as sent either', async () => {
    const st = memoryStorage({ [saveKey()]: start() });
    const api = LocalGameAPI.open(st, () => 5000, () => 0.5).api;
    earn(api);
    const set = st.set;
    let writes = 0;
    st.set = (k, v) => ++writes < 2 && set(k, v); // only the first write fits
    const sent = await api.giftTake(turnip, 'Anna', 'abcdefgh12');
    expect(writes).toBe(1);
    expect(sent).toBe(true);
    expect(stored(st).player.gifts?.out).toHaveLength(1);
  });
  it('a change that is refused before the write is no gift', async () => {
    const st = memoryStorage({ [saveKey()]: start() });
    const api = LocalGameAPI.open(st, () => 5000, () => 0.5).api;
    earn(api);
    vi.spyOn(api, 'commit').mockReturnValue(false as never);
    expect(await api.giftTake(turnip, 'Anna', 'abcdefgh12')).toBe(false);
  });
});

describe('a purchase counts only when it is stored (review 618)', () => {
  const buys: [string, (a: LocalGameAPI) => Promise<unknown>][] = [
    ['pack', (a) => a.openPack('random_blocks')],
    ['seeds', (a) => a.buySeeds('turnip_seed', 1)],
    ['blocks', (a) => a.buyBlocks('dirt', 1)],
    ['furniture', (a) => a.buyCatalog('chair')],
    ['potion', (a) => a.buyGear('health_potion')],
  ];
  it.each(buys)('%s: a failed write refuses it, says so, and leaves gems, bag and quest gains alone', async (_n, buy) => {
    const st = memoryStorage({ [saveKey()]: start(5000) });
    const api = LocalGameAPI.open(st, () => 5000, () => 0.5).api;
    const told: string[] = [];
    api.onSaveTrouble((m) => told.push(m));
    const before = api.snapshot();
    const set = st.set;
    st.set = () => false;
    expect(await buy(api)).toBeNull();
    expect(api.snapshot()).toEqual(before);
    expect(await api.takeGains()).toEqual([]);
    await new Promise((ok) => setTimeout(ok, 5));
    expect(told.at(-1)).toBe(NOT_BOUGHT_NOTICE);
    st.set = set;
    expect(await buy(api)).not.toBeNull();
    expect(stored(st).player.wallet.gems).toBe(api.state.player.wallet.gems);
    expect(api.state.player.wallet.gems).not.toBe(before.player.wallet.gems);
  });
  it('a Max smelt that meets a full storage halfway says how many were made; the rest is not used up', async () => {
    const st = memoryStorage({ [saveKey()]: start(5000) });
    const api = LocalGameAPI.open(st, () => 5000, () => 0.5).api;
    api.commit(applyChange(api.state, { reason: 'debug', materials: { copper_ore: 30 } }, 2)!);
    const told: string[] = [];
    api.onSaveTrouble((m) => told.push(m));
    const set = st.set;
    let made = 0;
    for (let i = 0; i < 5; i++) {
      if (i === 2) st.set = () => false;
      if (!(await api.smelt('copper_bar', made))) break;
      made++;
    }
    await new Promise((ok) => setTimeout(ok, 5));
    st.set = set;
    expect(made).toBe(2);
    expect(told.at(-1)).toBe(notMadeNotice(2));
    expect(notMadeNotice(2)).toMatch(/^2 made and saved\. The rest was not made or used up/);
    expect(notMadeNotice(0)).toBe(NOT_MADE_NOTICE);
    const { materials } = stored(st).player;
    expect([materials.copper_bar, materials.copper_ore]).toEqual([2, 30 - 2 * FORGE.orePerBar]);
  });
  it('a browser that stores nothing at all can still be played in: buying works for this visit', async () => {
    const st = memoryStorage();
    st.set = () => false;
    const api = LocalGameAPI.open(st, () => 5000, () => 0.5).api;
    api.commit(applyChange(api.state, { reason: 'debug', gems: 5000 }, 2)!);
    expect(await api.openPack('random_blocks')).not.toBeNull();
  });
  it('a write that failed stays waiting and goes out at the next flush', () => {
    const st = memoryStorage({ [saveKey()]: start() });
    const api = LocalGameAPI.open(st, () => 5000, () => 0.5).api;
    const set = st.set;
    st.set = () => false;
    earn(api, 4);
    st.set = set;
    api.flushSave(); // what hiding the page does
    expect(turnips(stored(st))).toBe(turnips(api.state));
  });
});

describe('a backup that cannot be put back (review 618)', () => {
  it('is refused, and both the game and the backup stay', () => {
    const backup = start(777);
    const st = memoryStorage({ [saveKey()]: start(), [SAVE_BACKUP_KEY]: backup });
    const api = LocalGameAPI.open(st, () => 5000, () => 0.5).api;
    const before = api.snapshot();
    const set = st.set;
    st.set = (k, v) => k !== saveKey() && set(k, v);
    expect(api.restoreBackup().ok).toBe(false);
    expect(api.snapshot()).toEqual(before);
    expect(st.get(SAVE_BACKUP_KEY)).toBe(backup);
  });
});

describe('a full storage right after a new game version', () => {
  it('a player with only an older save cannot buy what would be gone after a reload', () => {
    const old = saveKey(SAVE_VERSION - 1);
    const st = memoryStorage({ [old]: start(50) });
    const full = { ...st, set: (k: string, v: string): boolean => (k === saveKey() ? false : st.set(k, v)) };
    const api = LocalGameAPI.open(full, () => 5000, () => 0.5).api;
    const before = api.state;
    expect(api.commitPaid(applyChange(api.state, { reason: 'debug', gems: -10 }, 2)!)).toBe(false);
    expect(api.state).toBe(before);
  });
});
