// GREAT RESET (owner 15 Dec 2026): the FRESH START EPOCH. The device keeps the world epoch it last played in (a small key of its own,
// NOT in GameState: no SAVE bump). At boot, when a save is on the device and its epoch is missing or lower than WORLD_EPOCH, the whole
// save (current key, older versions, newer ones, the backup, the damaged copies) moves into ONE archive key, nothing is deleted before
// the archive reads back the same; the cloud session of the wiped server is dropped (it can never pull the old world back), the
// epoch is set, and a one-time note waits for the game. Then the normal NEW GAME flow runs (character maker, staged discovery, guide).
// A brand-new device only gets the epoch. Dev only: ?restorearchive (dev server / local host, api/pageQuery.ts) puts the newest archive back.
import { SAVE_BACKUP_KEY, SAVE_VERSION, WORLD_EPOCH, saveKey } from '@pixel-hotel/shared';
import { CLOUD_DEVICE_KEY, CLOUD_ENDED_KEY, CLOUD_LASTSYNC_KEY, CLOUD_LASTSYNC_USER_KEY, CLOUD_PROOF_KEY, CLOUD_OWNER_KEY, CLOUD_SENT_KEY, CLOUD_SESSION_KEY } from './cloudSave.ts';
import { recoveryKeys, recoveryText } from './safeLoad.ts';
import type { SaveStorage } from './saveStorage.ts';

/** The device's world epoch (a whole number as text). */
export const EPOCH_KEY = 'pixel-hotel.world-epoch';
/** '1' = the reset note still has to be shown (once). */
export const EPOCH_NOTE_KEY = 'pixel-hotel.world-reset-note';
/** Archive keys start with this: ph-archive-before-reset-<epoch>-<savedAt>[-n]. */
export const ARCHIVE_PREFIX = 'ph-archive-before-reset-';
/** The list of archive keys on this device (JSON string array), so the dev restore finds them without scanning storage. */
export const ARCHIVE_LIST_KEY = 'pixel-hotel.world-archives';
export const RESET_NOTE = 'The world was reset: welcome back, start fresh.';
/** RESET ACCOUNT (Settings, owner 18 Dec): EPOCH_NOTE_KEY holds this value after the player's own reset; its note is PLAYER_RESET_NOTE. */
export const PLAYER_RESET_MARK = 'player';
export const PLAYER_RESET_NOTE = 'A fresh start. Your old game is kept as a copy on this device.';
/** The URL word (dev server / local host only) that puts the newest archive back. */
export const RESTORE_WORD = 'restorearchive';
/** Newer save versions looked for (a build rolled back), the same reach as safeLoad. */
const NEWER_LOOK = 20;

/** The cloud keys of the wiped server: dropped at a reset (the session, the sync time and owner, the guest device secret). */
export const CLOUD_RESET_KEYS: readonly string[] = [CLOUD_SESSION_KEY, CLOUD_LASTSYNC_KEY, CLOUD_LASTSYNC_USER_KEY, CLOUD_PROOF_KEY, CLOUD_OWNER_KEY, CLOUD_SENT_KEY, CLOUD_ENDED_KEY, CLOUD_DEVICE_KEY];

export type EpochAction = 'none' | 'stamp' | 'archive';

/** The device epoch from its stored text: 0 when missing or not a whole number >= 0. Pure. */
export function parseEpoch(raw: string | null): number {
  if (raw === null) return 0;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 ? n : 0;
}

/** What a boot does: nothing (epoch current), only set the epoch (no save), or archive the save first. Pure. */
export function epochAction(deviceEpoch: number, hasSave: boolean, worldEpoch: number = WORLD_EPOCH): EpochAction {
  if (deviceEpoch >= worldEpoch) return 'none';
  return hasSave ? 'archive' : 'stamp';
}

/** The archive key name for a save moved away before the reset to `epoch`; `n` > 1 for a second archive with the same savedAt. Pure. */
export function archiveKey(epoch: number, savedAt: number | null, n = 1): string {
  return `${ARCHIVE_PREFIX}${epoch}-${savedAt ?? 0}${n > 1 ? `-${n}` : ''}`;
}

/** Every key a save can live under on this device (current, older, newer versions, backup, damaged copies). */
export function saveKeysAll(get: SaveStorage['get'] = () => null): string[] {
  const keys: string[] = [];
  for (let v = SAVE_VERSION + NEWER_LOOK; v >= 1; v--) keys.push(saveKey(v));
  keys.push(SAVE_BACKUP_KEY, ...recoveryKeys(get));
  return keys;
}

/** The save keys present on this device with their text. */
export function presentSaveKeys(storage: SaveStorage): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of saveKeysAll(key => storage.get(key))) {
    const t = storage.get(k);
    if (t !== null) out[k] = recoveryText(k, t);
  }
  return out;
}

/** `keys` in saveKeysAll order (to compare two key sets). Pure. */
function presentOrder(keys: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of saveKeysAll(key => keys[key] ?? null)) if (keys[k] !== undefined) out[k] = keys[k];
  return out;
}

/** The archive: every save key's text as it was, plus where it came from. */
export interface SaveArchive {
  kind: 'ph-save-archive';
  /** The device epoch before the reset (0 = none stored). */
  fromEpoch: number;
  /** The epoch the device moved to. */
  toEpoch: number;
  /** savedAt of the save it was (null = unreadable). */
  savedAt: number | null;
  archivedAt: number;
  keys: Record<string, string>;
  /** RESET ACCOUNT: 'player-reset' = the player reset this device in Settings (fromEpoch === toEpoch then); absent = a world reset or a restore. */
  reason?: 'player-reset';
}

/** savedAt of the newest save text among `keys` (the current-version key first, then the rest). Pure. */
export function archiveSavedAt(keys: Record<string, string>): number | null {
  let best: number | null = null;
  for (const text of Object.values(keys)) {
    try {
      const at = (JSON.parse(text) as { savedAt?: unknown } | null)?.savedAt;
      if (typeof at === 'number' && Number.isFinite(at) && (best === null || at > best)) best = at;
    } catch {
      // a damaged text has no savedAt
    }
  }
  return best;
}

function readList(storage: SaveStorage): string[] {
  try {
    const v = JSON.parse(storage.get(ARCHIVE_LIST_KEY) ?? '[]') as unknown;
    return Array.isArray(v) ? v.filter((k): k is string => typeof k === 'string') : [];
  } catch {
    return [];
  }
}

/** Writes `archive` under a free archive key and in the list, and checks that both read back; the key, or null when the storage refused (nothing removed then). */
function writeArchive(storage: SaveStorage, archive: SaveArchive): string | null {
  const text = JSON.stringify(archive);
  let n = 1;
  let key = archiveKey(archive.toEpoch, archive.savedAt, n);
  while (storage.get(key) !== null && storage.get(key) !== text) key = archiveKey(archive.toEpoch, archive.savedAt, ++n);
  const wasThere = storage.get(key) !== null; // the same archive, left by an earlier try
  if (!storage.set(key, text) || storage.get(key) !== text) return null;
  const list = readList(storage);
  if (list.includes(key)) return key;
  if (storage.set(ARCHIVE_LIST_KEY, JSON.stringify([...list, key])) && readList(storage).includes(key)) return key;
  // An archive nobody can find is no archive: the saves stay where they are.
  if (!wasThere) storage.remove(key);
  return null;
}

export interface EpochResult {
  action: EpochAction;
  /** The archive key the save went to (action 'archive' only). */
  archivedTo?: string;
  /** True when the archive could not be written: the save stays where it was, the epoch is NOT set (the next boot tries again). */
  failed?: boolean;
}

/**
 * The boot step. Idempotent: a second run on the same device does nothing. No data loss: the save keys are removed only after their
 * archive reads back the same text; if it cannot be written nothing changes. `now` is only stamped into the archive.
 */
export function applyWorldEpoch(storage: SaveStorage, now: number, worldEpoch: number = WORLD_EPOCH): EpochResult {
  const from = parseEpoch(storage.get(EPOCH_KEY));
  const keys = presentSaveKeys(storage);
  const action = epochAction(from, Object.keys(keys).length > 0, worldEpoch);
  if (action === 'none') return { action };
  // A session of the wiped server: dropped in both cases, so the cloud can never pull the old world back.
  const hadSession = storage.get(CLOUD_SESSION_KEY) !== null;
  let archivedTo: string | undefined;
  if (action === 'archive') {
    const key = writeArchive(storage, { kind: 'ph-save-archive', fromEpoch: from, toEpoch: worldEpoch, savedAt: archiveSavedAt(keys), archivedAt: now, keys });
    if (key === null) return { action, failed: true };
    for (const k of Object.keys(keys)) storage.remove(k);
    archivedTo = key;
  }
  for (const k of CLOUD_RESET_KEYS) storage.remove(k);
  storage.set(EPOCH_KEY, String(worldEpoch));
  if (action === 'archive' || hadSession) storage.set(EPOCH_NOTE_KEY, '1');
  return archivedTo ? { action, archivedTo } : { action };
}

/** The one-time reset note: returned once (and forgotten), then null. */
export function takeResetNote(storage: SaveStorage): string | null {
  const mark = storage.get(EPOCH_NOTE_KEY);
  if (mark === null) return null;
  storage.remove(EPOCH_NOTE_KEY);
  return mark === PLAYER_RESET_MARK ? PLAYER_RESET_NOTE : RESET_NOTE;
}

/**
 * RESET ACCOUNT (Settings): moves every save key on this device into ONE archive (reason 'player-reset', the device epoch stays) and
 * removes the originals only after the archive reads back the same. { archivedTo } = done; { failed } = storage refused, NOTHING changed;
 * {} = there was no save to keep.
 */
export function archiveForPlayerReset(storage: SaveStorage, now: number): { archivedTo?: string; failed?: boolean } {
  const keys = presentSaveKeys(storage);
  if (Object.keys(keys).length === 0) return {};
  const epoch = Math.max(WORLD_EPOCH, parseEpoch(storage.get(EPOCH_KEY)));
  const key = writeArchive(storage, { kind: 'ph-save-archive', fromEpoch: epoch, toEpoch: epoch, savedAt: archiveSavedAt(keys), archivedAt: now, keys, reason: 'player-reset' });
  if (key === null) return { failed: true };
  for (const k of Object.keys(keys)) storage.remove(k);
  storage.set(EPOCH_KEY, String(epoch));
  return { archivedTo: key };
}

/** The archive keys on this device, oldest first. */
export function archiveKeys(storage: SaveStorage): string[] {
  return readList(storage).filter((k) => storage.get(k) !== null);
}

/**
 * DEV ONLY: puts the archive at `key` (default: the newest) back as the device save. The save that is there now is archived first
 * (nothing lost), the epoch stays set (so the next boot keeps the restored save). False = nothing changed.
 */
export function restoreArchive(storage: SaveStorage, now: number, key: string | null = null): boolean {
  // Default: the newest archive a RESET made, a world reset or the player's own (a save set aside by an earlier restore has
  // fromEpoch === toEpoch and no reason, and is skipped).
  const resets = archiveKeys(storage).filter((a) => {
    try {
      const v = JSON.parse(storage.get(a) ?? 'null') as SaveArchive | null;
      return v !== null && (v.fromEpoch < v.toEpoch || v.reason === 'player-reset');
    } catch {
      return false;
    }
  });
  const k = key ?? resets[resets.length - 1] ?? null;
  if (k === null) return false;
  let archive: SaveArchive;
  try {
    archive = JSON.parse(storage.get(k) ?? 'null') as SaveArchive;
  } catch {
    return false;
  }
  if (archive?.kind !== 'ph-save-archive' || typeof archive.keys !== 'object' || archive.keys === null) return false;
  const current = presentSaveKeys(storage);
  // Already back (the URL word left on for a reload): nothing to do.
  if (JSON.stringify(current) === JSON.stringify(presentOrder(archive.keys))) return true;
  if (Object.keys(current).length > 0) {
    const epoch = parseEpoch(storage.get(EPOCH_KEY));
    const kept = writeArchive(storage, { kind: 'ph-save-archive', fromEpoch: epoch, toEpoch: epoch, savedAt: archiveSavedAt(current), archivedAt: now, keys: current });
    if (kept === null) return false;
    for (const c of Object.keys(current)) storage.remove(c);
  }
  for (const [sk, text] of Object.entries(archive.keys)) storage.set(sk, text);
  storage.set(EPOCH_KEY, String(Math.max(WORLD_EPOCH, parseEpoch(storage.get(EPOCH_KEY)))));
  storage.remove(EPOCH_NOTE_KEY);
  return true;
}

/** The boot hook (main.ts, before openGame3d): the dev restore when `search` has ?restorearchive (only honoured on trusted hosts by
 *  pageSearch), then the epoch step. */
export function runWorldEpoch(storage: SaveStorage, search: string, now: number): EpochResult & { restored?: boolean } {
  if (new URLSearchParams(search).has(RESTORE_WORD)) {
    const restored = restoreArchive(storage, now);
    return { action: 'none', restored };
  }
  return applyWorldEpoch(storage, now);
}
