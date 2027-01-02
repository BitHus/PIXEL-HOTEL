// First-load path (L9 audit): a new save with no maker makes the default player and enters the tavern; a maker that is refused once is asked again.
import { describe, expect, it, vi } from 'vitest';
import { createNewPlayer, SAVE_BACKUP_KEY, SAVE_VERSION, saveKey, toSaveText, type NewPlayerChoice } from '@pixel-hotel/shared';
import { memoryStorage } from '../../api/saveStorage.ts';
import { DEFAULT_CHOICE_3D, NewerSaveError, openGame3d } from './boot.ts';

describe('openGame3d first start', () => {
  it('stops before play if even the original game cannot be saved', async () => {
    const mine = toSaveText({ ...createNewPlayer(undefined, 0), playerCreated: true }, 1000);
    const s = memoryStorage({ [saveKey()]: mine });
    const write = s.set;
    s.set = (key, value) => key !== saveKey() && write(key, value);
    await expect(openGame3d(s)).rejects.toThrow(/Free up space/);
    expect(s.get(saveKey())).toBe(mine);
  });
  it('makes the default player and enters the tavern', async () => {
    const g = await openGame3d(memoryStorage(), () => 1_000_000, () => 0.5);
    expect(g.fresh).toBe('classic');
    expect((await g.api.getPlayer()).name).toBe(DEFAULT_CHOICE_3D.name);
    expect(g.room.room.kind).toBe('shop');
  });
  it('asks the maker again when the choice is refused', async () => {
    const bad = { ...DEFAULT_CHOICE_3D, name: '!!!' } as NewPlayerChoice;
    const maker = vi.fn().mockResolvedValueOnce(bad).mockResolvedValue({ ...DEFAULT_CHOICE_3D, name: 'Ann' });
    const g = await openGame3d(memoryStorage(), () => 1_000_000, () => 0.5, maker);
    expect(maker).toHaveBeenCalledTimes(2);
    expect((await g.api.getPlayer()).name).toBe('Ann');
  });
  it.each([['its own key', saveKey(SAVE_VERSION + 1)], ['the backup', SAVE_BACKUP_KEY]])('an old page never opens an older copy beside a newer save (%s), and writes nothing', async (_n, key) => {
    const mine = toSaveText({ ...createNewPlayer(undefined, 0), playerCreated: true }, 1000);
    const newer = JSON.stringify({ ...(JSON.parse(mine) as object), version: SAVE_VERSION + 1, savedAt: 2000 });
    const s = memoryStorage({ [saveKey()]: mine, [key]: newer });
    const before = [...s.data];
    await expect(openGame3d(s, () => 5000, () => 0.5)).rejects.toBeInstanceOf(NewerSaveError);
    expect([...s.data]).toEqual(before);
  });
  it('a second open of the same save is not fresh', async () => {
    const s = memoryStorage();
    await openGame3d(s, () => 1_000_000, () => 0.5);
    expect((await openGame3d(s, () => 1_000_100, () => 0.5)).fresh).toBeNull();
  });
});
