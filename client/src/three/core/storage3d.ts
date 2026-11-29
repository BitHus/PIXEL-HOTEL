// 3D: the 3D page keeps its own save (owner rule until the switch-over): every key of the normal storage gets a prefix,
// so the 3D page can never read, write or back up over the player's real 2D save. Same SaveStorage interface as the 2D game.
import type { SaveStorage } from '../../api/saveStorage.ts';

export const THREE_SAVE_PREFIX = 'ph3d:';

/** The same storage, but every key lives under `prefix` (get, set and remove alike). */
export function prefixedStorage(base: SaveStorage, prefix: string = THREE_SAVE_PREFIX): SaveStorage {
  return {
    get: (key) => base.get(prefix + key),
    set: (key, value) => base.set(prefix + key, value),
    remove: (key) => base.remove(prefix + key),
  };
}
