import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { MINE_DEATH_ORE_LOSS, ORE_CART_ENABLED, ORE_CART_EVERY } from '../config.ts';
import { seededRng } from '../rng.ts';
import { bagThings, cartBanksHere, cartLabel, isCartDepth, nextCartDepth } from './oreCart.ts';
import { emptyRunBag, newCaveRun, type DungeonRun, type RunBag } from './run.ts';
import { addToBag, bagLoot } from './runBag.ts';
import { step } from './step.ts';

const total = (bag: RunBag, item: string): number => bagLoot(bag).filter((l) => l.item === item).reduce((n, l) => n + l.qty, 0);
const start = (depth: number, seed = 77): DungeonRun => newCaveRun({ seed, xp: 0, gear: [], potions: 0, depth });
const withBag = (r: DungeonRun, loot: { item: string; qty: number }[], gems = 0): DungeonRun => ({
  ...r,
  bag: { ...addToBag(emptyRunBag(), loot).bag, gems },
});

describe('M5 ORE CART: pure rule', () => {
  it('is on, every third depth', () => {
    expect(ORE_CART_ENABLED).toBe(true);
    expect(ORE_CART_EVERY).toBe(3);
  });

  it('cart depths are the multiples of ORE_CART_EVERY above the last depth', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter((d) => isCartDepth(d, 10))).toEqual([3, 6, 9]);
    expect(isCartDepth(9, 9)).toBe(false); // the last depth: leaving banks everything anyway
    expect(isCartDepth(3, 10, false)).toBe(false);
    expect(isCartDepth(0, 10)).toBe(false);
  });

  it('nextCartDepth is the first cart depth at or below (property)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 30 }), fc.integer({ min: 1, max: 30 }), (depth, max) => {
        const n = nextCartDepth(depth, max);
        if (n === null) {
          for (let d = depth; d < max; d++) expect(isCartDepth(d, max)).toBe(false);
        } else {
          expect(n).toBeGreaterThanOrEqual(depth);
          expect(isCartDepth(n, max)).toBe(true);
          for (let d = depth; d < n; d++) expect(isCartDepth(d, max)).toBe(false);
        }
      }),
    );
    expect(nextCartDepth(4, 10, false)).toBeNull();
  });

  it('only a cave floor has a cart, and the label says where it is', () => {
    const r = start(3);
    expect(cartBanksHere(r)).toBe(true);
    expect(cartLabel(r)).toBe('ore cart here');
    expect(cartLabel(start(4))).toBe('cart at depth 6');
    expect(cartLabel(start(10))).toBeNull();
    const old = { ...r, dig: { ...r.dig!, cave: undefined } } as DungeonRun;
    expect(cartBanksHere(old)).toBe(false);
    expect(cartLabel(old)).toBeNull();
  });

  it('bagThings counts every material and one per other slot', () => {
    const bag = addToBag(emptyRunBag(), [{ item: 'copper_ore', qty: 13 }, { item: 'coal', qty: 2 }]).bag;
    expect(bagThings(bag)).toBe(15);
    expect(bagThings(emptyRunBag())).toBe(0);
  });
});

describe('M5 ORE CART: in the run', () => {
  const deeper = (r: DungeonRun): DungeonRun => step({ ...r, status: 'exit_choice' }, [{ t: 'choose_exit', choice: 'deeper' }], 0, seededRng(1));

  it('going deeper from a cart depth sends the whole bag up safe', () => {
    const r = withBag(start(3), [{ item: 'copper_ore', qty: 14 }, { item: 'iron_ore', qty: 3 }], 5);
    const next = deeper(r);
    expect(next.floor).toBe(4);
    expect(next.bag.slots).toEqual([]);
    expect(next.bag.gems).toBe(0);
    expect(total(next.banked, 'copper_ore')).toBe(14);
    expect(total(next.banked, 'iron_ore')).toBe(3);
    expect(next.banked.gems).toBe(5);
    expect(next.events).toContainEqual({ t: 'cart_banked', items: 17, gems: 5 });
  });

  it('a depth without a cart keeps the bag as before', () => {
    const r = withBag(start(2), [{ item: 'copper_ore', qty: 4 }]);
    const next = deeper(r);
    expect(total(next.bag, 'copper_ore')).toBe(4);
    expect(next.banked.slots).toEqual([]);
    expect(next.events.some((e) => e.t === 'cart_banked')).toBe(false);
  });

  it('an empty bag at the cart says nothing', () => {
    const next = deeper(start(3));
    expect(next.events.some((e) => e.t === 'cart_banked')).toBe(false);
  });

  it('banked ore is never halved by a later carry-out; what was carried after the cart is', () => {
    const r = withBag(start(3), [{ item: 'copper_ore', qty: 10 }]);
    let next = deeper(r);
    next = { ...next, bag: addToBag(emptyRunBag(), [{ item: 'copper_ore', qty: 4 }]).bag };
    // 0 hp in the mine (the dig tick reads hp <= 0): carried out
    const dead = step({ ...next, player: { ...next.player, hp: 0 } }, [], 100, seededRng(2));
    expect(dead.status).toBe('dead');
    expect(total(dead.banked, 'copper_ore')).toBe(10 + 4 - Math.floor(4 * MINE_DEATH_ORE_LOSS));
  });

  it('moves, never adds: carried + banked is the same before and after (property)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 40 }), fc.integer({ min: 0, max: 20 }), fc.integer({ min: 0, max: 9 }), (cu, fe, gems) => {
        const r = withBag(start(6, cu + fe), [{ item: 'copper_ore', qty: cu }, { item: 'iron_ore', qty: fe }], gems);
        const next = deeper(r);
        expect(total(next.bag, 'copper_ore') + total(next.banked, 'copper_ore')).toBe(total(r.bag, 'copper_ore'));
        expect(total(next.bag, 'iron_ore') + total(next.banked, 'iron_ore')).toBe(total(r.bag, 'iron_ore'));
        expect(next.bag.gems + next.banked.gems).toBe(gems);
      }),
      { numRuns: 25 },
    );
  });
});
