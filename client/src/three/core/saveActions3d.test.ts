// The save buttons of the 3D page: export, import, the later play of an older version, and the swap after a cloud load.
import { createNewPlayer, SAVE_VERSION, saveKey, toSaveText } from '@pixel-hotel/shared';
import { afterEach, expect, it, vi } from 'vitest';
import { BEFORE_CLOUD_KEY } from '../../api/beforeCloud.ts';
import { LocalGameAPI } from '../../api/localGameAPI.ts';
import { memoryStorage } from '../../api/saveStorage.ts';
import { NOT_STORED_TEXT } from '../../ui/accountText.ts';
import { swapBackCloud } from './cloud3d.ts';
import { setupSaveFile3d } from './saveFile3d.ts';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function rig(storage = memoryStorage(), fileText = '') {
  const { api } = LocalGameAPI.open(storage);
  const on = new Map<string, () => void>();
  const node = { addEventListener: (e: string, f: () => void) => on.set(e, f), click: vi.fn(), remove: vi.fn(), files: [{ text: async () => fileText }] };
  const alert = vi.fn();
  const reload = vi.fn();
  vi.stubGlobal('document', { createElement: () => node, body: { append: vi.fn() } });
  vi.stubGlobal('window', { setTimeout: vi.fn(), clearInterval: vi.fn() });
  vi.stubGlobal('confirm', () => true);
  vi.stubGlobal('alert', alert);
  vi.stubGlobal('location', { reload });
  const rows = new Map<string, { run: () => void; visible?: () => boolean }>();
  setupSaveFile3d({ addSetting: (name, run, _h, _g, visible) => (rows.set(name(), { run, visible }), node as unknown as HTMLButtonElement) }, api);
  const play = () => api.commitSoon({ ...api.state, tavern: { ...api.state.tavern, nightRestUntil: 777 } });
  return { storage, api, on, alert, reload, rows, play };
}
const rest = (text: string | null) => JSON.parse(text!).state.tavern.nightRestUntil;

it.each([true, false])('the exported file holds the last moment played (room on the device: %s)', async (room) => {
  const r = rig();
  if (!room) r.storage.set = () => false;
  r.play();
  const url = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
  r.rows.get('Export save')!.run();
  expect(rest(await (url.mock.calls[0]![0] as Blob).text())).toBe(777);
});

it.each(['the game now cannot be written', 'the file does not fit'])('a refused import keeps the running game: %s', async (why) => {
  const r = rig(memoryStorage(), toSaveText(createNewPlayer(undefined, 1), 1));
  const write = r.storage.set;
  let saves = 0;
  r.storage.set = (k, v) => (k !== saveKey() || (why === 'the file does not fit' && ++saves === 1)) && write(k, v);
  r.play();
  r.on.get('change')!();
  await new Promise((done) => setTimeout(done, 0));
  expect(r.alert).toHaveBeenCalledOnce();
  expect(r.reload).not.toHaveBeenCalled();
  r.storage.set = write;
  expect(r.api.save()).toBe(true); // it still plays and saves
  expect(rest(r.storage.get(saveKey()))).toBe(777);
});

it('a file that reads but cannot start is refused before anything is replaced', async () => {
  const r = rig(memoryStorage(), toSaveText(createNewPlayer(undefined, 1), 1));
  r.api.save();
  const before = new Map((r.storage as ReturnType<typeof memoryStorage>).data);
  vi.spyOn(r.api, 'canStart').mockReturnValue(false);
  r.on.get('change')!();
  await new Promise((done) => setTimeout(done, 0));
  expect(r.alert).toHaveBeenCalledWith(expect.stringContaining('damaged'));
  expect(r.reload).not.toHaveBeenCalled();
  expect((r.storage as ReturnType<typeof memoryStorage>).data).toEqual(before);
});

it('the later play of an older version loads from its own row', () => {
  const file = (at: number, version: number) => JSON.stringify({ ...JSON.parse(toSaveText({ ...createNewPlayer(undefined, 1), playerCreated: true }, at)), version });
  const later = file(3000, SAVE_VERSION - 1);
  const r = rig(memoryStorage({ [saveKey()]: file(1000, SAVE_VERSION), [saveKey(SAVE_VERSION - 1)]: later }));
  const row = [...r.rows.values()].find((x) => x.visible)!;
  expect(row.visible!()).toBe(true);
  row.run();
  expect(r.reload).toHaveBeenCalledOnce();
  expect(r.storage.get(saveKey())).toBe(later);
  expect(row.visible!()).toBe(false);
});

it('swapping back after a cloud load waits until the game now is really stored', () => {
  const storage = memoryStorage({ [saveKey()]: 'old', [BEFORE_CLOUD_KEY]: JSON.stringify({ text: 'before' }) });
  const toast = vi.fn();
  const reload = vi.fn();
  const importSave = vi.fn((text: string) => ({ ok: storage.set(saveKey(), text) }));
  swapBackCloud({ saveNow: () => false, importSave }, { storage, toast }, reload);
  expect(toast).toHaveBeenCalledWith(NOT_STORED_TEXT);
  expect(importSave).not.toHaveBeenCalled();
  swapBackCloud({ saveNow: () => storage.set(saveKey(), 'latest'), importSave }, { storage, toast }, reload);
  expect(storage.get(saveKey())).toBe('before');
  expect(JSON.parse(storage.get(BEFORE_CLOUD_KEY)!).text).toBe('latest');
  expect(reload).toHaveBeenCalledOnce();
});
