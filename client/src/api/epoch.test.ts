import { describe, expect, it } from 'vitest';
import { SAVE_BACKUP_KEY, WORLD_EPOCH, createNewPlayer, saveKey, toSaveText } from '@pixel-hotel/shared';
import { CLOUD_LASTSYNC_KEY, CLOUD_SESSION_KEY } from './cloudSave.ts';
import {
  ARCHIVE_LIST_KEY, ARCHIVE_PREFIX, EPOCH_KEY, RESET_NOTE, applyWorldEpoch, archiveForPlayerReset, archiveKey, archiveKeys, epochAction, parseEpoch, presentSaveKeys,
  restoreArchive, runWorldEpoch, takeResetNote, type SaveArchive,
} from './epoch.ts';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

const T = 1_765_800_000_000;

function oldDevice(): ReturnType<typeof memoryStorage> {
  const st = createNewPlayer(undefined, T - 1000);
  st.playerCreated = true;
  st.player.name = 'Oldie';
  return memoryStorage({
    [saveKey()]: toSaveText(st, T - 500),
    [SAVE_BACKUP_KEY]: toSaveText(st, T - 900),
    [saveKey(40)]: '{"version":40,"savedAt":1,"state":{}}',
    [CLOUD_SESSION_KEY]: '{"token":"dead","username":"oldie"}',
    [CLOUD_LASTSYNC_KEY]: String(T - 500),
    other: 'kept',
  });
}

describe('epoch decision (pure)', () => {
  it('parses the stored epoch, 0 when missing or bad', () => {
    expect(parseEpoch(null)).toBe(0);
    expect(parseEpoch('x')).toBe(0);
    expect(parseEpoch('-1')).toBe(0);
    expect(parseEpoch('1.5')).toBe(0);
    expect(parseEpoch('3')).toBe(3);
  });
  it('archives only a save from an older epoch; a new device is only stamped', () => {
    expect(epochAction(0, true, 1)).toBe('archive');
    expect(epochAction(0, false, 1)).toBe('stamp');
    expect(epochAction(1, true, 1)).toBe('none');
    expect(epochAction(2, true, 1)).toBe('none');
    expect(epochAction(1, true, 2)).toBe('archive');
  });
  it('names archive keys clearly, with a counter for a clash', () => {
    expect(archiveKey(1, 123)).toBe(`${ARCHIVE_PREFIX}1-123`);
    expect(archiveKey(1, null)).toBe(`${ARCHIVE_PREFIX}1-0`);
    expect(archiveKey(1, 123, 2)).toBe(`${ARCHIVE_PREFIX}1-123-2`);
  });
});

describe('applyWorldEpoch', () => {
  it('a brand-new device only gets the epoch (no note, no archive)', () => {
    const s = memoryStorage();
    expect(applyWorldEpoch(s, T)).toEqual({ action: 'stamp' });
    expect(s.get(EPOCH_KEY)).toBe(String(WORLD_EPOCH));
    expect(takeResetNote(s)).toBeNull();
    expect(archiveKeys(s)).toEqual([]);
  });

  it('moves the whole old save into one archive, loses nothing, drops the dead session and leaves a one-time note', () => {
    const s = oldDevice();
    const before = presentSaveKeys(s);
    const r = applyWorldEpoch(s, T);
    expect(r.action).toBe('archive');
    expect(r.archivedTo).toBe(archiveKey(WORLD_EPOCH, T - 500));
    expect(presentSaveKeys(s)).toEqual({});
    const archive = JSON.parse(s.get(r.archivedTo!)!) as SaveArchive;
    expect(archive.keys).toEqual(before);
    expect(archive.fromEpoch).toBe(0);
    expect(s.get(CLOUD_SESSION_KEY)).toBeNull();
    expect(s.get(CLOUD_LASTSYNC_KEY)).toBeNull();
    expect(s.get('other')).toBe('kept');
    expect(takeResetNote(s)).toBe(RESET_NOTE);
    expect(takeResetNote(s)).toBeNull();
  });

  it('is idempotent: a second boot changes nothing', () => {
    const s = oldDevice();
    applyWorldEpoch(s, T);
    const snap = new Map(s.data);
    expect(applyWorldEpoch(s, T + 5)).toEqual({ action: 'none' });
    expect(s.data).toEqual(snap);
  });

  it('writes nothing away when the archive cannot be stored (the next boot tries again)', () => {
    const s = oldDevice();
    const before = new Map(s.data);
    s.set = () => false;
    expect(applyWorldEpoch(s, T)).toEqual({ action: 'archive', failed: true });
    expect(s.data).toEqual(before);
  });

  it('no room for the list that names the archive: the save stays, no loose archive is left, and the next boot does it', () => {
    const s = oldDevice();
    const before = new Map(s.data);
    const set = s.set;
    s.set = (k, v) => k !== ARCHIVE_LIST_KEY && set(k, v);
    expect(applyWorldEpoch(s, T)).toEqual({ action: 'archive', failed: true });
    expect(archiveForPlayerReset(s, T)).toEqual({ failed: true });
    expect(s.data).toEqual(before);
    s.set = set;
    const r = applyWorldEpoch(s, T);
    expect(archiveKeys(s)).toEqual([r.archivedTo]);
  });

  it('an archive that was already there is never removed when the list cannot be written', () => {
    const s = oldDevice();
    const probe = memoryStorage(Object.fromEntries(s.data));
    const key = applyWorldEpoch(probe, T).archivedTo!;
    s.set(key, probe.get(key)!); // left behind without a line in the list by an older build
    const set = s.set;
    s.set = (k, v) => k !== ARCHIVE_LIST_KEY && set(k, v);
    expect(applyWorldEpoch(s, T).failed).toBe(true);
    expect(s.get(key)).toBe(probe.get(key));
    s.set = set;
    expect(applyWorldEpoch(s, T).archivedTo).toBe(key);
    expect(archiveKeys(s)).toEqual([key]);
  });

  it('then the game opens as a NEW game (character maker, staged)', async () => {
    const s = oldDevice();
    applyWorldEpoch(s, T);
    const { api } = LocalGameAPI.open(s, () => T);
    expect(await api.needsNewPlayer()).toBe(true);
  });

  it('a device on the current epoch keeps its save', async () => {
    const s = oldDevice();
    s.set(EPOCH_KEY, String(WORLD_EPOCH));
    expect(applyWorldEpoch(s, T).action).toBe('none');
    const { api } = LocalGameAPI.open(s, () => T);
    expect(await api.needsNewPlayer()).toBe(false);
  });
});

describe('dev restore', () => {
  it('puts the archive back, archives the new save first, and stays put on a reload', async () => {
    const s = oldDevice();
    const before = presentSaveKeys(s);
    applyWorldEpoch(s, T);
    s.set(saveKey(), '{"version":1,"savedAt":42,"state":{}}');
    expect(runWorldEpoch(s, '?restorearchive', T + 10)).toEqual({ action: 'none', restored: true });
    expect(presentSaveKeys(s)).toEqual(before);
    expect(archiveKeys(s)).toHaveLength(2);
    // A reload with the word still on: no new archive, same save.
    runWorldEpoch(s, '?restorearchive', T + 20);
    expect(archiveKeys(s)).toHaveLength(2);
    expect(presentSaveKeys(s)).toEqual(before);
    // The epoch is current: a normal boot keeps the restored save.
    expect(runWorldEpoch(s, '', T + 30).action).toBe('none');
    const { api } = LocalGameAPI.open(s, () => T);
    expect((await api.getPlayer()).name).toBe('Oldie');
  });

  it('does nothing without an archive', () => {
    const s = memoryStorage();
    expect(restoreArchive(s, T)).toBe(false);
  });
});
