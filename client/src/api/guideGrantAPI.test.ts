// GUIDE GRANT CAP (18 Dec): GameAPI.grantGuide pays real guide rewards whole and clamps anything bigger (shared/src/guideGrantCap.ts).
import { GUIDE_GRANT_MAX_GEMS, START_GEMS, createNewPlayer, saveKey, toSaveText, type GameState } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

const open = () => {
  const state: GameState = { ...createNewPlayer(undefined, 0), playerCreated: true };
  return LocalGameAPI.open(memoryStorage({ [saveKey()]: toSaveText(state, 0) }), () => 1000, () => 0.5).api;
};

describe('grantGuide cap', () => {
  it('a real reward (10 gems, 2 dirt seeds) is paid whole', async () => {
    const api = open();
    const before = (await api.getInventory()).materials.dirt_seed ?? 0;
    expect(await api.grantGuide(10, { dirt_seed: 2 })).not.toBeNull();
    expect((await api.getPlayer()).wallet.gems).toBe(START_GEMS + 10);
    expect((await api.getInventory()).materials.dirt_seed ?? 0).toBe(before + 2);
  });

  it('a huge request pays at most the largest real guide reward', async () => {
    const api = open();
    const before = (await api.getInventory()).materials.dirt_seed ?? 0;
    expect(await api.grantGuide(1_000_000, { dirt_seed: 500 })).not.toBeNull();
    expect((await api.getPlayer()).wallet.gems).toBe(START_GEMS + GUIDE_GRANT_MAX_GEMS);
    expect((await api.getInventory()).materials.dirt_seed ?? 0).toBeLessThanOrEqual(before + 2);
    const s = api.snapshot();
    expect(s.ledger.reduce((a, e) => a + (e.gemsDelta ?? 0), 0)).toBe(s.player.wallet.gems);
  });
});
