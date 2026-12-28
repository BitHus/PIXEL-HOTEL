import { SAVE_VERSION, saveKey } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { saveKeysAll } from '../../api/epoch.ts';
import { SAVE_TAB_KEY } from '../../api/safeLoad.ts';
import { prefixedStorage as previewStorage } from '../../api/previewStorage.ts';
import { freshDevice } from './freshDevice.ts';
import { THREE_SAVE_PREFIX } from './storage3d.ts';

const store = (...keys: string[]) => () => ({ length: keys.length, key: (i: number) => keys[i] ?? null });
const at = (key: string): string => THREE_SAVE_PREFIX + key;

describe('no trace of a save on this device', () => {
  it('an empty device, prefs, the reset archive and the tab mark are no save', () => {
    expect(freshDevice(store(), '')).toBe(true);
    expect(freshDevice(store(at('pixel-hotel.world-epoch'), at('ph-archive-before-reset-2-5'), at(SAVE_TAB_KEY)), '?start=bar')).toBe(true);
  });

  it('every key a save can live under counts: current, older, newer, backup, damaged', () => {
    expect(saveKeysAll()).toContain(saveKey(SAVE_VERSION));
    for (const key of saveKeysAll()) expect(freshDevice(store('other', at(key)), ''), key).toBe(false);
  });

  it('a preview folder looks at its own saves', () => {
    const data = new Map([[at(saveKey()), 'live']]);
    const real = { get length() { return data.size; }, key: (i: number) => [...data.keys()][i] ?? null } as Storage;
    expect(freshDevice(() => previewStorage(real, 'preview:x:'), '')).toBe(true);
    data.set(`preview:x:${at(saveKey())}`, 'mine');
    expect(freshDevice(() => previewStorage(real, 'preview:x:'), '')).toBe(false);
  });

  it('in doubt it is not fresh', () => {
    expect(freshDevice(() => { throw new Error('blocked'); }, '')).toBe(false);
    expect(freshDevice(store(), '?plate=1')).toBe(false);
    expect(freshDevice(store(), '?restorearchive')).toBe(false);
  });
});
