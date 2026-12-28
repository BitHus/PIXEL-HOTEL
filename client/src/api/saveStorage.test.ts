// THE ROOM PHOTO MAY NEVER COST A SAVE (28 Dec): the hotel photo (three/hotel/suitePhoto.ts) shares the browser's storage with the save. In a
// full storage it took the last room: the next, bigger save was refused and the progress was gone after a reload.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyChange, createNewPlayer, readSave, SAVE_BACKUP_KEY, saveKey, toSaveText } from '@pixel-hotel/shared';
import { prefixedStorage, THREE_SAVE_PREFIX } from '../three/core/storage3d.ts';
import { HOTEL_PICTURE_KEY, LEGACY_HOTEL_PICTURE_KEY } from './hotelPicture.ts';
import { LocalGameAPI } from './localGameAPI.ts';
import { browserStorage } from './saveStorage.ts';

/** A localStorage that refuses what does not fit, like a browser. */
function browser(init: Record<string, string>, room: number) {
  const data = new Map(Object.entries(init));
  const used = (): number => [...data].reduce((n, [k, v]) => n + k.length + v.length, 0);
  const limit = used() + room;
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => {
        const old = data.get(k);
        if (used() - (old === undefined ? 0 : k.length + old.length) + k.length + v.length > limit) throw new DOMException('full', 'QuotaExceededError');
        data.set(k, v);
      },
      removeItem: (k: string) => void data.delete(k),
    },
  });
  return data;
}
afterEach(() => void vi.unstubAllGlobals());

const photo = `data:image/webp;base64,${'A'.repeat(20_000)}`;
const PHOTO = THREE_SAVE_PREFIX + HOTEL_PICTURE_KEY;
const start = toSaveText({ ...createNewPlayer(undefined, 0), playerCreated: true }, 1000);

describe('a full browser storage', () => {
  it('the room photo gives way to a save that has grown, and the progress is there after a reload', () => {
    const data = browser({ [THREE_SAVE_PREFIX + saveKey()]: start, [PHOTO]: photo }, 600);
    const open = () => LocalGameAPI.open(prefixedStorage(browserStorage()), () => 5000, () => 0.5).api;
    const api = open();
    let trouble = 0;
    api.onSaveTrouble(() => trouble++);
    for (let i = 0; i < 40; i++) api.commit(applyChange(api.state, { reason: 'debug', gems: 1, note: `served guest ${i}` }, 5000)!);
    expect(trouble).toBe(0);
    expect(data.has(PHOTO)).toBe(false);
    expect(open().state.player.wallet.gems).toBe(api.state.player.wallet.gems);
  });
  it('also for the backup, and for the photo of an older build', () => {
    for (const key of [HOTEL_PICTURE_KEY, LEGACY_HOTEL_PICTURE_KEY]) {
      browser({ [THREE_SAVE_PREFIX + key]: photo }, 100);
      const s = prefixedStorage(browserStorage());
      expect(s.set(SAVE_BACKUP_KEY, start)).toBe(true);
      expect(readSave(s.get(SAVE_BACKUP_KEY)!).ok).toBe(true);
    }
  });
  it('keeps the photo while there is room; what does not fit without it either is refused and the old text stays', () => {
    const data = browser({ [PHOTO]: photo, k: 'old' }, 600);
    expect(browserStorage().set('k', 'new')).toBe(true);
    expect(data.get(PHOTO)).toBe(photo);
    expect(browserStorage().set('k', 'x'.repeat(50_000))).toBe(false);
    expect(data.get('k')).toBe('new');
  });
});
