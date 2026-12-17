import { describe, expect, it, vi } from 'vitest';
import { createNewPlayer, pairKey, type Plant } from '@pixel-hotel/shared';
import { approveRealmSplice } from './realmSplice.ts';

const young: Plant = { seed: 'dirt_seed', plantedAt: 0, readyAt: 2000 };
const api = (...splicesFound: string[]) => ({
  getPlayer: async () => ({ ...createNewPlayer().player, splicesFound }),
});
const now = () => 100;
const current = () => true;
/** An ultra rare seed: the one case that still asks. */
const PRECIOUS = 'cinder_block_seed';

describe('land splice preview', () => {
  it('splices an undiscovered or known mix at once (owner 17 Dec: no question)', async () => {
    const known = api(pairKey('dirt_seed', 'turnip_seed'), pairKey('dirt_seed', 'stone_seed'));
    const ask = vi.fn(async () => false);
    expect(await approveRealmSplice(young, 'turnip_seed', api(), now, current, ask)).toBe(true);
    expect(await approveRealmSplice(young, 'turnip_seed', known, now, current, ask)).toBe(true);
    expect(await approveRealmSplice(young, 'stone_seed', known, now, current, ask)).toBe(true);
    expect(ask).not.toHaveBeenCalled();
  });

  it('asks only before using up a precious (ultra rare) seed and respects cancel', async () => {
    const ask = vi.fn(async () => false);
    expect(await approveRealmSplice(young, PRECIOUS, api(), now, current, ask)).toBe(false);
    expect(ask).toHaveBeenCalledTimes(1);
    expect(ask).toHaveBeenCalledWith(expect.objectContaining({ status: 'new', uses: ['dirt_seed', PRECIOUS] }));
  });

  it('does not open a stale question or apply a stale answer', async () => {
    const ask = vi.fn(async () => true);
    expect(await approveRealmSplice(young, PRECIOUS, api(), now, () => false, ask)).toBe(false);
    expect(ask).not.toHaveBeenCalled();
    let active = true;
    expect(await approveRealmSplice(young, PRECIOUS, api(), now, () => active, async () => {
      active = false;
      return true;
    })).toBe(false);
    let at = 100;
    expect(await approveRealmSplice(young, PRECIOUS, api(), () => at, current, async () => {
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
