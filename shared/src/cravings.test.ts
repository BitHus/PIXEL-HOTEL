import { describe, expect, it } from 'vitest';
import { CRAVING_TASTE_EVERY, CRAVING_WANT_CHANCE } from './config.ts';
import { farmBoxOf } from './farmOrders.ts';
import { weighInTarget } from './weighIn.ts';
import { setRecipesOn } from './recipeKnown.ts';
import {
  activeCravings,
  cravingBoard,
  cravingBonus,
  cravingOffers,
  cravings,
  CRAVING_DISHES,
  CRAVING_DRINKS,
  isCraved,
  seasonalAlternative,
  weekIndexOf,
  weekStartMs,
} from './cravings.ts';
import { makeOrder } from './guests.ts';
import { CROP_TYPES, DRINK_TYPES, FIXED_FOOD_TYPES, FOOD_TYPES } from './materials.ts';
import type { MenuOffer } from './tavern.ts';

const offer = (id: string, price: number): MenuOffer => ({ id: id as MenuOffer['id'], price, baseValue: price, stock: 5 });
const at = (iso: string): number => Date.parse(iso);

describe('cravings: the weekly rotation', () => {
  it('accepts one seasonal alternative from the crop box or weekly catch without replacing the seeded pair', () => {
    for (let i = 900; i < 924; i++) {
      const week = i * CRAVING_TASTE_EVERY;
      const c = cravings(week);
      const alternative = seasonalAlternative(c);
      const dish = FOOD_TYPES.find(f => f.id === alternative)!;
      const targets = i % 2 === 0 ? Object.keys(farmBoxOf(week).ask) : [weighInTarget(week).id];
      expect(targets.some(id => Object.hasOwn(dish.inputs, id))).toBe(true);
      expect(alternative).not.toBe(c.dish);
      const active = activeCravings(600, c.startMs);
      expect(active).toEqual([c.drink, c.dish, alternative]);
      expect(isCraved(dish.id, active)).toBe(true);
      expect(activeCravings(599, c.startMs)).toEqual([]);
      expect(seasonalAlternative(cravings(week + 1))).toBeUndefined();
    }
  });

  it('a sweet week rewards a carrot pot without also counting a leek pot as sweet', () => {
    setRecipesOn(true);
    try {
      const week = 903 * CRAVING_TASTE_EVERY;
      const c = cravings(week);
      expect(c.taste).toBe('sweet');
      const active = activeCravings(600, c.startMs);
      expect(isCraved('root_pot_carrot', active)).toBe(true);
      expect(isCraved('root_pot_leek', active)).toBe(false);
      expect(seasonalAlternative(c)).toBeUndefined();
      expect(seasonalAlternative(cravings(week, { recipes: [] }), { recipes: [] })).toBeUndefined();
    } finally {
      setRecipesOn();
    }
  });
  it('weeks start on Monday 00:00 UTC', () => {
    const mon = at('2026-11-30T00:00:00Z'); // a Monday
    expect(weekIndexOf(mon)).toBe(weekIndexOf(at('2026-12-06T23:59:59Z')));
    expect(weekIndexOf(mon - 1)).toBe(weekIndexOf(mon) - 1);
    expect(weekStartMs(weekIndexOf(at('2026-12-03T12:00:00Z')))).toBe(mon);
  });

  it('same week, same result; the board shows this week and the next two', () => {
    const t = at('2026-12-02T10:00:00Z');
    expect(cravings(weekIndexOf(t))).toEqual(cravings(weekIndexOf(t)));
    const b = cravingBoard(t);
    expect(b.map((w) => w.week)).toEqual([0, 1, 2].map((i) => weekIndexOf(t) + i));
    expect(cravingBoard(t + 3 * 86_400_000)[0]).toEqual(b[0]); // later in the same week
  });

  it('every full cycle uses every item of the pool once, and no item runs two weeks in a row', () => {
    for (const [pool, key] of [[CRAVING_DRINKS, 'drink'], [CRAVING_DISHES, 'dish']] as const) {
      const n = pool.length;
      for (let cycle = 2900; cycle < 2910; cycle++) {
        const seen = Array.from({ length: n }, (_, i) => cravings(cycle * n + i)[key]);
        expect(new Set(seen).size).toBe(n);
      }
      for (let w = 2900 * n; w < 2930 * n; w++) expect(cravings(w + 1)[key]).not.toBe(cravings(w)[key]);
    }
  });

  it('New Year: the weeks run on without a gap', () => {
    const a = weekIndexOf(at('2026-12-31T12:00:00Z'));
    const b = weekIndexOf(at('2027-01-07T12:00:00Z'));
    expect(b - a).toBe(1);
    expect(cravings(b).week).toBe(b);
  });

  it('only plain items: base drinks (no aged tier) and fixed dishes made only from non-splice crops', () => {
    const plain = new Set(CROP_TYPES.filter((c) => !c.spliceOnly).map((c) => c.id as string));
    for (const id of CRAVING_DRINKS) {
      const d = DRINK_TYPES.find((x) => x.id === id)!;
      expect(d.tier).toBeUndefined();
      for (const k of Object.keys(d.inputs)) expect(plain.has(k)).toBe(true);
    }
    for (const id of CRAVING_DISHES) for (const k of Object.keys(FIXED_FOOD_TYPES.find((x) => x.id === id)!.inputs)) expect(plain.has(k)).toBe(true);
    expect(CRAVING_DRINKS).toContain('root_ale');
    expect(CRAVING_DISHES).toContain('roasted_turnip');
  });
});

describe('cravings: the pay and the wish', () => {
  it('only from renown rank 2', () => {
    const t = at('2026-12-02T10:00:00Z');
    expect(activeCravings(0, t)).toEqual([]);
    expect(activeCravings(599, t)).toEqual([]);
    const c = cravings(weekIndexOf(t));
    expect(activeCravings(600, t)).toEqual([c.drink, c.dish]);
  });

  it('bonus rounding: 15% of the price, rounded, at least 1; aged forms count for their base drink', () => {
    expect(cravingBonus(9, true)).toBe(1);
    expect(cravingBonus(14, true)).toBe(2);
    expect(cravingBonus(30, true)).toBe(5);
    expect(cravingBonus(30, false)).toBe(0);
    expect(isCraved('root_ale_aged', ['root_ale'])).toBe(true);
    expect(isCraved('carrot_cider', ['root_ale'])).toBe(false);
  });

  it('makeOrder: the craving pay sits on top of the house bonus (outside its cap), marked on the order', () => {
    const ale = offer('root_ale', 9);
    expect(makeOrder(ale, [ale], 0, ['root_ale'])).toEqual({ item: 'root_ale', price: 9, coins: 10, craved: 1 });
    const wide = [offer('root_ale', 9), offer('roasted_turnip', 14), offer('carrot_cider', 20), offer('potato_stew', 30)];
    expect(makeOrder(ale, wide, 2, ['root_ale'])).toMatchObject({ coins: 11, extra: { menu: 1, seat: 0 }, craved: 1 });
    expect(makeOrder(ale, [ale], 0, [])).toEqual({ item: 'root_ale', price: 9, coins: 9 });
  });

  it('the rng is untouched when nothing craved is offered; a third of guests want the craved thing first', () => {
    const menu = [offer('root_ale', 9), offer('roasted_turnip', 14)];
    let calls = 0;
    const counting = (): number => {
      calls++;
      return 0;
    };
    expect(cravingOffers(menu, [], counting)).toBe(menu);
    expect(cravingOffers(menu, ['carrot_cider', 'potato_stew'], counting)).toBe(menu);
    expect(calls).toBe(0);
    expect(cravingOffers(menu, ['root_ale'], () => CRAVING_WANT_CHANCE - 0.01).map((o) => o.id)).toEqual(['root_ale']);
    expect(cravingOffers(menu, ['root_ale'], () => CRAVING_WANT_CHANCE + 0.01)).toBe(menu);
  });
});

describe('cravings: in the live tavern', () => {
  it('a rank-2 tavern in a root-ale week: the order carries the craving pay; a rank-0 tavern does not', async () => {
    const { stepTavern } = await import('./guests.ts');
    const { openOrders } = await import('./tavern.ts');
    const { tavernWorld, withAle } = await import('./tavernTest.ts');
    const { seededRng } = await import('./rng.ts');
    let w = 2900;
    while (cravings(w).drink !== 'root_ale') w++;
    const base = weekStartMs(w) + 3_600_000;
    for (const renown of [0, 600]) {
      const rng = seededRng(11);
      let s = withAle();
      s = { ...s, tavern: { ...s.tavern, renown, updatedAt: base } };
      for (let t = 0; t < 5 * 60_000 && openOrders(s.tavern).length === 0; t += 100) s = stepTavern(s, tavernWorld(s), 100, rng, base + t).state;
      const o = openOrders(s.tavern)[0]!.order!;
      expect(o.item).toBe('root_ale');
      if (renown === 0) expect(o.craved).toBeUndefined();
      else expect(o).toMatchObject({ craved: 1, coins: o.price + 1 + (o.extra ? o.extra.menu + o.extra.seat : 0) });
    }
  });
});
