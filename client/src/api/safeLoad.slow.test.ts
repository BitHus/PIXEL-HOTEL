// SAFE LOAD fuzz (slow project, docs/REVIEW-CODE-HEALTH.md section 4): every case is a full LocalGameAPI.open.
// Deterministic: a table of every depth 1-2 key x 5 junk values, then a seeded fast-check (seed 20261201, 60 runs;
// FUZZ_RUNS=300 searches wider by hand).

import { describe, expect, it, vi } from 'vitest';
import fc from 'fast-check';
import { createNewPlayer, fuzzParams, SAVE_BACKUP_KEY, SAVE_VERSION, saveKey, toSaveText, type GameState } from '@pixel-hotel/shared';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';
import { damagedKeys } from './safeLoad.ts';

const clock = (): number => 5000;
vi.spyOn(console, 'warn').mockImplementation(() => {});

const state = (gems: number): GameState => {
  const s = { ...createNewPlayer(undefined, 1000), playerCreated: true };
  return { ...s, player: { ...s.player, wallet: { ...s.player.wallet, gems } } };
};
const text = (gems: number, version = SAVE_VERSION): string => {
  const file = JSON.parse(toSaveText(state(gems), 1000));
  file.version = version;
  return JSON.stringify(file);
};

/** Opens a save whose value at `file[...path]` is replaced by `value`; the backup must survive and the player's text must not vanish. */
function openWith(path: string[], value: unknown): void {
  const file = JSON.parse(text(111));
  let node = file;
  for (const k of path.slice(0, -1)) node = node[k];
  node[path[path.length - 1]!] = value;
  const raw = JSON.stringify(file);
  const storage = memoryStorage({ [saveKey()]: raw, [SAVE_BACKUP_KEY]: text(222) });
  const { api } = LocalGameAPI.open(storage, clock);
  expect(storage.get(SAVE_BACKUP_KEY), path.join('.')).toBe(text(222));
  if (api.state.player.wallet.gems === 222) expect(damagedKeys().some((k) => storage.get(k) === raw), path.join('.')).toBe(true);
}

describe('SAFE LOAD fuzz', () => {
  it('open never throws: every depth 1-2 key of the state replaced by each of 5 junk values (table)', { timeout: 120_000 }, () => {
    const junk: unknown[] = [null, [null], {}, 7, 'no_such'];
    const file = JSON.parse(text(111));
    const paths: string[][] = [];
    for (const k1 of Object.keys(file.state)) {
      paths.push(['state', k1]);
      const child = file.state[k1];
      if (typeof child === 'object' && child !== null) for (const k2 of Object.keys(child)) paths.push(['state', k1, k2]);
    }
    expect(paths.length).toBeGreaterThan(10);
    for (const path of paths) for (const value of junk) openWith(path, value);
  });

  it('open never throws, whatever one value in the save is replaced by (seeded fuzz)', { timeout: 120_000 }, () => {
    const junk = fc.oneof(fc.constant(null), fc.constant([null]), fc.constant({}), fc.integer(), fc.constant('no_such'));
    fc.assert(
      fc.property(fc.array(fc.nat(1000), { minLength: 1, maxLength: 5 }), junk, (path, value) => {
        const file = JSON.parse(text(111));
        let node = file;
        let key = 'state';
        for (const step of path) {
          const child = node[key];
          if (typeof child !== 'object' || child === null || Object.keys(child).length === 0) break;
          node = child;
          key = Object.keys(child)[step % Object.keys(child).length]!;
        }
        node[key] = value;
        const raw = JSON.stringify(file);
        const storage = memoryStorage({ [saveKey()]: raw, [SAVE_BACKUP_KEY]: text(222) });
        const { api } = LocalGameAPI.open(storage, clock);
        // The backup is still there, and the player's text is the one that was loaded or is still on the device.
        expect(storage.get(SAVE_BACKUP_KEY)).toBe(text(222));
        if (api.state.player.wallet.gems === 222) expect(damagedKeys().some((k) => storage.get(k) === raw)).toBe(true);
      }),
      fuzzParams(60),
    );
  });
});
