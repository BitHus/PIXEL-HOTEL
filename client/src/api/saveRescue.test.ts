// SAVE RESCUE (2 Jan): a game or a copy of it must survive a partial read, a failed import, an older version played on, and a late upload.
import { afterEach, expect, it, vi } from 'vitest';
import { createNewPlayer, readSave, SAVE_BACKUP_KEY, SAVE_VERSION, saveKey, toSaveText } from '@pixel-hotel/shared';
import { CLOUD_LASTSYNC_KEY, CLOUD_LASTSYNC_USER_KEY, CLOUD_PROOF_KEY, CLOUD_SESSION_KEY, createCloudSave, requireCloudChoice } from './cloudSave.ts';
import { LocalGameAPI } from './localGameAPI.ts';
import { presentSaveKeys } from './epoch.ts';
import { backBeforeCloud, replaceKeeping } from './beforeCloud.ts';
import { damagedKeys, keepCopy, laterPlay, laterPlayLoaded, recoveryKeys, replaceSave } from './safeLoad.ts';
import { recipeViewer } from './recipeViewer.ts';
import { memoryStorage, SAVE_TAB_KEY } from './saveStorage.ts';

afterEach(() => void vi.restoreAllMocks());

const now = () => 5000;
const oldKey = saveKey(SAVE_VERSION - 1);
function game(at: number, { version = SAVE_VERSION, partial = false, turnips = 0 } = {}): string {
  const s = createNewPlayer(undefined, 1);
  s.player.materials = { turnip: turnips };
  const file = JSON.parse(toSaveText({ ...s, playerCreated: true }, at));
  file.version = version;
  if (partial) file.state.items[0].typeId = 'from_the_future';
  return JSON.stringify(file);
}
const session = { [CLOUD_SESSION_KEY]: JSON.stringify({ token: 'T', username: 'Ann' }) };

const conditions = ['good', 'partial', 'broken'] as const;
const imports = [false, true].flatMap(full => conditions.flatMap(main => conditions.flatMap(backup =>
  (['file', 'cloud'] as const).flatMap(source => [false, true].map(fail => ({ full, main, backup, source, fail }))))));

it.each(imports)('full=$full main=$main backup=$backup import=$source fails=$fail', ({ full, main, backup, source, fail }) => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const raw = (kind: typeof conditions[number], at: number) =>
    kind === 'broken' ? `{broken${at}` : game(at, { partial: kind === 'partial', turnips: at });
  const st = memoryStorage({ [saveKey()]: raw(main, 10), [SAVE_BACKUP_KEY]: raw(backup, 20) });
  const originals = recoveryKeys().slice(0, full ? 5 : 1).map((key, i) => {
    const text = game(30 + i, { turnips: 30 + i });
    st.set(key, text);
    return [key, text] as const;
  });
  let blocked = false;
  const storage = { ...st, set: (k: string, v: string) => !(blocked && k === saveKey()) && st.set(k, v) };
  const { api } = LocalGameAPI.open(storage, now);
  api.confirmStarted();
  expect(api.save()).toBe(true);
  const before = new Map(st.data);
  const incoming = game(50, { turnips: 50 });
  blocked = fail;
  const ok = source === 'file' ? replaceSave(storage, incoming) : api.importSave(incoming).ok;
  expect(ok).toBe(!fail);
  expect(st.get(SAVE_BACKUP_KEY)).toBe(before.get(SAVE_BACKUP_KEY));
  if (fail) expect(st.data).toEqual(before);
  else {
    const reopened = LocalGameAPI.open(storage, now).api;
    expect(reopened.state.player.materials.turnip).toBe(50);
    reopened.confirmStarted();
  }
  // At most the main, backup and running game can have entered the ring, oldest out first.
  const retained = originals.map(([key, text]) => st.get(key) === text);
  const first = retained.indexOf(true);
  expect(first).toBeGreaterThanOrEqual(0);
  expect(first).toBeLessThanOrEqual(full ? 3 : 0);
  expect(retained.slice(first).every(Boolean)).toBe(true);
});
const synced = (at: number) => ({
  ...session, [CLOUD_LASTSYNC_KEY]: String(at), [CLOUD_LASTSYNC_USER_KEY]: 'ann', [CLOUD_PROOF_KEY]: JSON.stringify({ savedAt: at, proof: 'ann.old' }),
});
/** A cloud that holds `text`; `gate` holds back the answer to the first look. */
function server(text: string, gate?: Promise<void>) {
  const w = { text, puts: 0 };
  const fetchFn = (async (url: string, init?: RequestInit) => {
    if (init?.method === 'PUT') {
      w.puts++;
      w.text = String(init.body);
      return Response.json({ savedAt: JSON.parse(w.text).savedAt, proof: 'ann.new' });
    }
    if (String(url).endsWith('/meta')) await gate;
    const save = JSON.parse(w.text);
    return Response.json({ save, savedAt: save.savedAt, version: save.version, proof: 'ann.old' });
  }) as unknown as typeof fetch;
  return { w, fetchFn };
}
const cfg = { baseUrl: 'https://server.test' };

it.each(['pushIfAhead', 'syncNow', 'checkCloud', 'legacy'] as const)('a late %s comparison cannot cancel another tab’s choice', async method => {
  const raw = game(1000);
  const st = memoryStorage({ ...synced(1000), [saveKey()]: raw, [SAVE_BACKUP_KEY]: raw });
  if (method === 'legacy' || method === 'checkCloud') st.remove(CLOUD_PROOF_KEY);
  if (method === 'checkCloud') st.remove(CLOUD_LASTSYNC_KEY);
  const { w, fetchFn } = server(raw);
  let compared = false;
  const cloud = createCloudSave(cfg, st, async (url, init) => {
    const response = await fetchFn(url, init);
    if (!compared && String(url).endsWith('/save')) {
      compared = true;
      st.set(SAVE_TAB_KEY, 'other');
      st.set(saveKey(), game(3000, { turnips: 3 }));
      requireCloudChoice(st);
    }
    return response;
  });
  if (method === 'checkCloud') await cloud.checkCloud(1000);
  else if (method === 'syncNow') await cloud.syncNow(raw);
  else await cloud.pushIfAhead(raw);
  expect(compared).toBe(true);
  const next = createCloudSave(cfg, st, fetchFn);
  expect(await next.checkCloud(1000)).toMatchObject({ action: 'conflict' });
  expect(await next.pushIfAhead(st.get(saveKey()))).toMatchObject({ action: 'behind' });
  expect(w).toEqual({ text: raw, puts: 0 });
});

it('when only the safety copy fits, the previous game stays playable and the other stays available', () => {
  const current = game(1000, { turnips: 1 });
  const other = game(2000, { version: SAVE_VERSION - 1, turnips: 2 });
  const st = memoryStorage({ [saveKey()]: current, [oldKey]: other });
  const write = st.set;
  let refused = false;
  st.set = (key, value) => {
    if (key === saveKey() && recoveryKeys().some(k => st.get(k) === current)) {
      refused = true;
      return false;
    }
    return write(key, value);
  };
  const { api, notice } = LocalGameAPI.open(st, now, Math.random, () => true);
  expect(refused).toBe(true);
  expect(notice).toMatch(/Could not switch/);
  expect(recipeViewer()).toBe(api.state.player);
  expect(api.openedSavedAt).toBe(1000);
  expect(api.state.player.materials.turnip).toBe(1);
  api.confirmStarted();
  expect(st.get(SAVE_BACKUP_KEY)).toBe(current);
  expect(laterPlay(st)).toBe(other);
  api.state.player.materials.turnip = 4;
  expect(api.save()).toBe(true);
  expect(LocalGameAPI.open(st, now).api.state.player.materials.turnip).toBe(4);
});

it('100 cloud/device round trips reuse the undo slot and still save and reopen', () => {
  const st = memoryStorage({ [saveKey()]: game(10) });
  let time = 5000;
  const { api } = LocalGameAPI.open(st, () => ++time);
  api.confirmStarted();
  const load = (text: string) => api.importSave(text);
  const initial = st.data.size;
  for (let i = 1; i <= 100; i++) {
    api.state.player.materials.turnip = i;
    expect(api.save()).toBe(true);
    expect(replaceKeeping(st, game(100 + i, { turnips: 200 }), load).ok).toBe(true);
    expect(api.state.player.materials.turnip).toBe(200);
    expect(api.save()).toBe(true);
    expect(backBeforeCloud(st, load).ok).toBe(true);
    expect(api.state.player.materials.turnip).toBe(i);
    expect(st.data.size).toBeLessThanOrEqual(initial + 1);
    expect(recoveryKeys().every(k => st.get(k) === null)).toBe(true);
  }
  expect(api.save()).toBe(true);
  expect(LocalGameAPI.open(st, now).api.state.player.materials.turnip).toBe(100);
}, 30000);

it('100 direct import round trips fit a fixed quota and still save and reopen', () => {
  const device = game(1000, { turnips: 1 });
  const st = memoryStorage({ [saveKey()]: device });
  const quota = device.length * 8;
  const storage = { ...st, set(k: string, v: string) {
    let size = k.length + v.length;
    for (const [key, value] of st.data) if (key !== k) size += key.length + value.length;
    return size <= quota && st.set(k, v);
  } };
  let time = 5000;
  const { api } = LocalGameAPI.open(storage, () => ++time);
  api.confirmStarted();
  for (let i = 0; i < 100; i++) {
    for (const count of [2, 1]) {
      const previous = ++time;
      api.state.player.materials.turnip = previous;
      expect(api.save()).toBe(true);
      expect(api.importSave(count === 1 ? device : game(time, { turnips: count })).ok).toBe(true);
      expect(api.state.player.materials.turnip).toBe(count);
      const copies = [...st.data].filter(([k]) => k.startsWith(saveKey() + '.')).map(([, v]) => v);
      expect(copies.length).toBeLessThanOrEqual(5);
      expect(new Set(copies).size).toBe(copies.length);
      expect(copies.some(t => JSON.parse(t).state.player.materials.turnip === previous)).toBe(true);
    }
  }
  api.state.player.materials.turnip = 77;
  expect(api.save()).toBe(true);
  expect(LocalGameAPI.open(storage, now).api.state.player.materials.turnip).toBe(77);
}, 30000);

it('20 different file imports keep the last five games in insertion order, even with a fixed clock', () => {
  const files = Array.from({ length: 21 }, (_, i) => game(5000, { turnips: i + 1 }));
  const st = memoryStorage({ [saveKey()]: files[0]! });
  for (let i = 1; i <= 20; i++) {
    expect(replaceSave(st, files[i]!), `import ${i}`).toBe(true);
    expect(st.get(saveKey())).toBe(files[i]);
    expect(recoveryKeys().map(st.get).filter(Boolean).sort()).toEqual(files.slice(Math.max(0, i - 5), i).sort());
  }
});

it('a partially readable main save with five full slots can save and reopen', () => {
  const raw = game(50, { partial: true });
  const st = memoryStorage({ [saveKey()]: raw });
  recoveryKeys().forEach((key, i) => st.set(key, game(i + 1, { turnips: i + 1 })));
  const { api } = LocalGameAPI.open(st, now);
  api.confirmStarted();
  api.state.player.materials.turnip = 77;
  expect(api.save()).toBe(true);
  expect(recoveryKeys().map(st.get)).toContain(raw);
  expect(LocalGameAPI.open(st, now).api.state.player.materials.turnip).toBe(77);
});

it('protects the last whole game through repeated partial and failed copies', () => {
  const st = memoryStorage();
  const whole = game(1);
  expect(keepCopy(st, whole)).toBe(true);
  for (let i = 1; i <= 12; i++) {
    expect(keepCopy(st, game(i, { turnips: i, partial: true }))).toBe(true);
    expect(keepCopy(st, game(i, { turnips: i }), 'failed')).toBe(true);
    expect(recoveryKeys().map(st.get)).toContain(whole);
  }
});

it('a timestamp alone does not consume another recovery slot', () => {
  const st = memoryStorage();
  expect(keepCopy(st, game(1))).toBe(true);
  expect(keepCopy(st, game(2))).toBe(true);
  expect(recoveryKeys().map(st.get).filter(Boolean)).toHaveLength(1);
});

it('full slots protect the latest working game and roll back a failed switch', () => {
  const st = memoryStorage({ [saveKey()]: game(10), [SAVE_BACKUP_KEY]: game(20, { turnips: 20 }) });
  const { api } = LocalGameAPI.open(st, now);
  api.confirmStarted();
  const keys = recoveryKeys();
  keys.forEach((k, i) => st.set(k, game(100 + i, { turnips: 100 + i })));
  api.state.player.materials.turnip = 80;
  const before = new Map(st.data);
  const write = st.set;
  st.set = (k, v) => k !== saveKey() && write(k, v);
  expect(api.importSave(game(200)).ok).toBe(false);
  expect(st.data).toEqual(before);
  st.set = write;
  expect(api.importSave(game(200)).ok).toBe(true);
  expect(st.get(keys[4]!)).toBe(before.get(keys[4]!));
  expect(keepCopy(st, '{broken')).toBe(true);
  expect(st.get(keys[4]!)).toBe(before.get(keys[4]!));
});

it('the test save is really read in part', () => {
  expect(readSave(game(1, { partial: true }))).toMatchObject({ ok: true, dropped: 1 });
});

it('a save read only in part never goes over the full cloud save by itself, also after a restart', async () => {
  const raw = game(1000, { partial: true });
  const st = memoryStorage({ ...synced(1000), [saveKey()]: raw });
  const { w, fetchFn } = server(raw);
  for (let i = 0; i < 2; i++) {
    const { api } = LocalGameAPI.open(st, now);
    api.confirmStarted();
    const cloud = createCloudSave(cfg, st, fetchFn);
    expect(await cloud.checkCloud(api.openedSavedAt)).toMatchObject({ action: 'conflict' });
    expect(await cloud.pushIfAhead(st.get(saveKey()))).toMatchObject({ action: 'behind' });
  }
  expect(w).toEqual({ text: raw, puts: 0 });
});

it('a cloud save read only in part opens, but does not count as synced; its text stays on the device', async () => {
  const raw = game(1000, { partial: true });
  const st = memoryStorage({ ...synced(500), [saveKey()]: game(500) });
  const { w, fetchFn } = server(raw);
  const { api } = LocalGameAPI.open(st, now);
  api.confirmStarted();
  const cloud = createCloudSave(cfg, st, fetchFn);
  const got = await cloud.resolve('cloud', st.get(saveKey()), 5000);
  if (!got.ok || got.action !== 'download') throw Error('expected a download');
  expect(api.importSave(got.text).ok).toBe(true);
  cloud.markLoaded(got.text);
  api.save();
  expect(await cloud.pushIfAhead(st.get(saveKey()))).toMatchObject({ action: 'behind' });
  expect(w.puts).toBe(0);
  expect(damagedKeys().map(st.get)).toContain(raw);
});

it.each(['pushIfAhead', 'syncNow'] as const)('a late %s of the old game does not go over the cloud save loaded meanwhile', async (method) => {
  const st = memoryStorage({ ...synced(500), [saveKey()]: game(4000) });
  let open!: () => void;
  const { w, fetchFn } = server(game(1000, { turnips: 9 }), new Promise((r) => (open = r)));
  const cloud = createCloudSave(cfg, st, fetchFn);
  const late = cloud[method](st.get(saveKey()));
  const got = await cloud.resolve('cloud', null, 5000);
  if (!got.ok || got.action !== 'download') throw Error('expected a download');
  st.set(saveKey(), got.text);
  cloud.markLoaded(got.text);
  open();
  await late;
  expect(w.puts).toBe(0);
  expect(cloud.lastSyncedAt()).toBe(1000);
});

it('cannot spend space freed by a larger recovery copy on a partial import', () => {
  const current = game(10, { turnips: 10 });
  const incoming = game(20, { turnips: 20, partial: true }) + ' '.repeat(2000);
  const st = memoryStorage({ [saveKey()]: current });
  recoveryKeys().forEach((key, i) => st.set(key, i === 0 ? '{' + ' '.repeat(current.length + incoming.length) : 'broken' + i));
  const before = new Map(st.data);
  const used = () => [...st.data].reduce((n, [k, v]) => n + k.length + v.length, 0);
  const limit = used() + 500;
  const write = st.set;
  st.set = (key, value) => {
    const old = st.get(key);
    return used() + value.length + (old === null ? key.length : -old.length) <= limit && write(key, value);
  };
  expect(replaceSave(st, incoming)).toBe(false);
  expect(st.data).toEqual(before);
});

it('a compressed staging copy remains readable when the final move is refused', () => {
  const current = game(10, { turnips: 10 });
  const st = memoryStorage({ [saveKey()]: current });
  recoveryKeys().forEach(key => st.set(key, key));
  const before = new Map(st.data);
  const write = st.set;
  st.set = (key, value) => key === saveKey() || value.length < current.length ? write(key, value) : false;
  expect(replaceSave(st, game(20))).toBe(true);
  expect(recoveryKeys().map(st.get)).toEqual(recoveryKeys().map(key => before.get(key)));
  expect(Object.values(presentSaveKeys(st))).toContain(current);
});

const stops = ['file', 'running', 'backup'].flatMap(source => [false, true].map(packed => ({ source, packed })));
it.each(stops)('$source keeps all originals when writes stop at any step (compressed=$packed)', ({ source, packed }) => {
  const current = game(10, { turnips: 10 });
  const incoming = game(20, { turnips: 20, partial: true });
  const copies = recoveryKeys().map((key, i) => [key, game(30 + i, { turnips: 30 + i }) + ' '.repeat(5000)] as const);
  for (let stop = 1; ; stop++) {
    const st = memoryStorage({ [saveKey()]: current, [SAVE_BACKUP_KEY]: game(40, { turnips: 40 }), ...Object.fromEntries(copies) });
    const { api } = LocalGameAPI.open(st, now);
    const before = new Map(st.data);
    const running = api.exportSave();
    const write = st.set;
    let writes = 0;
    st.set = (key, value) => {
      if (packed && key.startsWith(saveKey() + '.rescue') && !recoveryKeys().includes(key) && value.startsWith('{')) return false;
      return ++writes < stop && write(key, value);
    };
    const ok = source === 'file' ? replaceSave(st, incoming)
      : source === 'running' ? api.importSave(incoming).ok : api.restoreBackup().ok;
    if (!ok) {
      expect(st.data, `refused write ${stop}`).toEqual(before);
      expect(api.exportSave()).toBe(running);
    } else {
      const { [saveKey()]: main, ...kept } = presentSaveKeys(st);
      expect(main).not.toBe(before.get(saveKey()));
      expect(Object.values(kept)).toContain(source === 'file' ? before.get(saveKey()) : running);
    }
    if (writes < stop) {
      expect(ok).toBe(true);
      break;
    }
  }
});

it('an import that does not fit leaves every copy as it was', () => {
  for (const copies of [[], ['a', 'b', 'c'], ['a', 'b']]) {
    const st = memoryStorage({ [saveKey()]: game(1000), [CLOUD_LASTSYNC_KEY]: '1' });
    copies.forEach((c, i) => st.set(damagedKeys()[i]!, c));
    const before = new Map(st.data);
    const full = { ...st, set: (k: string, v: string) => k !== saveKey() && st.set(k, v) };
    expect(replaceSave(full, game(2000))).toBe(false);
    expect(st.data).toEqual(before);
  }
});

it.each([0, 1, 2, 3, 4, 5])('importing a file read only in part never costs the copy of the game before it (%i copies there)', (n) => {
  const before = game(1000);
  const st = memoryStorage({ [saveKey()]: before });
  recoveryKeys().slice(0, n).forEach((k) => st.set(k, k));
  const ok = replaceSave(st, game(2000, { partial: true }));
  expect(ok).toBe(true);
  LocalGameAPI.open(st, now).api.confirmStarted();
  expect([saveKey(), ...recoveryKeys()].map(st.get)).toContain(before);
});

it('a whole file can still be imported when all copies are taken', () => {
  const st = memoryStorage({ [saveKey()]: game(1000) });
  recoveryKeys().forEach((k) => st.set(k, k));
  expect(replaceSave(st, game(2000))).toBe(true);
  expect(recoveryKeys().map(st.get)).toContain(game(1000));
});

it.each([0, 3])('a backup read only in part is not lost when the game starts (%i copies there)', (n) => {
  const raw = game(900, { partial: true });
  const st = memoryStorage({ [saveKey()]: game(1000), [SAVE_BACKUP_KEY]: raw });
  recoveryKeys().slice(0, n).forEach((k) => st.set(k, k));
  LocalGameAPI.open(st, now).api.confirmStarted();
  expect([SAVE_BACKUP_KEY, ...recoveryKeys()].map(st.get)).toContain(raw);
  expect(damagedKeys().slice(0, n).map(st.get)).toEqual(damagedKeys().slice(0, n));
});

it.each(['the import opens', 'the import is broken later'])('an unreadable backup never takes the place of the only copy of the game before an import: %s', (how) => {
  const before = game(1000, { turnips: 50 });
  const st = memoryStorage({ [saveKey()]: before, [SAVE_BACKUP_KEY]: '{broken' });
  damagedKeys().forEach((k) => st.set(k, k));
  expect(replaceSave(st, game(2000))).toBe(true);
  if (how !== 'the import opens') st.remove(saveKey());
  for (let i = 0; i < 2; i++) {
    const { api } = LocalGameAPI.open(st, now);
    const told = vi.fn();
    api.onSaveTrouble(told);
    api.confirmStarted();
    expect(told).not.toHaveBeenCalled(); // the game itself is saved: no false alarm
    expect(api.save()).toBe(true);
  }
  expect(recoveryKeys().map(st.get)).toContain(before);
  expect([SAVE_BACKUP_KEY, ...recoveryKeys()].map(st.get)).toContain('{broken');
});

it('an import that cannot start leaves the only working copy and the failed import intact', () => {
  const before = game(1000, { turnips: 50 });
  const st = memoryStorage({ [saveKey()]: before });
  damagedKeys().forEach((k) => st.set(k, k));
  const file = JSON.parse(game(2000));
  file.state.tavern.roomId = 999;
  const broken = JSON.stringify(file);
  expect(readSave(broken).ok).toBe(true);
  expect(replaceSave(st, broken)).toBe(true);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const { api } = LocalGameAPI.open(st, now);
  api.confirmStarted();
  expect(recoveryKeys().map(st.get)).toContain(before);
  expect(api.save()).toBe(true);
  expect(recoveryKeys(st.get).map(st.get)).toContain(broken);
});

it('looking at the last copy does not take the recipe lists over', () => {
  const st = memoryStorage({ [saveKey()]: '{broken', [SAVE_BACKUP_KEY]: game(900, { partial: true }) });
  damagedKeys().forEach((k) => st.set(k, game(1, { turnips: 3 })));
  const { api } = LocalGameAPI.open(st, now);
  expect(recipeViewer()).toBe(api.state.player);
});

it.each(['pushIfAhead', 'syncNow', 'resolve', 'uploadLocal'] as const)('%s sends nothing when another tab takes the game over while the upload is prepared', async (method) => {
  const local = game(4000);
  const st = memoryStorage({ ...synced(1000), [saveKey()]: local, [SAVE_TAB_KEY]: 'this tab' });
  const { w, fetchFn } = server(game(1000));
  const cloud = createCloudSave(cfg, st, fetchFn);
  const digest = crypto.subtle.digest.bind(crypto.subtle);
  const during = vi.spyOn(crypto.subtle, 'digest').mockImplementation(async (a, data) => {
    st.set(SAVE_TAB_KEY, 'other tab');
    return digest(a, data);
  });
  await (method === 'resolve' ? cloud.resolve('local', local, 5000) : cloud[method](local));
  expect(during).toHaveBeenCalled();
  expect(w.puts).toBe(0);
});

it('restoring the backup during play also stops automatic uploads', async () => {
  const current = game(1000);
  const st = memoryStorage({ ...synced(1000), [saveKey()]: current, [SAVE_BACKUP_KEY]: game(500) });
  const { w, fetchFn } = server(current);
  const cloud = createCloudSave(cfg, st, fetchFn);
  const { api } = LocalGameAPI.open(st, now);
  expect(api.restoreBackup().ok).toBe(true);
  expect(await cloud.pushIfAhead(st.get(saveKey()))).toMatchObject({ action: 'behind' });
  expect(w.puts).toBe(0);
});

it.each([true, false])('two old versions with no current game: ask before writing, choose later=%s', choose => {
  const first = game(1000, { version: SAVE_VERSION - 1, turnips: 1 });
  const later = game(2000, { version: SAVE_VERSION - 2, turnips: 2 });
  const key = saveKey(SAVE_VERSION - 2);
  const st = memoryStorage({ [oldKey]: first, [key]: later });
  const ask = vi.fn(() => {
    expect(st.get(saveKey())).toBeNull();
    return choose;
  });
  const { api } = LocalGameAPI.open(st, now, Math.random, ask);
  expect(ask).toHaveBeenCalledWith(first, later, false);
  expect(api.state.player.materials.turnip).toBe(choose ? 2 : 1);
  api.confirmStarted();
  expect(st.get(oldKey)).toBe(first);
  expect(st.get(key)).toBe(later);
});

it('warns before selecting a partially readable later game and keeps both originals', () => {
  const current = game(1000);
  const later = game(2000, { version: SAVE_VERSION - 1, partial: true, turnips: 3 });
  const st = memoryStorage({ [saveKey()]: current, [oldKey]: later });
  const ask = vi.fn(() => true);
  const { api, notice } = LocalGameAPI.open(st, now, Math.random, ask);
  expect(ask).toHaveBeenCalledWith(current, later, true);
  expect(notice).toMatch(/left out/);
  api.confirmStarted();
  expect(api.state.player.materials.turnip).toBe(3);
  expect(st.get(oldKey)).toBe(later);
  expect(recoveryKeys().map(st.get)).toContain(current);
});

it.each([true, false])('switching from a current game requires a safe copy, writable=%s', writable => {
  const current = game(1000, { turnips: 1 });
  const other = game(2000, { version: SAVE_VERSION - 1, turnips: 2 });
  const st = memoryStorage({ [saveKey()]: current, [oldKey]: other });
  const write = st.set;
  const slots = recoveryKeys();
  if (!writable) st.set = (key, value) => !slots.includes(key) && write(key, value);
  const { api, notice } = LocalGameAPI.open(st, now, Math.random, () => true);
  api.confirmStarted();
  expect(api.state.player.materials.turnip).toBe(writable ? 2 : 1);
  expect(Object.values(presentSaveKeys(st))).toContain(current);
  expect(st.get(oldKey)).toBe(other);
  if (!writable) expect(notice).toMatch(/Could not switch/);
});

it('play in an older version: this game stays the one that opens, the other is offered until it is loaded', () => {
  const later = game(3000, { version: SAVE_VERSION - 1, turnips: 7 });
  const st = memoryStorage({ [saveKey()]: game(1000, { turnips: 50 }), [oldKey]: later });
  const first = LocalGameAPI.open(st, now);
  expect(first.api.state.player.materials.turnip).toBe(50); // a date alone never replaces the game: only opening the older version stamps its save too
  expect(first.notice).toMatch(/older version/);
  first.api.confirmStarted();
  const second = LocalGameAPI.open(st, () => 6000);
  expect(second.notice).toBeNull(); // told once, the row in Settings stays
  expect(laterPlay(st)).toBe(later);
  expect(replaceSave(st, laterPlay(st)!)).toBe(true);
  laterPlayLoaded(st);
  const third = LocalGameAPI.open(st, () => 7000);
  expect(third.api.state.player.materials.turnip).toBe(7);
  expect(laterPlay(st)).toBeNull();
  // played on there once more: a new offer
  third.api.confirmStarted();
  st.set(oldKey, game(9000, { version: SAVE_VERSION - 1 }));
  expect(LocalGameAPI.open(st, () => 9500).notice).toMatch(/older version/);
});

it('a normal update offers nothing', () => {
  const st = memoryStorage({ [oldKey]: game(3000, { version: SAVE_VERSION - 1 }), [saveKey(SAVE_VERSION - 2)]: game(2000, { version: SAVE_VERSION - 2 }) });
  const { api, notice } = LocalGameAPI.open(st, now);
  api.confirmStarted();
  expect(notice ?? '').not.toMatch(/older version of the game/);
  expect(laterPlay(st)).toBeNull();
  expect(st.get(saveKey(SAVE_VERSION - 2))).toBeNull(); // still cleaned up
});

it('cleaning up old versions never removes later play, nor the last one that reads whole', () => {
  const older = saveKey(SAVE_VERSION - 2);
  const later = game(3000, { version: SAVE_VERSION - 2 });
  const st = memoryStorage({ [oldKey]: game(1000, { version: SAVE_VERSION - 1 }), [older]: later });
  LocalGameAPI.open(st, now).api.confirmStarted();
  expect(st.get(older)).toBe(later);
  const whole = game(900, { version: SAVE_VERSION - 2 });
  const st2 = memoryStorage({ [oldKey]: game(1000, { version: SAVE_VERSION - 1, partial: true }), [older]: whole });
  LocalGameAPI.open(st2, now).api.confirmStarted();
  expect(st2.get(older)).toBe(whole);
});
