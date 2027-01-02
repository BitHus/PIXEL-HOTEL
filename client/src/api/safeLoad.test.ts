// SAFE LOAD (1 Dec 2026): a bad load or a failed write never costs the player's progress.

import { describe, expect, it, vi } from 'vitest';
import { createNewPlayer, readSave, SAVE_BACKUP_KEY, SAVE_VERSION, saveKey, toSaveText, type GameState } from '@pixel-hotel/shared';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage, type SaveStorage } from './saveStorage.ts';
import { canUseBackup, damagedKeys, recoveryKeys, keepCopy, migratedNotice, replaceSave, savedText, SAVE_TROUBLE_NOTICE } from './safeLoad.ts';

const clock = (): number => 5000;
vi.spyOn(console, 'warn').mockImplementation(() => {});

const state = (gems: number): GameState => {
  const s = { ...createNewPlayer(undefined, 1000), playerCreated: true };
  return { ...s, player: { ...s.player, wallet: { ...s.player.wallet, gems } } };
};
const text = (gems: number, version = SAVE_VERSION): string => {
  const file = JSON.parse(toSaveText(state(gems), 1000));
  file.version = version;
  return JSON.stringify(file);
};
/** A save that READS fine but cannot start: the tavern points at a room that is not there. */
const unstartable = (gems: number): string => {
  const file = JSON.parse(text(gems));
  file.state.tavern.roomId = 999;
  return JSON.stringify(file);
};
const gemsOf = (raw: string | null): number => JSON.parse(raw!).state.player.wallet.gems;
/** A storage that refuses writes to the keys `refuse` says. */
function failing(initial: Record<string, string>, refuse: (key: string) => boolean): SaveStorage & { data: Map<string, string> } {
  const m = memoryStorage(initial);
  return { ...m, set: (k, v) => !refuse(k) && m.set(k, v) };
}

describe('SAFE LOAD: opening', () => {
  it('open never replaces the backup; confirmStarted does, with the save the game was opened from', () => {
    const storage = memoryStorage({ [saveKey()]: text(111), [SAVE_BACKUP_KEY]: text(222) });
    const { api } = LocalGameAPI.open(storage, clock);
    expect(gemsOf(storage.get(SAVE_BACKUP_KEY))).toBe(222);
    api.confirmStarted();
    expect(storage.get(SAVE_BACKUP_KEY)).toBe(text(111));
  });

  it('a save that cannot start is kept, and the backup is loaded and stays', () => {
    const storage = memoryStorage({ [saveKey()]: unstartable(111), [SAVE_BACKUP_KEY]: text(222) });
    const { api, notice } = LocalGameAPI.open(storage, clock);
    expect(api.state.player.wallet.gems).toBe(222);
    expect(notice).toMatch(/backup/);
    expect(storage.get(damagedKeys()[0]!)).toBe(unstartable(111));
    api.confirmStarted();
    expect(storage.get(SAVE_BACKUP_KEY)).toBe(text(222));
  });

  it('only when nothing starts there is a new game, and both old texts are kept', () => {
    const storage = memoryStorage({ [saveKey()]: unstartable(111), [SAVE_BACKUP_KEY]: '{broken' });
    const { api, notice } = LocalGameAPI.open(storage, clock);
    expect(api.state.playerCreated).toBe(false);
    expect(notice).toMatch(/new game/);
    api.confirmStarted();
    expect(storage.get(SAVE_BACKUP_KEY)).toBe('{broken');
    expect(damagedKeys().map((k) => storage.get(k))).toEqual(expect.arrayContaining([unstartable(111), '{broken']));
  });

  it('no new game while an older save still works', () => {
    const storage = memoryStorage({ [saveKey()]: '{broken', [saveKey(SAVE_VERSION - 1)]: text(333, SAVE_VERSION - 1) });
    const { api, notice } = LocalGameAPI.open(storage, clock);
    expect(api.state.player.wallet.gems).toBe(333);
    expect(notice).toMatch(/older save/);
  });

  it('when the unusable save cannot be copied away, nothing is written over it', () => {
    const storage = failing({ [saveKey()]: unstartable(111) }, (k) => k.includes('.damaged'));
    const { api } = LocalGameAPI.open(storage, clock);
    const heard: string[] = [];
    api.onSaveTrouble((m) => heard.push(m));
    api.commit(api.state);
    api.confirmStarted();
    expect(storage.get(saveKey())).toBe(unstartable(111));
    expect(heard).toEqual([SAVE_TROUBLE_NOTICE]);
  });

  it('a save with a dropped piece is copied away before it is saved without it', () => {
    const file = JSON.parse(text(111));
    file.state.items[0].typeId = 'from_the_future';
    const raw = JSON.stringify(file);
    const storage = memoryStorage({ [saveKey()]: raw });
    const { notice } = LocalGameAPI.open(storage, clock);
    expect(notice).toMatch(/left out/);
    expect(storage.get(damagedKeys()[0]!)).toBe(raw);
  });

  it('keepCopy fills five slots without duplicates before rotating', () => {
    const storage = memoryStorage();
    for (const t of ['a', 'b', 'b', 'c', 'd', 'e', 'f']) expect(keepCopy(storage, t)).toBe(true);
    expect(recoveryKeys().map(storage.get)).toEqual(['f', 'b', 'c', 'd', 'e']);
  });
});

describe('SAFE LOAD: failed writes', () => {
  it('are told once, also to a listener that comes later, and the game goes on', () => {
    const storage = failing({}, () => true);
    const { api } = LocalGameAPI.open(storage, clock);
    const heard: string[] = [];
    api.onSaveTrouble((m) => heard.push(m));
    for (let i = 0; i < 5; i++) api.commit(api.state);
    expect(heard).toEqual([SAVE_TROUBLE_NOTICE]);
  });

  it('a working storage says nothing', () => {
    const { api } = LocalGameAPI.open(memoryStorage(), clock);
    const heard: string[] = [];
    api.onSaveTrouble((m) => heard.push(m));
    api.commit(api.state);
    expect(heard).toEqual([]);
  });

  it('a backup that cannot be written is told, and no old save is removed', () => {
    const olds = { [saveKey(SAVE_VERSION - 1)]: text(2, SAVE_VERSION - 1), [saveKey(SAVE_VERSION - 2)]: text(3, SAVE_VERSION - 2) };
    const storage = failing({ [saveKey()]: text(1), ...olds }, (k) => k === SAVE_BACKUP_KEY);
    const { api } = LocalGameAPI.open(storage, clock);
    const heard: string[] = [];
    api.onSaveTrouble((m) => heard.push(m));
    api.confirmStarted();
    expect(heard).toHaveLength(1);
    for (const k of Object.keys(olds)) expect(storage.get(k)).not.toBeNull();
  });

  it('new game and import change nothing when the current game cannot be backed up', () => {
    const storage = failing({ [saveKey()]: text(111) }, (k) => k !== saveKey());
    const { api } = LocalGameAPI.open(storage, clock);
    api.newGame();
    expect(api.importSave(text(9)).ok).toBe(false);
    expect(gemsOf(storage.get(saveKey()))).toBe(111);
  });

  it('import refuses a file the game cannot start from', () => {
    const { api } = LocalGameAPI.open(memoryStorage({ [saveKey()]: text(111) }), clock);
    expect(api.importSave(unstartable(9)).ok).toBe(false);
    expect(api.state.player.wallet.gems).toBe(111);
  });
});

describe('SAFE LOAD: old and newer versions', () => {
  const olds = (): Record<string, string> => ({
    [saveKey(SAVE_VERSION - 1)]: text(10, SAVE_VERSION - 1),
    [saveKey(SAVE_VERSION - 2)]: text(20, SAVE_VERSION - 2),
    [saveKey(SAVE_VERSION - 3)]: text(30, SAVE_VERSION - 3),
  });
  const present = (s: SaveStorage): number[] => [1, 2, 3].filter((n) => s.get(saveKey(SAVE_VERSION - n)) !== null);

  it('old keys go only after the game started; the newest old one stays', () => {
    const storage = memoryStorage({ [saveKey()]: text(1), ...olds() });
    const { api } = LocalGameAPI.open(storage, clock);
    expect(present(storage)).toEqual([1, 2, 3]);
    api.confirmStarted();
    expect(present(storage)).toEqual([1]);
  });

  it('when the newest old one does not read, the newest good one stays too, and unreadable ones are not removed', () => {
    const storage = memoryStorage({ [saveKey()]: text(1), ...olds(), [saveKey(SAVE_VERSION - 1)]: '{broken' });
    LocalGameAPI.open(storage, clock).api.confirmStarted();
    expect(present(storage)).toEqual([1, 2]);
  });

  it('no cleanup when the current save cannot be written', () => {
    const storage = failing({ ...olds() }, (k) => k === saveKey());
    LocalGameAPI.open(storage, clock).api.confirmStarted();
    expect(present(storage)).toEqual([1, 2, 3]);
  });

  it('rolled back website: the newer save and the newer backup are never touched, and the player is told', () => {
    const newerMain = text(900, SAVE_VERSION + 1);
    const newerBackup = text(901, SAVE_VERSION + 1);
    const storage = memoryStorage({ ...olds(), [saveKey()]: text(1), [saveKey(SAVE_VERSION + 1)]: newerMain, [SAVE_BACKUP_KEY]: newerBackup });
    const { api, notice } = LocalGameAPI.open(storage, clock);
    const heard: string[] = [];
    api.onSaveTrouble((m) => heard.push(m));
    expect(notice).toMatch(/newer version/);
    api.confirmStarted();
    api.newGame();
    expect(storage.get(saveKey(SAVE_VERSION + 1))).toBe(newerMain);
    expect(storage.get(SAVE_BACKUP_KEY)).toBe(newerBackup);
    expect(present(storage)).toEqual([1, 2, 3]);
    expect(heard).toEqual([]);
  });

  it('only a newer save on the device: a new game here, the newer one stays', () => {
    const newer = text(900, SAVE_VERSION + 1);
    const storage = memoryStorage({ [saveKey(SAVE_VERSION + 1)]: newer, [SAVE_BACKUP_KEY]: newer });
    const { api, notice } = LocalGameAPI.open(storage, clock);
    expect(notice).toMatch(/newer version/);
    expect(notice).not.toMatch(/new game was started/);
    api.confirmStarted();
    expect(storage.get(SAVE_BACKUP_KEY)).toBe(newer);
  });
});

describe('SAFE LOAD: the start-error screen actions', () => {
  it('offers the backup only when it reads and differs, and keeps the current save before swapping', () => {
    const storage = memoryStorage({ [saveKey()]: text(111), [SAVE_BACKUP_KEY]: text(222) });
    expect(canUseBackup(storage)).toBe(true);
    expect(savedText(storage)).toBe(text(111));
    expect(replaceSave(storage, storage.get(SAVE_BACKUP_KEY)!)).toBe(true);
    expect(gemsOf(storage.get(saveKey()))).toBe(222);
    expect(storage.get(damagedKeys()[0]!)).toBe(text(111));
    expect(canUseBackup(storage)).toBe(false);
  });

  it('changes nothing when the current save cannot be kept', () => {
    const storage = failing({ [saveKey()]: text(111) }, (k) => k.includes('.damaged'));
    expect(replaceSave(storage, text(222))).toBe(false);
    expect(gemsOf(storage.get(saveKey()))).toBe(111);
  });

  it('a halted game writes nothing any more', () => {
    const storage = memoryStorage({ [saveKey()]: text(111) });
    const { api } = LocalGameAPI.open(storage, clock);
    api.halt();
    storage.set(saveKey(), text(222));
    api.commit(api.state);
    expect(gemsOf(storage.get(saveKey()))).toBe(222);
  });
});

describe('SAVE 93: the update message', () => {
  it('speaks of the stair only for a cellar that got one, and counts what is in the bag', () => {
    const r = readSave(text(5));
    if (!r.ok) throw new Error(r.problem);
    const say = (stair: { bagged: number } | null): string => migratedNotice({ ...r, version: 92, stair });
    expect(say(null)).not.toMatch(/stair/);
    expect(say({ bagged: 0 })).toMatch(/big stone stair now\. What stood in its way moved aside\.$/);
    expect(say({ bagged: 2 })).toBe('Your cellar has the big stone stair now. What stood in its way moved aside; 2 things are in your bag.');
  });
});

describe('SAVE 36: kitchen and cellar notices', () => {
  const notice = (version: number, typeId?: string, inBag = false) => {
    const r = readSave(text(5));
    if (!r.ok) throw new Error(r.problem);
    const cellar = r.state.player.cellarRoomId!;
    const items = typeId ? [{ ...r.state.items[0]!, typeId, roomId: inBag ? null : cellar }] : [];
    return migratedNotice({ ...r, version, state: { ...r.state, items } });
  };

  it('describes the open kitchen and mentions only racks placed in the cellar', () => {
    expect(notice(35)).toContain('Your kitchen is part of your tavern now.');
    expect(notice(35)).not.toContain('back wall');
    expect(notice(35)).not.toContain('rack');
    expect(notice(35, 'keg_rack', true)).not.toContain('rack');
    expect(notice(35, 'cellar_cask')).not.toContain('rack');
    expect(notice(35, 'keg_rack')).toContain('keg rack');
    expect(notice(36, 'keg_rack')).not.toMatch(/kitchen|rack/i);
  });
});

describe('SAVE 92: the update message', () => {
  const say = (tavern: boolean, cellar: boolean, given: boolean): string => {
    const r = readSave(text(5));
    if (!r.ok) throw new Error(r.problem);
    return migratedNotice({ ...r, version: 91, grew: { tavern, cellar, given } });
  };
  it('names only the rooms that really grew (an own floor plan stays as it is)', () => {
    expect(say(false, false, false)).not.toMatch(/bigger|free/);
    expect(say(true, false, false)).toMatch(/Your tavern is bigger now/);
    expect(say(false, true, false)).toMatch(/Your cellar is bigger now/);
    expect(say(true, true, false)).toMatch(/Your tavern and cellar are bigger now/);
    expect(say(false, false, true)).toMatch(/You have a cellar now/);
  });
});
