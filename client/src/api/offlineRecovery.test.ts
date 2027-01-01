import { afterEach, expect, it, vi } from 'vitest';
import { createNewPlayer, SAVE_BACKUP_KEY, SAVE_VERSION, saveKey, toSaveText } from '@pixel-hotel/shared';
import { LocalGameAPI } from './localGameAPI.ts';
import { presentSaveKeys } from './epoch.ts';
import { damagedKeys } from './safeLoad.ts';
import { memoryStorage } from './saveStorage.ts';

const clock = () => 5000;
const oldKey = saveKey(SAVE_VERSION - 1);
function game(gems: number, version: number, savedAt: number): string {
  const file = JSON.parse(toSaveText({ ...createNewPlayer(undefined, 1), playerCreated: true }, savedAt));
  file.version = version;
  file.state.player.wallet.gems = gems;
  return JSON.stringify(file);
}

afterEach(() => { vi.unstubAllGlobals(); });

it('does not fall back to a declined offline game when the current game cannot start', () => {
  const ask = vi.fn(() => false);
  vi.stubGlobal('confirm', ask);
  const broken = JSON.parse(game(100, SAVE_VERSION, 1000));
  broken.state.tavern.roomId = 999;
  const old = game(250, SAVE_VERSION - 1, 2000);
  const storage = memoryStorage({ [saveKey()]: JSON.stringify(broken), [oldKey]: old, [SAVE_BACKUP_KEY]: old });
  expect(() => LocalGameAPI.open(storage, clock)).toThrow(/current game/);
  expect(ask).toHaveBeenCalledTimes(1);
  expect(storage.get(saveKey())).toBe(JSON.stringify(broken));
  expect(storage.get(oldKey)).toBe(old);
});

it('backs up the current progress after Cancel and a successful start', () => {
  vi.stubGlobal('confirm', () => false);
  const current = game(300, SAVE_VERSION, 1000);
  const storage = memoryStorage({ [saveKey()]: current, [oldKey]: game(10, SAVE_VERSION - 1, 2000) });
  const { api } = LocalGameAPI.open(storage, clock);
  expect(storage.get(SAVE_BACKUP_KEY)).toBeNull();
  api.confirmStarted();
  expect(storage.get(SAVE_BACKUP_KEY)).toBe(current);
});

it('keeps the previous game recoverable through the normal backup after switching', () => {
  vi.stubGlobal('confirm', () => true);
  const current = game(300, SAVE_VERSION, 1000);
  const storage = memoryStorage({ [saveKey()]: current, [oldKey]: game(10, SAVE_VERSION - 1, 2000) });
  const { api } = LocalGameAPI.open(storage, clock);
  expect(Object.values(presentSaveKeys(storage))).toContain(current);
  api.confirmStarted();
  expect(api.restoreBackup().ok).toBe(true);
  expect(api.state.player.wallet.gems).toBe(300);
});

it('opening an older build later does not replace progress when the player keeps the current game', () => {
  const ask = vi.fn(() => false);
  vi.stubGlobal('confirm', ask);
  const old = game(10, SAVE_VERSION - 1, 2000);
  const storage = memoryStorage({ [saveKey()]: game(300, SAVE_VERSION, 1000), [oldKey]: old });
  const { api } = LocalGameAPI.open(storage, clock);
  expect(ask).toHaveBeenCalledExactlyOnceWith(expect.stringMatching(/10 gems.*300 gems/s));
  api.confirmStarted();
  expect(LocalGameAPI.open(storage, clock).api.state.player.wallet.gems).toBe(300);
  expect(storage.get(oldKey)).toBe(old);
});

it('offers offline progress with all recovery slots full and only switches after a verified copy', () => {
  const ask = vi.fn(() => true);
  vi.stubGlobal('confirm', ask);
  const current = game(100, SAVE_VERSION, 1000);
  const old = game(250, SAVE_VERSION - 1, 2000);
  const originals = { [oldKey]: old, [SAVE_BACKUP_KEY]: game(75, SAVE_VERSION, 900),
    ...Object.fromEntries(damagedKeys().map(key => [key, key])) };
  const storage = memoryStorage({ [saveKey()]: current, ...originals });
  const blocked = { ...storage, set: (k: string, v: string) => v === current || storage.set(k, v) };
  expect(() => LocalGameAPI.open(blocked, clock)).toThrow(/copy/);
  expect(storage.get(saveKey())).toBe(current);
  const { api } = LocalGameAPI.open(storage, clock);
  expect(ask).toHaveBeenCalledTimes(2);
  api.confirmStarted();
  expect(LocalGameAPI.open(storage, clock).api.state.player.wallet.gems).toBe(250);
  expect(Object.values(presentSaveKeys(storage))).toContain(current);
  for (const [key, value] of Object.entries(originals)) expect(storage.get(key)).toBe(value);
});
