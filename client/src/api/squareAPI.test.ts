// CS1 THE CASTLE SQUARE through the GameAPI: getSquare is read only; a stall buy is the catalog's own buy (same price, same ledger reason).
import { describe, expect, it } from 'vitest';
import { START_GEMS, applyChange, catalogPrice, createNewPlayer, saveKey, toSaveText, type GameState } from '@pixel-hotel/shared';
import { LocalGameAPI } from './localGameAPI.ts';
import { memoryStorage } from './saveStorage.ts';

const clock = (): number => 1000;

function fresh(gems: number): GameState {
  const base = { ...createNewPlayer(undefined, 0), playerCreated: true };
  return applyChange(base, { reason: 'debug', gems: gems - START_GEMS }, 0)!;
}

function open(state: GameState) {
  const storage = memoryStorage({ [saveKey()]: toSaveText(state, 0) });
  return LocalGameAPI.open(storage, clock, () => 0.5).api;
}

describe('GameAPI getSquare', () => {
  it('lists the stalls; the open ones carry their goods at catalog prices', async () => {
    const api = open(fresh(500));
    const v = await api.getSquare();
    expect(v.gems).toBe(500);
    const seeds = v.stalls.find((s) => s.id === 'seed_barrow')!;
    const peg = v.stalls.find((s) => s.id === 'plank_peg')!;
    expect(seeds.open && peg.open).toBe(true);
    expect(peg.rows.find((r) => r.id === 'chair')!.price).toBe(catalogPrice('chair'));
    expect(v.stalls.filter((s) => !s.open).every((s) => s.rows.length === 0)).toBe(true);
  });

  it('is read only: the save does not change', async () => {
    const api = open(fresh(500));
    const before = JSON.stringify(api.snapshot());
    await api.getSquare();
    expect(JSON.stringify(api.snapshot())).toBe(before);
  });

  it('a seed and a chair bought at the stalls use the catalog buys and ledger reasons', async () => {
    const api = open(fresh(500));
    const seed = (await api.getSquare()).stalls.find((s) => s.id === 'seed_barrow')!.rows.find((r) => r.id === 'turnip_seed')!;
    expect(await api.buySeeds('turnip_seed', 1)).not.toBeNull();
    expect(await api.buyCatalog('chair')).not.toBeNull();
    const after = await api.getSquare();
    expect(after.stalls.find((s) => s.id === 'seed_barrow')!.rows.find((r) => r.id === 'turnip_seed')!.owned).toBe(seed.owned + 1);
    expect(after.stalls.find((s) => s.id === 'plank_peg')!.rows.find((r) => r.id === 'chair')!.owned).toBeGreaterThanOrEqual(1);
    const led = api.snapshot().ledger;
    expect(led.find((e) => e.reason === 'seeds')?.gemsDelta).toBe(-seed.price);
    expect(led.find((e) => e.reason === 'catalog')?.gemsDelta).toBe(-catalogPrice('chair'));
  });
});
