import { browserStorage, type SaveStorage } from '../../api/saveStorage.ts';
import { prefixedStorage } from './storage3d.ts';

/** Call only for optional advice. Rewards and refusals always get their own feedback. */
export function hintTracker(storage: SaveStorage) {
  const seen = new Set<string>();
  return (id: string): boolean => {
    if (seen.has(id)) return false;
    seen.add(id);
    const key = 'pixel-hotel.hint.' + id;
    if (storage.get(key) !== null) return false;
    return storage.set(key, '1');
  };
}

export const firstHint = hintTracker(prefixedStorage(browserStorage()));
