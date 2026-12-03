// First-load path (L9 audit): a new save with no maker makes the default player and enters the tavern; a maker that is refused once is asked again.
import { describe, expect, it, vi } from 'vitest';
import type { NewPlayerChoice } from '@pixel-hotel/shared';
import { memoryStorage } from '../../api/saveStorage.ts';
import { DEFAULT_CHOICE_3D, openGame3d } from './boot.ts';

describe('openGame3d first start', () => {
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
  it('a second open of the same save is not fresh', async () => {
    const s = memoryStorage();
    await openGame3d(s, () => 1_000_000, () => 0.5);
    expect((await openGame3d(s, () => 1_000_100, () => 0.5)).fresh).toBeNull();
  });
});
