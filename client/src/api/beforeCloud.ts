// BEFORE THE CLOUD LOAD (27 Dec): the game a cloud save replaced keeps its own place on the device. The automatic backup could not hold it:
// the page reloads after the load, and the start of that game makes the save just opened (the cloud's) the backup.
// Going back swaps the two, so it can be undone, and forgets the sync time: the next sync asks which game the cloud keeps.
import { SAVE_BACKUP_KEY, saveKey } from '@pixel-hotel/shared';
import { CLOUD_LASTSYNC_KEY, CLOUD_LASTSYNC_USER_KEY, CLOUD_PROOF_KEY, CLOUD_OWNER_KEY, CLOUD_SENT_KEY } from './cloudSave.ts';
import type { SaveStorage } from './saveStorage.ts';

export const BEFORE_CLOUD_KEY = 'pixel-hotel.save.beforecloud';

interface Kept {
  text: string;
  /** The account it belonged to (CLOUD_OWNER_KEY), or null. */
  owner: string | null;
}

function read(storage: SaveStorage): Kept | null {
  try {
    const k = JSON.parse(storage.get(BEFORE_CLOUD_KEY) ?? 'null') as Partial<Kept> | null;
    return typeof k?.text === 'string' ? { text: k.text, owner: typeof k.owner === 'string' ? k.owner : null } : null;
  } catch {
    return null;
  }
}

export const hasBeforeCloud = (storage: SaveStorage): boolean => read(storage) !== null;
export const beforeCloudText = (storage: SaveStorage): string | null => read(storage)?.text ?? null;

export type ReplaceResult = { ok: true } | { ok: false; message: string };
type Import = (text: string) => { ok: boolean; message?: string };

const NO_ROOM = 'There is no room to keep the game of this device, so nothing was changed.';
const FAILED = 'That save could not be loaded here. Nothing was changed.';
const OLD_LOST = 'That save could not be loaded here. Your game is as it was, but an older kept game no longer fits on this device.';

/** Puts `text` in place of this device's game, after that one got its own place. A refusal leaves everything as it was. */
export function replaceKeeping(storage: SaveStorage, text: string, importSave: Import): ReplaceResult {
  const current = storage.get(saveKey());
  const old = storage.get(BEFORE_CLOUD_KEY);
  const backup = storage.get(SAVE_BACKUP_KEY);
  if (current !== null && !storage.set(BEFORE_CLOUD_KEY, JSON.stringify({ text: current, owner: storage.get(CLOUD_OWNER_KEY) ?? storage.get(CLOUD_LASTSYNC_USER_KEY) } satisfies Kept))) return { ok: false, message: NO_ROOM };
  const r = importSave(text);
  if (r.ok) return { ok: true };
  if (old === null) storage.remove(BEFORE_CLOUD_KEY);
  else if (!storage.set(BEFORE_CLOUD_KEY, old)) {
    // Almost full: the import made the current game the backup, and that can be larger than the backup before. With that one back,
    // the older kept game fits as it did. Only while the current game itself still stands.
    if (current !== null && storage.get(saveKey()) === current) {
      if (backup === null) storage.remove(SAVE_BACKUP_KEY);
      else storage.set(SAVE_BACKUP_KEY, backup);
    }
    if (!storage.set(BEFORE_CLOUD_KEY, old)) return { ok: false, message: OLD_LOST };
  }
  return { ok: false, message: r.message ?? FAILED };
}

/** Back to the game from before the cloud load. */
export function backBeforeCloud(storage: SaveStorage, importSave: Import): ReplaceResult {
  const kept = read(storage);
  if (!kept) return { ok: false, message: FAILED };
  const r = replaceKeeping(storage, kept.text, importSave);
  if (!r.ok) return r;
  for (const k of [CLOUD_LASTSYNC_KEY, CLOUD_LASTSYNC_USER_KEY, CLOUD_PROOF_KEY, CLOUD_SENT_KEY]) storage.remove(k);
  if (kept.owner !== null && kept.owner !== '(guest)') storage.set(CLOUD_OWNER_KEY, kept.owner);
  return { ok: true };
}
