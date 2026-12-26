import { describe, expect, it } from 'vitest';
import { createNewPlayer, giveBasicTools, saveKey, seededRng, toSaveText, type GameState } from '@pixel-hotel/shared';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

const open = (s: GameState) => {
  const storage = memoryStorage({ [saveKey()]: toSaveText(giveBasicTools({ ...s, playerCreated: true }), 0) });
  const make = () => LocalGameAPI.open(storage, () => 1000, seededRng(1)).api;
  return { api: make(), make };
};

describe('what you hold and wear, through the GameAPI', () => {
  it('holds a tool, puts one on the hotbar, takes armor off, and all of it is there after a reload', async () => {
    const s = createNewPlayer(undefined, 0);
    const { api, make } = open({ ...s, player: { ...s.player, gear: ['leather_armor'] } });
    api.confirmStarted();
    expect(await api.holdTool('hoe')).toBeNull();
    expect((await api.holdTool('rod'))?.hand).toBe('rod');
    expect(await api.toolToHotbar('hoe')).toBeNull();
    expect((await api.toolToHotbar('rod', 2))?.hotbar[2]).toBe('tool:rod');
    expect((await api.setArmor({ on: false }))?.armor).toBe(false);
    api.save();
    const again = make();
    expect((await again.getPlayer()).equipped).toMatchObject({ hand: 'rod', armor: false });
    expect((await again.getInventory()).hotbar[2]).toBe('tool:rod');
    expect((await again.holdTool(null))?.hand).toBeNull();
    expect((await again.hotbarToBag(2))?.hotbar[2]).toBeNull();
  });
  it('the crypt opens only with the sword in the hand', async () => {
    const storage = memoryStorage({ [saveKey()]: toSaveText({ ...createNewPlayer(undefined, 0), playerCreated: true }, 0) });
    const api = LocalGameAPI.open(storage, () => 1000, seededRng(1)).api;
    expect(await api.dungeonStart()).toBeNull();
    await api.forge('basic_sword');
    expect(await api.dungeonStart()).toBeNull(); // in the bag is not enough
    await api.holdTool('weapon');
    expect(await api.dungeonStart()).not.toBeNull();
  });
});
