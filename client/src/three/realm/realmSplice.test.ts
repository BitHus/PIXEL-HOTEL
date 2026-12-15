import { describe, expect, it, vi } from 'vitest';
import { createNewPlayer, pairKey, type Plant } from '@pixel-hotel/shared';
import { approveRealmSplice } from './realmSplice.ts';

const young: Plant = { seed: 'dirt_seed', plantedAt: 0, readyAt: 2000 };
const api = (...splicesFound: string[]) => ({
  getPlayer: async () => ({ ...createNewPlayer().player, splicesFound }),
});
const now = () => 100;
const current = () => true;

describe('land splice preview', () => {
  it('asks once before an undiscovered mix, hides the result and respects cancel', async () => {
    const ask = vi.fn(async () => false);
    expect(await approveRealmSplice(young, 'turnip_seed', api(), now, current, ask)).toBe(false);
    expect(ask).toHaveBeenCalledTimes(1);
    expect(ask).toHaveBeenCalledWith(expect.objectContaining({ status: 'new', uses: ['dirt_seed', 'turnip_seed'] }));
  });

  it('keeps known common mixes one tap and asks about a known rare result', async () => {
    const known = api(pairKey('dirt_seed', 'turnip_seed'), pairKey('dirt_seed', 'stone_seed'));
    const ask = vi.fn(async () => true);
    expect(await approveRealmSplice(young, 'turnip_seed', known, now, current, ask)).toBe(true);
    expect(ask).not.toHaveBeenCalled();
    expect(await approveRealmSplice(young, 'stone_seed', known, now, current, ask)).toBe(true);
    expect(ask).toHaveBeenCalledWith(expect.objectContaining({ status: 'known', rank: 'rare' }));
  });

  it('does not open a stale question or apply a stale answer', async () => {
    const ask = vi.fn(async () => true);
    expect(await approveRealmSplice(young, 'turnip_seed', api(), now, () => false, ask)).toBe(false);
    expect(ask).not.toHaveBeenCalled();
    let active = true;
    expect(await approveRealmSplice(young, 'turnip_seed', api(), now, () => active, async () => {
      active = false;
      return true;
    })).toBe(false);
    let at = 100;
    expect(await approveRealmSplice(young, 'turnip_seed', api(), () => at, current, async () => {
      at = young.readyAt;
      return true;
    })).toBe(false);
  });

  it('leaves normal refusal messages to the game API', async () => {
    const ask = vi.fn(async () => false);
    expect(await approveRealmSplice(young, 'dirt_seed', api(), now, current, ask)).toBe(true);
    expect(await approveRealmSplice(young, 'turnip_seed', api(), () => young.readyAt, current, ask)).toBe(true);
    expect(ask).not.toHaveBeenCalled();
  });
});
