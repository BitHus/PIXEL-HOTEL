// SAFE LOAD (1 Dec 2026): the storage side of "never lose a save". The rules here:
// - the automatic backup is replaced only after the game STARTED from a save (LocalGameAPI.confirmStarted), never before;
// - a save text this build cannot use is copied to a `.damaged` slot before anything is written over it;
// - a save or backup from a NEWER build (after a rollback of the website) is never removed or written over;
// - old versioned keys are removed only after the new save and the backup were written; the newest old one stays.

import { CELLAR_REFUND_NOTE, readSave, SAVE_BACKUP_KEY, SAVE_VERSION, saveKey, saveSummary, innDoorNotice, KITCHEN_MOVED_NOTICE, TAVERN_BAR_NOTICE, type LoadResult } from '@pixel-hotel/shared';
import { gzipSync, gunzipSync, strFromU8, strToU8 } from 'three/examples/jsm/libs/fflate.module.js';
import { forgetCloudSync } from './cloudSave.ts';
import type { SaveStorage } from './saveStorage.ts';

export { SAVE_TAB_KEY } from './saveStorage.ts';

export const SAVE_TROUBLE_NOTICE = 'Your progress could not be saved on this device (storage is full or blocked). You can keep playing, but it may be lost when you close the page.';
/** After a purchase that could not be written (LocalGameAPI.commitPaid). */
export const NOT_BOUGHT_NOTICE = 'Nothing was bought: this device cannot save right now (storage is full or blocked).';
/** After a smelt, forge or craft that could not be written. */
/** A closed pouch or chest that could not be opened: it stays closed in the bag. */
export const NOT_OPENED_NOTICE = 'Nothing was opened: this device cannot save right now (storage is full or blocked).';
/** A pouch or chest that was not picked up (dungeonApi.ts, lakesideApi.ts): it lies where it was. */
export const NOT_PICKED_NOTICE = 'You cannot take it now, it stays there: this device cannot save right now (storage is full or blocked).';
/** The crypt or the mine was not entered: what you find there could not be kept. */
export const NOT_ENTERED_NOTICE = 'You did not go in and paid nothing: this device cannot save right now (storage is full or blocked).';
export const NOT_MADE_NOTICE = 'Nothing was made or used up: this device cannot save right now (storage is full or blocked).';
/** The same halfway a Max craft or smelt: `made` of them are done and saved, only the rest is not. */
export const notMadeNotice = (made = 0): string => (made > 0 ? `${made} made and saved. The rest was not made or used up: this device cannot save right now (storage is full or blocked).` : NOT_MADE_NOTICE);
/** After a trophy that could not be written (progressApi.claimTrophy). */
export const NOT_TAKEN_NOTICE = 'The trophy still waits for you: this device cannot save right now (storage is full or blocked).';
export const FROM_BACKUP_NOTICE = 'Your save could not be read, so the automatic backup was loaded. Your old save is kept on this device.';
export const FROM_OLDER_NOTICE = 'Your save could not be read, so an older save was loaded. Your old save is kept on this device.';
export const ALL_FAILED_NOTICE = 'Your save could not be read. A new game was started. Your old save is kept on this device.';
export const NEWER_SAVE_NOTICE = 'This device has a save from a newer version of the game. This version cannot read it: it is kept, and it comes back when the game is updated.';
export const DROPPED_NOTICE = 'Some things in your save could not be read and were left out. Your old save is kept on this device.';

export const LATER_PLAY_NOTICE = 'An older version of the game was opened later on this device. Its game is kept: see Menu > Settings.';

export const OTHER_TAB_NOTICE = 'The game is open in another tab. Your progress is safe there; this one has stopped.';
let tabCount = 0;
/** A fresh mark, always the same length: writing it over an old one needs no extra room in a full storage. */
export const newTabMark = (): string => `t${[...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('')}${String(++tabCount % 1000).padStart(3, '0')}`;

/** How many versions above ours are looked for (a website rolled back to an older build). */
const NEWER_LOOK = 20;
const DAMAGED_SLOTS = ['.damaged', '.damaged2', '.damaged3'] as const;

export function damagedKeys(): string[] {
  return DAMAGED_SLOTS.map((s) => `${saveKey()}${s}`);
}

/** Five rotating slots. Archives also collect legacy copies and unfinished import promotions. */
export function recoveryKeys(get?: SaveStorage['get']): string[] {
  const keys = [...damagedKeys(), `${saveKey()}.rescue1`, `${saveKey()}.rescue2`];
  if (get) {
    for (let i = 3; get(`${saveKey()}.rescue${i}`) !== null; i++) keys.push(`${saveKey()}.rescue${i}`);
  }
  return keys;
}

/** Ignore only the clock in our serialized save header, never timestamps inside the state. */
export function saveContent(text: string): string {
  return text.replace(/^(\{"version":\d+,"savedAt":)\d+(?=,"state":\{)/, '$1null');
}

// Imported files can have identical or decreasing timestamps. Track slot indices oldest first,
// with ! for a copy that failed to start. Older installations have only savedAt.
const RECOVERY_ORDER = 'pixel-hotel.save.recoveryOrder';

export function keepCopy(storage: SaveStorage, text: string, purpose: 'main' | 'failed' | 'running' = 'main'): boolean {
  const order = storage.get(RECOVERY_ORDER)?.split(',') ?? [];
  const slots = recoveryKeys().map((key, index) => {
    const id = String(index);
    const failed = order.includes('!' + id);
    const tag = failed ? '!' + id : id;
    return { key, id, tag, failed, rank: order.indexOf(tag), old: storage.get(key) };
  });
  const wanted = saveContent(text);
  const same = slots.find(s => s.old !== null && saveContent(s.old) === wanted);
  const occupied = slots.filter(s => s.old !== null).sort((a, b) =>
    a.rank - b.rank || savedAtOf(a.old!) - savedAtOf(b.old!));
  let target = same ?? slots.find(s => s.old === null);
  if (!target) {
    // Prefer a whole game. If none remains, protect the last one that still opens in part.
    let working: (typeof slots)[number] | undefined;
    for (const s of [...occupied].reverse()) {
      if (s.failed) continue;
      const r = readSave(s.old!);
      if (!r.ok) continue;
      if (!r.dropped) {
        working = s;
        break;
      }
      working ??= s;
    }
    target = occupied.find(s => s !== working);
  }
  if (!target) return false;
  if (!same && (!storage.set(target.key, text) || storage.get(target.key) !== text)) return false;
  const tags = occupied.filter(s => s !== target).map(s => s.tag);
  const failed = purpose === 'failed' || (same?.failed && purpose !== 'running');
  tags.push((failed ? '!' : '') + target.id);
  storage.set(RECOVERY_ORDER, tags.join(','));
  return true;
}

/** The version a save text says it is, or null. */
function textVersion(text: string): number | null {
  try {
    const v = (JSON.parse(text) as { version?: unknown } | null)?.version;
    return typeof v === 'number' ? v : null;
  } catch {
    return null;
  }
}

/** True when a save from a newer build is on this device (its own versioned key, or the backup). */
export function hasNewerSave(storage: SaveStorage): boolean {
  for (let v = SAVE_VERSION + 1; v <= SAVE_VERSION + NEWER_LOOK; v++) if (storage.get(saveKey(v)) !== null) return true;
  const backup = storage.get(SAVE_BACKUP_KEY);
  return backup !== null && (textVersion(backup) ?? 0) > SAVE_VERSION;
}

/** The older versioned saves that exist, newest first. */
export function olderSaves(storage: SaveStorage): { key: string; text: string }[] {
  const out: { key: string; text: string }[] = [];
  for (let v = SAVE_VERSION - 1; v >= 1; v--) {
    const text = storage.get(saveKey(v));
    if (text !== null) out.push({ key: saveKey(v), text });
  }
  return out;
}

/**
 * Replaces the automatic backup with `text` (a save the game started from). A backup from a newer build stays. A backup this build
 * cannot read whole is copied into the recovery ring first.
 * False = the backup was not replaced.
 */
export function writeBackup(storage: SaveStorage, text: string): boolean {
  const old = storage.get(SAVE_BACKUP_KEY);
  if (old === text) return true;
  if (old !== null) {
    if ((textVersion(old) ?? 0) > SAVE_VERSION) return false;
    const r = readSave(old);
    if ((!r.ok || r.dropped > 0) && !keepCopy(storage, old)) return false;
  }
  return storage.set(SAVE_BACKUP_KEY, text);
}

/**
 * Removes old versioned saves. Call it only after the current save and the backup were written. The newest old one stays, and the
 * newest one that reads whole (if that is another); a save that does not read whole is never removed, nor one that was played later than
 * the newer versions or is still offered (laterPlay); nothing happens while a newer save is on the device.
 */
export function cleanupOldSaves(storage: SaveStorage): void {
  if (hasNewerSave(storage)) return;
  let keptAt: number | null = null;
  for (const old of olderSaves(storage)) {
    const r = readSave(old.text);
    if (!r.ok || r.dropped > 0) continue;
    const at = savedAtOf(old.text);
    if (keptAt !== null && at <= keptAt && storage.get(LATER_PLAY_KEY) !== laterMark(old)) storage.remove(old.key);
    else keptAt = at;
  }
}

// LATER PLAY (2 Jan): the website went back to an older version for a while and the game was opened there: it wrote its own, older key. The date
// alone cannot tell which game is the better one (only opening it stamps it too), so nothing is switched: the player is told once and may load it.
const LATER_PLAY_KEY = 'pixel-hotel.save.laterplay';
const savedAtOf = (text: string): number => saveSummary(text)?.savedAt ?? 0;
const laterMark = (o: { key: string; text: string }): string => `${o.key}|${savedAtOf(o.text)}`;

/** The older version's save that is offered, or null. */
export function laterPlay(storage: SaveStorage): string | null {
  const mark = storage.get(LATER_PLAY_KEY);
  return mark === null ? null : (olderSaves(storage).find((o) => laterMark(o) === mark)?.text ?? null);
}

/** On opening the game saved at `openedAt`: marks the last older save written after it. True = a new one, tell the player. */
export function noteLaterPlay(storage: SaveStorage, openedAt: number): boolean {
  const later = olderSaves(storage).filter((o) => savedAtOf(o.text) > openedAt).sort((a, b) => savedAtOf(b.text) - savedAtOf(a.text));
  const found = later.find((o) => {
    const r = readSave(o.text);
    return r.ok && r.state.playerCreated;
  });
  if (!found) return false;
  const mark = laterMark(found);
  const known = storage.get(LATER_PLAY_KEY);
  if (known === mark || known === `${mark}|loaded`) return false;
  storage.set(LATER_PLAY_KEY, mark);
  return true;
}

/** The offered save was loaded: it is not offered again. */
export function laterPlayLoaded(storage: SaveStorage): void {
  const mark = storage.get(LATER_PLAY_KEY);
  if (mark !== null) storage.set(LATER_PLAY_KEY, `${mark}|loaded`);
}

/** The message after an old save was migrated. */
export function migratedNotice(r: Extract<LoadResult, { ok: true }>): string {
  const back = r.returnedToBag;
  const extra = back > 0 ? ` ${back} ${back === 1 ? 'item' : 'items'} did not fit the new building grid and went back to your bag.` : '';
  const farm = r.farmChanged
    ? ' The farm is free-form now: your old plots are soil cells. Select a seed and tap soil to plant, punch a grown plant to harvest it.'
    : '';
  const kitchen = r.kitchenChanged
    ? ` Cooking has moved: you cook on a stove in your tavern now (the farm has no pot any more).${r.state.items.some((i) => i.typeId === 'stove' && i.roomId === null) ? ' A stove is in your bag: place it in the tavern.' : ''}`
    : '';
  const closed = r.shopClosed ? ' Nobody buys loot at a stall any more: goods that were on your stall are back in your bag, and stalls, shelves and cases are decor. Earn gems by serving guests in your tavern.' : '';
  const bar = r.barChanged
    ? ` ${TAVERN_BAR_NOTICE}${r.state.items.some((i) => (i.typeId === 'register' || i.typeId === 'tap_stand') && i.roomId === null) ? ' The bar had no free cell for everything: the rest is in your bag.' : ''}`
    : '';
  const doors = r.doorsChanged > 0 ? ` ${innDoorNotice(r.doorsChanged)}` : '';
  const racks = r.version < 36 && r.state.items.some((i) => i.typeId === 'keg_rack' && i.roomId === r.state.player.cellarRoomId);
  const rooms = r.version < 36 ? ` ${KITCHEN_MOVED_NOTICE}${racks ? ' Your cellar holds keg racks.' : ''}` : '';
  // SAVE 92 (30 Dec): the bigger rooms, and the cellar that everybody has.
  const refund = r.state.ledger.find((e) => e.note === CELLAR_REFUND_NOTE);
  const { tavern, cellar, given } = r.grew;
  const size = tavern && cellar ? ' Your tavern and cellar are bigger now.' : tavern ? ' Your tavern is bigger now.' : cellar ? ' Your cellar is bigger now.' : '';
  const bigger = `${size}${given ? ' You have a cellar now, free: the door is in your tavern.' : ''}${r.version < 92 && refund ? ` The cellar is free for everyone now: the ${refund.gemsDelta} gems you paid for yours are back.` : ''}`;
  // SAVE 93: the vault with the big stair for a cellar from before.
  const bagged = r.stair?.bagged ?? 0;
  const stair = r.stair ? ` Your cellar has the big stone stair now. What stood in its way moved aside${bagged > 0 ? `; ${bagged} ${bagged === 1 ? 'thing is' : 'things are'} in your bag` : ''}.` : '';
  if (stair && r.version === 92) return stair.trim(); // the only news: short, so the note on a phone shows all of it
  return `Your save was updated to the new version of the game.${extra}${farm}${kitchen}${closed}${bar}${doors}${rooms}${bigger}${stair}`;
}

// ---------- The way forward when the game cannot start (the 3D start-error screen) ----------

/** The player's save text as it is on the device (for a download), or null. */
export function savedText(storage: SaveStorage): string | null {
  return storage.get(saveKey()) ?? olderSaves(storage)[0]?.text ?? storage.get(SAVE_BACKUP_KEY);
}

/** True when there is a backup that reads and is not the current save. */
export function canUseBackup(storage: SaveStorage): boolean {
  const backup = storage.get(SAVE_BACKUP_KEY);
  return backup !== null && backup !== storage.get(saveKey()) && readSave(backup).ok;
}

// A full ring may have room only for a compressed staging copy. If the final
// move fails, the archive must still be able to read that extra rescue slot.
const PACKED = 'ph-rescue-gzip:';
export function recoveryText(key: string, value: string): string {
  if (!key.startsWith(`${saveKey()}.rescue`) || !value.startsWith(PACKED)) return value;
  try {
    return strFromU8(gunzipSync(strToU8(value.slice(PACKED.length), true)));
  } catch {
    return value;
  }
}

/** Stage copies in empty slots only. A failed import must never need a write to undo it. */
export function withImportCopies(storage: SaveStorage, attempt: (copies: SaveStorage) => boolean): boolean {
  const staged = new Map<string, string>();
  let order: string | null = null;
  const copies: SaveStorage = {
    get(key) {
      if (key === RECOVERY_ORDER && order !== null) return order;
      const slot = staged.get(key);
      if (!slot) return storage.get(key);
      const text = storage.get(slot);
      return text === null ? null : recoveryText(slot, text);
    },
    set(key, text) {
      if (key === RECOVERY_ORDER) {
        order = text;
        return true;
      }
      if (staged.has(key)) return false;
      let slot = key;
      if (storage.get(key) !== null) {
        let i = 3;
        do { slot = `${saveKey()}.rescue${i++}`; } while (storage.get(slot) !== null);
      }
      if (!storage.set(slot, text)) {
        if (slot === key) return false;
        const packed = PACKED + strFromU8(gzipSync(strToU8(text)), true);
        if (packed.length >= text.length || !storage.set(slot, packed)) return false;
      }
      staged.set(key, slot);
      return copies.get(key) === text;
    },
    remove() { throw new Error('Cannot remove copies during import'); },
  };
  const original = storage.get(saveKey());
  const ok = attempt(copies);
  // Another tab can take ownership just after the main write. Keep the staged games then.
  if (!ok && storage.get(saveKey()) !== original) return false;
  // Work backwards so a refused promotion never leaves a gap in the rescue keys.
  for (const [key, slot] of [...staged].reverse()) {
    if (ok) {
      if (key === slot) continue;
      const text = copies.get(key);
      if (text === null || !storage.set(key, text) || storage.get(key) !== text) return true;
    }
    storage.remove(slot);
  }
  if (ok && order !== null) storage.set(RECOVERY_ORDER, order);
  return ok;
}

/** Makes `text` the current save, after the current one was copied away. */
export function replaceSave(storage: SaveStorage, text: string): boolean {
  const current = storage.get(saveKey()) ?? olderSaves(storage)[0]?.text ?? null;
  const r = readSave(text);
  if (!withImportCopies(storage, copies =>
    (current === null || keepCopy(copies, current)) &&
    (!r.ok || !r.dropped || keepCopy(copies, text)) &&
    storage.set(saveKey(), text))) return false;
  forgetCloudSync(storage); // not the game that was synced: the cloud save is only replaced after a question
  return true;
}
