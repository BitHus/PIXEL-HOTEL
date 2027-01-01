// Where saves are kept (brief section 2: one small storage interface, so the place can change
// later, e.g. a file in the Windows app). The browser uses localStorage.

import { THREE_SAVE_PREFIX } from '../three/core/storage3d.ts';
import { HOTEL_PICTURE_KEY, LEGACY_HOTEL_PICTURE_KEY } from './hotelPicture.ts';

/** TWO TABS: which tab opened the game last (LocalGameAPI.ownsSave). A device mark, not part of the save. */
export const SAVE_TAB_KEY = 'pixel-hotel.save.tab';

export interface SaveStorage {
  get(key: string): string | null;
  /** Returns false if the value could not be written (storage full or blocked). */
  set(key: string, value: string): boolean;
  remove(key: string): void;
}

/** Pictures the game can make again. They share the browser's storage with the save, so they give way when something does not fit. */
const SPARE_KEYS = [HOTEL_PICTURE_KEY, LEGACY_HOTEL_PICTURE_KEY].map((k) => THREE_SAVE_PREFIX + k);

/** Throws the spare pictures away. False = there were none. */
function dropSpare(): boolean {
  const there = SPARE_KEYS.filter((k) => window.localStorage.getItem(k) !== null);
  for (const k of there) window.localStorage.removeItem(k);
  return there.length > 0;
}

/** localStorage, with every access guarded (private windows and blocked storage throw). A full one drops the spare pictures and tries again. */
export function browserStorage(): SaveStorage {
  return {
    get(key) {
      try {
        return window.localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    set(key, value) {
      try {
        window.localStorage.setItem(key, value);
        return true;
      } catch {
        try {
          if (!dropSpare()) return false;
          window.localStorage.setItem(key, value);
          return true;
        } catch {
          return false;
        }
      }
    },
    remove(key) {
      try {
        window.localStorage.removeItem(key);
      } catch {
        // Nothing to do: the storage is not available.
      }
    },
  };
}

/** In-memory storage (tests). */
export function memoryStorage(initial: Record<string, string> = {}): SaveStorage & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    data,
    get: (key) => data.get(key) ?? null,
    set: (key, value) => {
      data.set(key, value);
      return true;
    },
    remove: (key) => void data.delete(key),
  };
}
