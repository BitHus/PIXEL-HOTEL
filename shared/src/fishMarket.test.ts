import { describe, expect, it } from 'vitest';
import { applyChange, bankCatch, baitOffers, baitOk, buyBait, createNewPlayer, FISH_TYPES, fishPrice, fishPriceRange, fishRows, fishSaleGems, fishSizeOf, fishStock, getCatchType, keepHearted, newFishSession, sellAllLines, sellFish, SHOP_BAITS, whereToFind, type FishLine, type FishSession, type GameState } from './index.ts';
import { rollCm } from './fishing.ts';
import { FOOD_TYPES } from './materials.ts';
import { seededRng } from './rng.ts';
import { readSave } from './save.ts';
import { bulkFishRows } from './fishMarket.ts';

const T = 5_000;
const fresh = (materials: Record<string, number> = {}, gems = 0): GameState => applyChange(createNewPlayer(undefined, 1_000), { reason: 'debug', gems, materials }, 1_100)!;
const land = (s: GameState, id: string, cm: number): GameState => {
  const line: FishSession = { ...newFishSession(seededRng(1)), phase: 'done', outcome: 'caught', catchId: id, rank: getCatchType(id).rank, cm };
  return bankCatch(s, line, T, () => 0.999)!;
};
const confirmed = (state: GameState, checked: FishLine[]) => ({ stock: fishRows(state.player), checked });
const gemsOf = (s: GameState): number => s.player.wallet.gems ?? 0;

describe('the fishmonger', () => {
  it('only adds the checked species and size to a bulk sale, never hearts or other goods', () => {
    const s = fresh({ mudfin: 6, pond_loach: 2, lantern_carp: 2, old_king_barbel: 1, pearl: 3, bait_grub: 1 });
    s.player.biggest = { mudfin: 13 };
    s.player.fishSizes = { mudfin: { small: 0, large: 1, huge: 2 } };
    const stock = keepHearted(fishRows(s.player), id => id === 'pond_loach');
    const rows = bulkFishRows(stock);
    const normal = { id: 'mudfin', size: 'medium', qty: 2 };
    expect(sellAllLines(rows)).toEqual([normal]);
    const lines = sellAllLines(rows, r => r.id === 'pond_loach' || r.id === 'lantern_carp' || r.size === 'huge');
    expect(lines).toHaveLength(3);
    expect(lines).toEqual(expect.arrayContaining([normal, { id: 'mudfin', size: 'huge', qty: 2 }, { id: 'lantern_carp', size: 'medium', qty: 2 }]));
    const offer = { stock, checked: lines.filter(l => l.id === 'lantern_carp' || l.size === 'huge'), bulk: true };
    const sold = sellFish(s, lines, T, offer)!;
    expect(sold.state.ledger.at(-1)).toMatchObject({ reason: 'fish_sale', gemsDelta: fishSaleGems(lines), materials: { mudfin: -4, lantern_carp: -2 } });
    expect(sold.state.player.materials).toMatchObject({ pond_loach: 2, old_king_barbel: 1, pearl: 3, bait_grub: 1 });
    expect(fishStock(sold.state.player, 'mudfin')).toMatchObject({ medium: 1, large: 1, huge: 0 });
    expect(sellFish(sold.state, lines, T, offer)).toBeNull();
    expect(sellAllLines(rows, () => true).some(l => l.id === 'pond_loach')).toBe(false);
  });
  it('rejects a stale sale even if the remaining fish cover the order and another pile was checked', () => {
    const s = fresh({ mudfin: 3, lantern_carp: 1 });
    s.player.biggest = { mudfin: 13 };
    const stock = fishRows(s.player);
    const checked = stock.filter(r => r.id === 'lantern_carp');
    const offer = { stock, checked, bulk: true };
    const lines = sellAllLines(bulkFishRows(stock), r => checked.includes(r));
    expect(lines).toContainEqual({ id: 'mudfin', size: 'medium', qty: 2 });
    const changed = applyChange(s, { reason: 'debug', materials: { mudfin: -1 } }, T)!;
    expect(sellFish(changed, lines, T, offer)).toBeNull();
    expect(sellFish(changed, lines, T, { ...offer, stock: fishRows(changed.player) })).toBeNull();
    const more = applyChange(s, { reason: 'debug', materials: { pond_loach: 1 } }, T)!;
    expect(sellFish(more, lines, T, offer)).toBeNull();
    expect(sellFish(s, lines, T, offer)!.state.player.materials.mudfin).toBe(1);
  });

  it('pays more for a bigger and for a rarer fish, and nothing for anything that is not a fish', () => {
    for (const f of FISH_TYPES) {
      const p = (['small', 'medium', 'large', 'huge'] as const).map((s) => fishPrice(f.id, s));
      expect([...p].sort((a, b) => a - b), f.id).toEqual(p);
      expect(p[3], f.id).toBeGreaterThan(p[0]!);
    }
    expect(fishPrice('lantern_carp', 'medium')).toBeGreaterThan(fishPrice('pond_loach', 'medium'));
    expect(fishPrice('old_king_barbel', 'medium')).toBeGreaterThan(fishPrice('glass_sturgeon', 'medium'));
    for (const id of ['pearl', 'sunken_crown', 'old_boot', 'iron_ore', 'nope']) expect(fishPrice(id, 'huge')).toBe(0);
    expect(sellFish(fresh({ pearl: 1, iron_ore: 5 }), [{ id: 'pearl', size: 'medium', qty: 1 }], T)).toBeNull();
  });

  it('a raw fish never pays more than the dish made of it (a legendary one is a trophy, no cooking fish)', () => {
    for (const d of FOOD_TYPES) for (const f of FISH_TYPES) if (f.rank !== 'legendary' && (d.inputs as Record<string, number>)[f.id] === 1) expect(fishPrice(f.id, 'medium'), d.id).toBeLessThan(d.baseValue);
  });

  it('remembers the size of what you catch; fish that go another way take the smallest first', () => {
    let s = fresh({ mudfin: 1 }); // 8 to 18 cm; the one from before is medium
    for (const cm of [8, 16, 18]) s = land(s, 'mudfin', cm);
    expect(fishStock(s.player, 'mudfin')).toEqual({ small: 1, medium: 1, large: 1, huge: 1 });
    s = applyChange(s, { reason: 'cook', materials: { mudfin: -2 } }, T)!;
    expect(fishStock(s.player, 'mudfin')).toEqual({ small: 0, medium: 0, large: 1, huge: 1 });
    s = applyChange(s, { reason: 'cook', materials: { mudfin: -2 } }, T)!;
    expect(s.player.fishSizes?.mudfin).toBeUndefined();
    s = land(s, 'mudfin', 8);
    expect(fishStock(s.player, 'mudfin')).toEqual({ small: 1, medium: 0, large: 0, huge: 0 });
  });

  it('sells one, several or all of a kind through the ledger, exactly for the price shown; the record in the Book stays', () => {
    let s = fresh({ pond_loach: 3 }, 10);
    s = land(s, 'pond_loach', 14);
    const lines = [{ id: 'pond_loach', size: 'medium' as const, qty: 2 }, { id: 'pond_loach', size: 'small' as const, qty: 1 }];
    const before = gemsOf(s);
    const r = sellFish(s, lines, T, confirmed(s, lines))!; // the small one is the record: sold by name, not with 'Sell all'
    expect(r.gems).toBe(fishSaleGems(lines));
    expect(gemsOf(r.state)).toBe(before + r.gems);
    expect(fishStock(r.state.player, 'pond_loach')).toEqual({ small: 0, medium: 1, large: 0, huge: 0 });
    expect(r.state.ledger.at(-1)).toMatchObject({ reason: 'fish_sale', gemsDelta: r.gems, materials: { pond_loach: -3 } });
    expect([r.state.player.fishRecords, r.state.player.biggest, r.state.player.seen]).toEqual([s.player.fishRecords, s.player.biggest, s.player.seen]);
    expect(s.player.materials.pond_loach).toBe(4); // pure
  });

  it('never sells what is not there', () => {
    const s = fresh({ mudfin: 2 });
    const one = { id: 'mudfin', size: 'medium' as const };
    for (const bad of [[], [{ ...one, qty: 3 }], [{ ...one, qty: 0 }], [{ ...one, qty: -1 }], [{ ...one, qty: 1.5 }], [{ ...one, qty: 1 }, { ...one, qty: 2 }], [{ id: 'mudfin', size: 'huge' as const, qty: 1 }]]) expect(sellFish(s, bad, T)).toBeNull();
  });

  it('keeps one unmeasured fish for an old record even after smaller catches', () => {
    const state = fresh({ mudfin: 3 });
    state.player.biggest = { mudfin: 18 };
    const read = readSave(JSON.stringify({ version: 86, savedAt: T, state }));
    if (!read.ok) throw new Error(read.problem);
    expect(read.dropped).toBe(0);
    const old = read.state;
    for (const s of [old, land(old, 'mudfin', 8)]) {
      const lines = sellAllLines(fishRows(s.player));
      expect(lines).toContainEqual({ id: 'mudfin', size: 'medium', qty: 2 });
      const left = sellFish(s, lines, T)!.state;
      expect(left.player.materials.mudfin).toBe(1);
      expect(left.player.biggest.mudfin).toBe(18);
      const last = [{ id: 'mudfin', size: 'medium' as const, qty: 1 }];
      expect(sellFish(left, last, T)).toBeNull();
      expect(sellFish(left, last, T, confirmed(left, last))).not.toBeNull();
    }
  });

  it('keeps the old 17 cm Mudfin after catching a 15 cm Mudfin in the same size class', () => {
    const state = fresh({ mudfin: 1 });
    state.player.biggest = { mudfin: 17 };
    const read = readSave(JSON.stringify({ version: 86, savedAt: T, state }));
    if (!read.ok) throw new Error(read.problem);
    const s = land(read.state, 'mudfin', 15);
    expect(s.player.biggest.mudfin).toBe(17);
    expect(fishStock(s.player, 'mudfin')).toEqual({ small: 0, medium: 1, large: 1, huge: 0 });
    expect(sellAllLines(fishRows(s.player))).toEqual([]);
    expect(sellFish(s, [{ id: 'mudfin', size: 'medium', qty: 1 }], T)).toBeNull();
  });

  it('keeps back rare catches and one of your record size, unless you say so', () => {
    let s = fresh({ mudfin: 2, moonscale_eel: 1, old_king_barbel: 1 });
    s = land(land(s, 'mudfin', 18), 'mudfin', 18); // two huge ones: one is the record
    const rows = fishRows(s.player);
    expect(rows.filter((r) => r.kept).map((r) => [r.id, r.size, r.kept, r.why])).toEqual(expect.arrayContaining([['moonscale_eel', 'medium', 1, 'rare'], ['old_king_barbel', 'medium', 1, 'rare'], ['mudfin', 'huge', 1, 'record']]));
    const all = sellAllLines(rows);
    const r = sellFish(s, all, T)!;
    expect(r.state.player.materials).toMatchObject({ mudfin: 2, moonscale_eel: 1, old_king_barbel: 1 });
    expect(fishStock(r.state.player, 'mudfin')).toMatchObject({ medium: 1, huge: 1 });
    expect(sellAllLines(fishRows(r.state.player))).toEqual([]);
    const last = [{ id: 'mudfin', size: 'huge' as const, qty: 1 }];
    expect(sellFish(r.state, last, T)).toBeNull();
    expect(sellFish(r.state, last, T, confirmed(r.state, last))!.gems).toBe(fishPrice('mudfin', 'huge'));
  });

  it('sells bait for gems, never on credit', () => {
    const s = fresh({}, 20);
    const g = gemsOf(s);
    const next = buyBait(s, 'bait_grub', 3, T)!;
    const price = SHOP_BAITS.find((b) => b.id === 'bait_grub')!.price;
    expect([gemsOf(next), next.player.materials.bait_grub, next.ledger.at(-1)!.reason]).toEqual([g - 3 * price, 3, 'bait']);
    expect(buyBait(s, 'bait_grub', 1000, T)).toBeNull();
    expect(buyBait(s, 'pearl', 1, T)).toBeNull();
    expect(buyBait(applyChange(fresh(), { reason: 'debug', gems: -99, materials: {} }, 1_200)!, 'bait_shrimp', 1, T)).toBeNull();
    expect(baitOffers(next.player.materials).map((o) => [o.dish, o.family])).toEqual([['bait_grub', 'any']]);
    expect([baitOk('bait_grub', 'any'), baitOk('bait_grub', 'pond'), baitOk('roasted_turnip', 'any')]).toEqual([true, false, false]);
  });

  it('a leaning bait brings longer fish, inside the range of the kind', () => {
    const f = getCatchType('mudfin');
    const mean = (lean: number): number => {
      const rng = seededRng(4);
      const xs = Array.from({ length: 2000 }, () => rollCm(f, rng, lean)!);
      expect([Math.min(...xs), Math.max(...xs)]).toEqual([f.minCm, f.maxCm]);
      return xs.reduce((a, b) => a + b, 0) / xs.length;
    };
    expect(mean(1)).toBeGreaterThan(mean(0) + 1);
    expect(fishSizeOf(f, f.minCm!)).toBe('small');
    expect(fishSizeOf(f, f.maxCm!)).toBe('huge');
  });
});

describe('hearts', () => {
  it("'Sell all' leaves every fish with a heart, common ones too", () => {
    let s = applyChange(createNewPlayer(undefined, 1_000), { reason: 'debug', materials: { mudfin: 5, old_king_barbel: 1 } }, 1_100)!;
    s = { ...s, player: { ...s.player, fishSizes: { mudfin: { small: 2, large: 0, huge: 0 } } } };
    const rows = keepHearted(fishRows(s.player), (id) => id === 'mudfin');
    expect(rows.filter((r) => r.id === 'mudfin').map((r) => [r.kept, r.why])).toEqual([[3, 'heart'], [2, 'heart']]);
    expect(sellAllLines(rows).some((l) => l.id === 'mudfin')).toBe(false);
    expect(sellAllLines(keepHearted(fishRows(s.player), () => false))).toEqual(sellAllLines(fishRows(s.player)));
  });
});

describe('the promise of Sell all (review 863)', () => {
  it('no rare fish goes, of any rank above common, and one of your record size stays whatever that size is', () => {
    for (const f of FISH_TYPES.filter((x) => x.rank !== 'common')) {
      const s = fresh({ [f.id]: 3 });
      expect(sellAllLines(fishRows(s.player)), f.id).toEqual([]);
      expect(sellFish(s, [{ id: f.id, size: 'medium', qty: 1 }], T), f.id).toBeNull();
      expect(sellFish(s, [{ id: f.id, size: 'medium', qty: 1 }], T, confirmed(s, [{ id: f.id, size: 'medium', qty: 1 }])), f.id).not.toBeNull();
    }
    for (const [cm, size] of [[8, 'small'], [13, 'medium'], [18, 'huge']] as const) {
      const s = land(land(fresh(), 'mudfin', cm), 'mudfin', cm);
      expect(sellAllLines(fishRows(s.player)), size).toEqual([{ id: 'mudfin', size, qty: 1 }]);
    }
  });
  it('the price of a fish is what the counter pays: your sizes, else all it can be', () => {
    expect(fishPriceRange('mudfin', fresh({ mudfin: 2 }).player)).toEqual([2, 2]);
    expect(fishPriceRange('mudfin', { materials: { mudfin: 3 }, fishSizes: { mudfin: { small: 1, large: 0, huge: 1 } } })).toEqual([1, 5]);
    expect(fishPriceRange('mudfin')).toEqual([1, 5]);
    expect(fishPriceRange('turnip')).toBeNull();
  });
  it('the Book tells the odds as they are: the scale likes a rare fish, the star does not care', () => {
    expect(whereToFind('merrow_scale', {} as never)).toMatch(/rarer the fish/);
    expect(whereToFind('drowned_star', {} as never)).toMatch(/thousand/);
    expect(whereToFind('drowned_star', {} as never)).not.toMatch(/rarer/);
  });
});
