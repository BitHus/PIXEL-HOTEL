// SAVE RESCUE (2 Jan): a game or a copy of it must survive a partial read, a failed import, an older version played on, and a late upload.
import { afterEach, expect, it, vi } from 'vitest';
import { createNewPlayer, readSave, SAVE_BACKUP_KEY, SAVE_VERSION, saveKey, toSaveText } from '@pixel-hotel/shared';
import { CLOUD_LASTSYNC_KEY, CLOUD_LASTSYNC_USER_KEY, CLOUD_PROOF_KEY, CLOUD_SESSION_KEY, createCloudSave } from './cloudSave.ts';
import { LocalGameAPI } from './localGameAPI.ts';
import { damagedKeys, laterPlay, laterPlayLoaded, recoveryKeys, replaceSave } from './safeLoad.ts';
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
  const originals = damagedKeys().slice(0, full ? 3 : 1).map((key, i) => {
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
  for (const [key, text] of originals) expect(st.get(key)).toBe(text);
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

it.each([0, 1, 2, 3])('importing a file read only in part never costs the copy of the game before it (%i copies there)', (n) => {
  const before = game(1000);
  const st = memoryStorage({ [saveKey()]: before });
  damagedKeys().slice(0, n).forEach((k) => st.set(k, k));
  const ok = replaceSave(st, game(2000, { partial: true }));
  expect(ok).toBe(n < 2);
  if (ok) LocalGameAPI.open(st, now).api.confirmStarted();
  expect([saveKey(), ...damagedKeys()].map(st.get)).toContain(before);
});

it('a whole file can still be imported when all copies are taken', () => {
  const st = memoryStorage({ [saveKey()]: game(1000) });
  damagedKeys().forEach((k) => st.set(k, k));
  expect(replaceSave(st, game(2000))).toBe(true);
  expect(st.get(damagedKeys()[2]!)).toBe(game(1000));
});

it.each([0, 3])('a backup read only in part is not lost when the game starts (%i copies there)', (n) => {
  const raw = game(900, { partial: true });
  const st = memoryStorage({ [saveKey()]: game(1000), [SAVE_BACKUP_KEY]: raw });
  damagedKeys().slice(0, n).forEach((k) => st.set(k, k));
  LocalGameAPI.open(st, now).api.confirmStarted();
  expect([SAVE_BACKUP_KEY, ...damagedKeys()].map(st.get)).toContain(raw);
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
  expect(st.get(damagedKeys()[2]!)).toBe(before);
  expect(st.get(SAVE_BACKUP_KEY)).toBe('{broken');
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
  expect(st.get(damagedKeys()[2]!)).toBe(before);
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
