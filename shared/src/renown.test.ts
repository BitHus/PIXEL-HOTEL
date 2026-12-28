import { describe, expect, it } from 'vitest';
import { GUEST_MAX, RENOWN_BACKFILL_MAX, RENOWN_BASE, RENOWN_PERFECT, SAVE_VERSION, SHOP_TICK_MS } from './config.ts';
import { FURNITURE_TYPES, getFurnitureType } from './furniture.ts';
import type { GameState } from './gameState.ts';
import { deliverOrder, makeOrder, stepTavern } from './guests.ts';

import { createNewPlayer } from './newPlayer.ts';
import { getClothing } from './clothing.ts';
import { clothingCount } from './wardrobe.ts';
import {
  addRenown,
  backfillRenown,
  claimRank,
  grantRankWear,
  orderRenownBonus,
  pendingRanks,
  renownRankOf,
  rankSeats,
  renownFor,
  renownView,
  RENOWN_RANKS,
  seatTierOfGems,
  unlockLines,
  rankGuestAdds,
  guestLimitOf,
} from './renown.ts';
import { seededRng } from './rng.ts';
import { guestMaxOf } from './skillRules.ts';
import { MIGRATIONS, readSave, toSaveText } from './save.ts';
import { openOrders, pickUpOrder, requestServe, type MenuOffer } from './tavern.ts';
import { startNight, endNight, nightCard } from './tavernNight.ts';
import { tavernWorld, withAle } from './tavernTest.ts';

const offer = (id: string, price: number): MenuOffer => ({ id: id as MenuOffer['id'], price, baseValue: price, stock: 5 });
const withRenown = (s: GameState, renown: number): GameState => ({ ...s, tavern: { ...s.tavern, renown } });

function until(s: GameState, ms: number, rng: () => number, done: (s: GameState) => boolean): GameState {
  for (let t = 0; t < ms; ) {
    t += SHOP_TICK_MS;
    s = stepTavern(s, tavernWorld(s), SHOP_TICK_MS, rng, t).state;
    if (done(s)) break;
  }
  return s;
}

describe('renown: the ladder data (K1 slice 4)', () => {
  it('six named ranks at 150 / 600 / 1,500 / 3,500 / 7,000 / 12,000', () => {
    expect(RENOWN_RANKS.map((k) => k.renown)).toEqual([150, 600, 1500, 3500, 7000, 12000]);
    expect(RENOWN_RANKS.map((k) => k.name)).toEqual(['Known door', 'Warm stop', 'Busy house', 'Talked about', 'Famed table', 'Landmark']);
  });

  it('every gift is a real furniture item, not in the catalog, placed in the tavern, with a rank and a value', () => {
    const gifts = RENOWN_RANKS.flatMap((k) => (k.gift ? [k.gift] : []));
    expect(gifts).toHaveLength(4);
    for (const id of gifts) {
      const t = getFurnitureType(id);
      expect(t.inCatalog).toBe(false);
      expect(t.placeIn).toBe('shop');
      expect(t.baseValue).toBeGreaterThan(0);
      expect(FURNITURE_TYPES.filter((f) => f.id === id)).toHaveLength(1);
    }
  });

  it('thresholds: rankOf and the rank seats (9 guests at rank 3, 10 at rank 5)', () => {
    expect(renownRankOf(0)).toBe(0);
    expect(renownRankOf(149)).toBe(0);
    expect(renownRankOf(150)).toBe(1);
    expect(renownRankOf(1499)).toBe(2);
    expect(renownRankOf(1500)).toBe(3);
    expect(renownRankOf(99999)).toBe(6);
    expect(rankSeats(1499)).toBe(0);
    expect(rankSeats(1500)).toBe(1);
    expect(rankSeats(6999)).toBe(1);
    expect(rankSeats(7000)).toBe(2);
    // Guest ramp off: only the `seats` of ranks 3 and 5 count (the rule before 21 Dec).
    expect(unlockLines(3, 8, false)).toEqual(["Guest limit 9", "Gift: Regulars' tally board", 'Big tray: carry 5']); // D22
    expect(unlockLines(5, 8, false)[0]).toBe('Guest limit 10');
    expect(unlockLines(1, 8, false)).toEqual(['Commission board', 'The bell: ring it for a busy night']);
    expect(unlockLines(2, 8, false)).toEqual(['Gift: Keg pack', 'Weekly cravings chalkboard', 'Pitcher rounds: one pour serves a whole table']); // D22
  });

  it('GUEST RAMP: rank cards count the guestStep of ranks 1, 2 and 4 (4 at rank 1, 5 at rank 2)', () => {
    expect(unlockLines(1, 2, true)).toEqual(['Guest limit 4', 'Commission board', 'The bell: ring it for a busy night']);
    expect(unlockLines(2, 3, true)[0]).toBe('Guest limit 5'); // level 4 base 3: rank 1 + rank 2
    expect(unlockLines(3, 4, true)[0]).toBe('Guest limit 7'); // level 7 base 4
    expect(unlockLines(4, 4, true)[0]).toBe('Guest limit 8');
    expect(unlockLines(5, 5, true)[0]).toBe('Guest limit 10'); // level 10 base 5
    expect(unlockLines(6, 5, true)).not.toContain('Guest limit 11');
    // While the first guests come one at a time (base 1) a card still speaks of the limit after them.
    expect(unlockLines(1, 1, true)[0]).toBe('Guest limit 4');
    expect(rankGuestAdds(600, true)).toBe(2);
    expect(rankGuestAdds(600, false)).toBe(0);
    expect(guestLimitOf({ guestBase: 2, renown: 150 }, true)).toBe(3);
  });

  it('guest limit with and without skills', () => {
    expect(guestMaxOf(undefined)).toBe(GUEST_MAX);
    expect(guestMaxOf(undefined, rankSeats(1500))).toBe(GUEST_MAX + 1);
    expect(guestMaxOf(undefined, rankSeats(12000))).toBe(GUEST_MAX + 2);
    expect(guestMaxOf({ seatsPlus: 2 }, rankSeats(12000))).toBe(GUEST_MAX + 4);
  });
});

describe('renown: the formula', () => {
  it('10 + menu bonus (uncapped) + 2 x seat tier + 2 for a perfect pour', () => {
    expect(renownFor(null, false)).toBe(RENOWN_BASE);
    expect(renownFor({}, true)).toBe(RENOWN_BASE + RENOWN_PERFECT);
    expect(seatTierOfGems(0)).toBe(0);
    expect(seatTierOfGems(1)).toBe(1);
    expect(seatTierOfGems(2)).toBe(2);
    const wide = [offer('root_ale', 9), offer('roasted_turnip', 14), offer('carrot_cider', 20), offer('potato_stew', 30)];
    const menu = orderRenownBonus(wide.map((o) => o.id), 'root_ale', 0);
    expect(menu).toBeGreaterThan(0);
    expect(menu).toBeLessThanOrEqual(3);
    expect(orderRenownBonus(wide.map((o) => o.id), 'root_ale', 2)).toBe(menu + 4);
    // The renown bonus is not capped by the price (the house bonus is).
    const ale = makeOrder(wide[0]!, wide, 2);
    expect(ale.renown).toBe(menu + 4);
    expect(renownFor(ale, true)).toBe(RENOWN_BASE + menu + 4 + RENOWN_PERFECT);
    // A plain start order has no bonus field.
    expect(makeOrder(wide[0]!, [wide[0]!], 0).renown).toBeUndefined();
  });

  it('a table hand-over gives renown; it never goes down', () => {
    const rng = seededRng(11);
    let s = until(withAle(), 5 * 60_000, rng, (x) => openOrders(x.tavern).length > 0);
    const guest = openOrders(s.tavern)[0]!;
    s = requestServe(s, guest.id)!;
    const picked = pickUpOrder(s)!;
    const before = picked.state.tavern.renown;
    const served = deliverOrder(picked.state, rng, guest.id)!;
    expect(served.state.tavern.renown - before).toBe(renownFor(guest.order, served.perfect));
    expect(addRenown(served.state.tavern, -50).renown).toBe(served.state.tavern.renown);
  });

  it('a night counts the renown of its guests on the card', () => {
    const r = startNight(withAle(), 0, 5);
    if (!('state' in r)) throw new Error('refused');
    const t = addRenown(addRenown(r.state.tavern, 12), 14);
    expect(t.night!.renown).toBe(26);
    const ended = endNight({ ...r.state, tavern: t }, 'done');
    expect(nightCard(ended.tavern)!.renown).toBe(26);
    expect(addRenown(ended.tavern, 5).night!.renown).toBe(26); // an ended night is not counted on
  });
});

describe('renown: rank-up and the gift', () => {
  it('a new game starts at 0 with nothing pending', () => {
    const s = createNewPlayer(undefined, 0);
    expect(s.tavern.renown).toBe(0);
    expect(s.tavern.renownClaimed).toEqual([]);
    expect(renownView(s.tavern)).toMatchObject({ rank: 0, name: 'New tavern', from: 0, next: 150, progress: 0, pending: [] });
    expect(renownView(s.tavern).upcoming.map((u) => u.rank)).toEqual([1, 2, 3]);
  });

  it('claim once: the gift goes into the bag through the ledger (reason renown), a second claim is refused', () => {
    const s = withRenown(createNewPlayer(undefined, 0), 1600);
    expect(pendingRanks(s.tavern)).toEqual([1, 2, 3]);
    expect(claimRank(s, 4, 5)).toEqual({ refused: 'not_reached' });
    const one = claimRank(s, 1, 5);
    if (!('state' in one)) throw new Error('refused');
    expect(one.gift).toBeNull();
    expect(one.state.ledger.length).toBe(s.ledger.length); // no gift, no ledger line
    const three = claimRank(one.state, 3, 6);
    if (!('state' in three)) throw new Error('refused');
    expect(three.gift).toBe('renown_tally_board');
    expect(three.state.ledger.at(-1)).toMatchObject({ reason: 'renown', goldDelta: 0 });
    expect(three.state.ledger.at(-1)!.gemsDelta ?? 0).toBe(0);
    expect(three.state.items.filter((i) => i.typeId === 'renown_tally_board' && i.roomId === null)).toHaveLength(1);
    expect(claimRank(three.state, 3, 7)).toEqual({ refused: 'claimed' });
    expect(pendingRanks(three.state.tavern)).toEqual([2]);
    expect(three.state.tavern.renownClaimed).toEqual([1, 3]);
  });

  it('EI-A3 piece 19: rank 2 gives the keg pack once per account (wardrobe copy, ledger renown); an old claim gets it once', () => {
    const s = withRenown(createNewPlayer(undefined, 0), 700);
    expect(clothingCount(s.player, 'keg_pack')).toBe(0);
    const two = claimRank(s, 2, 5);
    if (!('state' in two)) throw new Error('refused');
    expect(two.gift).toBeNull();
    expect(two.wear).toBe('keg_pack');
    expect(clothingCount(two.state.player, 'keg_pack')).toBe(1);
    expect(two.state.ledger.at(-1)).toMatchObject({ reason: 'renown', goldDelta: 0 });
    expect(two.state.ledger.at(-1)!.gemsDelta ?? 0).toBe(0);
    expect(grantRankWear(two.state, 6)).toBe(two.state); // nothing twice
    // traded away (no copy, but in the Book): never again
    const gone = { ...two.state, player: { ...two.state.player, wardrobe: { ...two.state.player.wardrobe, keg_pack: 0 } } };
    expect(grantRankWear(gone, 7)).toBe(gone);
    // a save that collected rank 2 before the keg pack existed gets it once on load
    const old = { ...s, tavern: { ...s.tavern, renownClaimed: [1, 2] } };
    const back = grantRankWear(old, 8);
    expect(clothingCount(back.player, 'keg_pack')).toBe(1);
    expect(back.ledger.at(-1)).toMatchObject({ reason: 'renown' });
    expect(grantRankWear(back, 9)).toBe(back);
    // not collected yet: nothing
    expect(grantRankWear(s, 10)).toBe(s);
    // only rank 2 carries a wearable, and it is a real back piece
    expect(RENOWN_RANKS.filter((k) => k.wear).map((k) => [k.rank, k.wear])).toEqual([[2, 'keg_pack']]);
    expect(getClothing('keg_pack')).toMatchObject({ slot: 'back', rank: 'rare', source: 'tavern', pack: false });
  });

  it('the view: rank name, bar progress and the next 3 unlocks', () => {
    const v = renownView({ renown: 1050, renownClaimed: [] });
    expect(v).toMatchObject({ rank: 2, name: 'Warm stop', from: 600, next: 1500 });
    expect(v.progress).toBeCloseTo(0.5, 5);
    expect(v.upcoming.map((u) => u.name)).toEqual(['Busy house', 'Talked about', 'Famed table']);
    const top = renownView({ renown: 20000, renownClaimed: [1, 2, 3, 4, 5, 6] });
    expect(top).toMatchObject({ rank: 6, next: null, progress: 1, upcoming: [], pending: [] });
  });

  it('more guests come in at rank 3 (the cap reads the rank seats)', () => {
    // GUEST_MAX guests already inside: no room at rank 0; at rank 3 one more may come.
    const s = withAle();
    expect(guestMaxOf(undefined, rankSeats(withRenown(s, 1500).tavern.renown))).toBe(GUEST_MAX + 1);
  });
});

describe('SAVE 49 migration (48 -> 49, the renown ladder)', () => {
  it('backfill: 10 x past tavern entries (live + folded), at most 600', () => {
    expect(backfillRenown([{ reason: 'tavern' }, { reason: 'cook' }, { reason: 'tavern' }])).toBe(20);
    expect(backfillRenown([{ reason: 'tavern' }], { tavern: { n: 4 } })).toBe(50);
    expect(backfillRenown([], { tavern: { n: 500 } })).toBe(RENOWN_BACKFILL_MAX);
  });

  it('an old save gets the renown its history earns; reached ranks wait to be collected', () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(50);
    expect(typeof MIGRATIONS[48]).toBe('function');
    const s = createNewPlayer(undefined, 0);
    const { renown: _r, renownClaimed: _c, ...old } = s.tavern;
    const ledger = [...s.ledger, ...Array.from({ length: 12 }, (_, i) => ({ id: 900 + i, at: 1, playerId: s.player.id, reason: 'tavern' as const, goldDelta: 0, gemsDelta: 9 }))];
    const state = { ...s, tavern: old, ledger, quests: { ...s.quests, folded: { tavern: { n: 20, made: 0 } } } };
    const r = readSave(JSON.stringify({ version: 48, savedAt: 1, state }));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.state.tavern.renown).toBe(320);
      expect(r.state.tavern.renownClaimed).toEqual([]);
      expect(pendingRanks(r.state.tavern)).toEqual([1]);
      expect(r.migrated).toBe(true);
    }
  });

  it('a new save round-trips renown', () => {
    const s = withRenown(createNewPlayer(undefined, 0), 777);
    const r = readSave(toSaveText(s, 1));
    expect(r.ok && r.state.tavern.renown).toBe(777);
  });
});
