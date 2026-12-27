// CS1 THE CASTLE SQUARE through the GameAPI: getSquare is read only; a stall buy is the catalog's own buy (same price, same ledger reason).
import { describe, expect, it } from 'vitest';
import { START_GEMS, allOpen, applyChange, catalogPrice, createNewPlayer, everythingForSale, stageStep, goodsPrice, oddPool, oddShelf, saveKey, stallOfItem, toSaveText, weekIndexOf, type GameState } from '@pixel-hotel/shared';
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

describe('GameAPI buyAtStall: the tailor stage (EI-R2)', () => {
  it('a new player cannot buy clothes at the tailor until the tailor stage opens; an older save can', async () => {
    const neu = open(fresh(500));
    expect(await neu.buyAtStall('loose_thread', 'clothes', 'spectacles')).toBeNull();
    expect(neu.snapshot().player.wallet.gems).toBe(500);
    const s = fresh(500);
    const old = open(allOpen(s));
    expect(await old.buyAtStall('loose_thread', 'clothes', 'spectacles')).not.toBeNull();
    const ripe = open({ ...s, tavern: { ...s.tavern, renown: stageStep('tailor').renown } });
    expect(await ripe.buyAtStall('loose_thread', 'clothes', 'spectacles')).not.toBeNull();
    expect(ripe.snapshot().player.wardrobe?.spectacles).toBe(1);
  });
});

/** The catalog's own buy reasons (a stall buy writes exactly these). */
const BUY_REASONS: readonly string[] = ['catalog', 'seeds', 'style', 'potion'];

describe('GameAPI buyAtStall (CS4: the stall seam for P5)', () => {
  it('buys a thing at its own stall with the catalog rule, price and ledger reason; refuses it at another stall', async () => {
    const api = open(fresh(500));
    expect(await api.buyAtStall('seed_barrow', 'furniture', 'chair')).toBeNull();
    expect(api.snapshot().player.wallet.gems).toBe(500);
    const r = await api.buyAtStall('plank_peg', 'furniture', 'chair');
    expect(r).not.toBeNull();
    // A first-buy quest may pay right after (an existing faucet, the same at the catalog): look for the buy's own entry.
    const led = api.snapshot().ledger;
    expect(led.filter((e) => e.reason === 'catalog').at(-1)?.gemsDelta).toBe(-catalogPrice('chair'));
    expect(await api.buyAtStall('seed_barrow', 'seeds', 'turnip_seed', 5)).not.toBeNull();
    expect(api.snapshot().ledger.some((e) => e.reason === 'seeds')).toBe(true);
  });

  it('packs never go through it (they open with openPack and their card); an unknown thing is refused', async () => {
    const api = open(fresh(5000));
    expect(await api.buyAtStall('seed_barrow', 'packs', 'basic_seeds')).toBeNull();
    expect(await api.buyAtStall('plank_peg', 'furniture', 'no_such_piece')).toBeNull();
    expect(api.snapshot().player.wallet.gems).toBe(5000);
  });

  it('the Odd Shelf sells this week\'s shelf at the normal price, not other weeks\' goods', async () => {
    const api = open(fresh(1_000_000));
    const week = weekIndexOf(clock());
    const on = oddShelf(week)[0]!;
    const off = oddPool().find((g) => !oddShelf(week).some((x) => x.kind === g.kind && x.id === g.id) && g.kind === 'furniture')!;
    const n = api.snapshot().ledger.length;
    expect(await api.buyAtStall('odd_shelf', on.kind, on.id)).not.toBeNull();
    const buy = api.snapshot().ledger.slice(n).find((e) => BUY_REASONS.includes(e.reason));
    expect(buy?.gemsDelta).toBe(-goodsPrice(on.kind, on.id));
    expect(await api.buyAtStall('odd_shelf', off.kind, off.id)).toBeNull();
  });

  it('SINK GATE: buying every good at the stall that sells it: every buy entry costs, none pays gems or gold', async () => {
    // An older save (everything open): a NEW staged player cannot buy the tailor's clothes yet (the test below).
    const api = open(allOpen(fresh(10_000_000)));
    for (const g of everythingForSale()) {
      if (g.kind === 'packs') continue;
      const n = api.snapshot().ledger.length;
      expect(await api.buyAtStall(stallOfItem(g.kind, g.id)!, g.kind, g.id), `${g.kind}:${g.id}`).not.toBeNull();
      const buys = api.snapshot().ledger.slice(n).filter((e) => BUY_REASONS.includes(e.reason));
      expect(buys.length, `${g.kind}:${g.id}`).toBeGreaterThan(0);
      for (const e of buys) {
        expect(e.gemsDelta ?? 0).toBeLessThanOrEqual(0);
        expect(e.goldDelta ?? 0).toBeLessThanOrEqual(0);
      }
    }
  });
});

it('AUDIT 27 DEC: the first buy stays the first when its ledger entry was folded away', async () => {
  const s = fresh(500);
  expect((await open(s).buyCatalog('chair'))?.first).toBe(true);
  for (const reason of ['catalog', 'style']) {
    const old = open({ ...s, quests: { ...s.quests, folded: { [reason]: { n: 1, made: 0 } } } });
    expect((await old.buyCatalog('chair'))?.first).toBe(false);
  }
});
