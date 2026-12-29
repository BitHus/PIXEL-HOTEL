import { describe, expect, it } from 'vitest';
import { HOUSE_BONUS_MIN_CAP, MENU_BREADTH_MAX } from './config.ts';
import { makeOrder } from './guests.ts';
import { houseBonus, houseBonusCap, menuBonus, menuBreadth, menuFamily, menuVarietyLine, orderHouseBonus, varietyLine } from './houseBonus.ts';
import type { MenuOffer } from './tavern.ts';

const offer = (id: string, price: number): MenuOffer => ({ id: id as MenuOffer['id'], price, baseValue: price, stock: 3 });

describe('K1 house bonus: menu variety (slice 1)', () => {
  it('0 / 2 things pay nothing, 3 pays +1, 4 +2, 5 and 6 at most +3', () => {
    expect(menuBonus(0)).toBe(0);
    expect(menuBonus(2)).toBe(0);
    expect(menuBonus(3)).toBe(1);
    expect(menuBonus(4)).toBe(2);
    expect(menuBonus(5)).toBe(MENU_BREADTH_MAX);
    expect(menuBonus(6)).toBe(MENU_BREADTH_MAX);
  });

  it('a ripened drink counts as its plain drink, and free-slot variants of one template count once', () => {
    expect(menuFamily('root_ale_aged')).toBe('root_ale');
    expect(menuBreadth(['root_ale', 'root_ale_aged', 'root_ale_vintage', 'root_ale_reserve'])).toBe(1);
    expect(menuFamily('root_pot_carrot')).toBe('root_pot');
    expect(menuBreadth(['root_pot_turnip', 'root_pot_carrot', 'root_pot_potato'])).toBe(1);
    expect(menuBreadth(['root_ale', 'carrot_cider', 'roasted_turnip', 'root_pot_turnip', 'root_pot_carrot'])).toBe(4);
  });

  it('the fifth cap: at most floor(price / 5), never under 1 gem; a 9-gem ale gets at most +1', () => {
    expect(houseBonusCap(9)).toBe(1);
    expect(houseBonusCap(1)).toBe(HOUSE_BONUS_MIN_CAP);
    expect(houseBonusCap(14)).toBe(2);
    expect(houseBonusCap(40)).toBe(8);
    expect(houseBonus(9, 3, 2)).toEqual({ menu: 1, seat: 0, total: 1 });
    expect(houseBonus(14, 1, 2)).toEqual({ menu: 1, seat: 1, total: 2 });
    expect(houseBonus(40, 3, 2)).toEqual({ menu: 3, seat: 2, total: 5 });
    expect(houseBonus(40, 0, 0)).toEqual({ menu: 0, seat: 0, total: 0 });
  });

  it('an order counts the ordered thing too, then adds its seat gems', () => {
    expect(orderHouseBonus(['carrot_cider', 'roasted_turnip'], 'root_ale', 40, 0).menu).toBe(1);
    expect(orderHouseBonus(['root_ale', 'roasted_turnip'], 'root_ale', 40, 2)).toEqual({ menu: 0, seat: 2, total: 2 });
  });

  it('makeOrder: coins = price + tip + bonus, extra only when there is one (the new-game start stays the same)', () => {
    const ale = offer('root_ale', 9);
    expect(makeOrder(ale, [ale, offer('roasted_turnip', 14)], 0)).toEqual({ item: 'root_ale', price: 9, coins: 9 });
    const wide = [ale, offer('roasted_turnip', 14), offer('carrot_cider', 20), offer('potato_stew', 30)];
    expect(makeOrder(wide[3]!, wide, 1)).toEqual({ item: 'potato_stew', price: 30, coins: 33, extra: { menu: 2, seat: 1 }, renown: 4 });
    expect(makeOrder(ale, wide, 2)).toEqual({ item: 'root_ale', price: 9, coins: 10, extra: { menu: 1, seat: 0 }, renown: 6 });
  });

  it('the Menu panel line', () => {
    expect(varietyLine(2)).toBe('2 types · Add 1 for up to 1 extra gem per sale');
    expect(varietyLine(4)).toBe('4 types · up to 2 extra gems per sale (add 1 for +3)');
    expect(varietyLine(6)).toBe('6 types · up to 3 extra gems per sale (max)');
    // Off or out of stock does not count; an aged tier counts as its drink.
    const rows = [
      { id: 'root_ale', on: true, stock: 3 },
      { id: 'root_ale_aged', on: true, stock: 2 },
      { id: 'roasted_turnip', on: true, stock: 4 },
      { id: 'carrot_cider', on: false, stock: 4 },
      { id: 'potato_stew', on: true, stock: 0 },
      { id: 'carrot_soup', on: true, stock: 1 },
    ];
    expect(menuVarietyLine(rows)).toBe('3 types · up to 1 extra gem per sale (add 1 for +2)');
  });
});
