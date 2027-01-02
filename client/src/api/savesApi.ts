// LocalGameAPI helpers: saving tools. Each method takes the API instance first and does what the
// class method of the same name did (R1 split: no change in behaviour; the class delegates here).

import {
  SAVE_BACKUP_KEY,
  createNewPlayer,
  peekSave,
  readSave,
  saveKey,
  toSaveText,
} from '@pixel-hotel/shared';
import { type SaveResult } from './apiShared.ts';
import type { SavePeek, SaveProblem } from '@pixel-hotel/shared';
import type { SaveStorage } from './saveStorage.ts';
import type { LocalGameAPI } from './localGameAPI.ts';
import { worldsApi } from './worldsApi.ts';
import { keepCopy, OTHER_TAB_NOTICE, saveContent, withImportCopies, writeBackup } from './safeLoad.ts';
import { beforeCloudText } from './beforeCloud.ts';

export function problemMessage(problem: SaveProblem): string {
  switch (problem) {
    case 'bad_json':
    case 'not_a_save':
      return 'That is not a PocketBarrel save file.';
    case 'too_new':
      return 'That save is from a newer version of the game.';
    case 'too_old':
      return 'That save is from an old version that cannot be updated.';
    case 'invalid':
      return 'That save file is damaged.';
  }
}

/**
 * The title screen's hook (UI round 4): is there a saved game to continue? Call it BEFORE LocalGameAPI.open (open always writes a save).
 * `canContinue` = the save reads and the character was made: show Continue (with playerName, innName, level, savedAt) and New game;
 * else show only New game. Choosing New game on an existing save: open the API, then api.newGame() (the old save becomes the backup).
 */
export function peekSavedGame(storage: SaveStorage): SavePeek {
  return peekSave((key) => storage.get(key));
}

const NOT_WRITTEN = 'That save could not be stored on this device (storage is full or blocked), so nothing was changed.';
const NOT_KEPT = 'Your current game could not be backed up (storage is full or blocked), so nothing was changed.';

/**
 * Keeps the current game before a save tool replaces it: as the backup, or (when the backup is from a newer build) as a copy.
 * False = it could not be kept, so nothing may be replaced. With nothing stored yet there is nothing to lose.
 */
function keepCurrent(h: LocalGameAPI, importing = false): boolean {
  const text = toSaveText(h.state, h.stamp());
  const backup = h.storage.get(SAVE_BACKUP_KEY);
  // replaceKeeping has already saved the device game unless it changed since its last write.
  const kept = importing && [beforeCloudText(h.storage), backup].some(old => old !== null && saveContent(old) === saveContent(text));
  const canReplace = !importing || backup === null;
  if (kept || (canReplace && writeBackup(h.storage, text)) || keepCopy(h.storage, text, 'running') || h.storage.get(saveKey()) === null) {
    h.pendingBackup = null;
    return true;
  }
  h.reportSaveTrouble();
  return false;
}

export const savesApi = {
  exportSave(h: LocalGameAPI): string {
    return toSaveText(h.state, h.stamp());
  },

  importSave(h: LocalGameAPI, text: string): SaveResult {
    if (!h.ownsSave()) return { ok: false, message: OTHER_TAB_NOTICE };
    const r = readSave(text);
    if (!r.ok) return { ok: false, message: problemMessage(r.problem) };
    if (!h.canStart(r.state)) return { ok: false, message: problemMessage('invalid') };
    const pending = h.pendingBackup;
    let kept = false;
    if (!withImportCopies(h.storage, () => {
      kept = keepCurrent(h, true);
      if (!kept) return false;
      worldsApi.leaveWorld(h);
      return h.commitStored(r.state);
    })) {
      h.pendingBackup = pending;
      return { ok: false, message: kept ? NOT_WRITTEN : NOT_KEPT };
    }
    if (r.dropped > 0) keepCopy(h.storage, text, 'free');
    h.runPaused = r.state.run !== null;
    return { ok: true };
  },

  hasBackup(h: LocalGameAPI): boolean {
    const b = h.storage.get(SAVE_BACKUP_KEY);
    return b !== null && readSave(b).ok;
  },

  restoreBackup(h: LocalGameAPI): SaveResult {
    if (!h.ownsSave()) return { ok: false, message: OTHER_TAB_NOTICE };
    const b = h.storage.get(SAVE_BACKUP_KEY);
    const r = b !== null ? readSave(b) : null;
    if (!r) return { ok: false, message: 'There is no backup yet.' };
    if (!r.ok) return { ok: false, message: problemMessage(r.problem) };
    if (!h.canStart(r.state)) return { ok: false, message: problemMessage('invalid') };
    if (!keepCurrent(h)) return { ok: false, message: NOT_KEPT };
    worldsApi.leaveWorld(h);
    if (!h.commitStored(r.state)) {
      h.storage.set(SAVE_BACKUP_KEY, b!); // the current game took its place just now: the backup must not be lost with a failed swap
      return { ok: false, message: NOT_WRITTEN };
    }
    return { ok: true };
  },

  newGame(h: LocalGameAPI): void {
    if (!h.ownsSave() || !keepCurrent(h)) return;
    worldsApi.leaveWorld(h);
    h.commit(createNewPlayer(undefined, h.now()));
    h.runPaused = false;
  },
};
