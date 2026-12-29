import { expect, it } from 'vitest';
import { recordPairing } from '@pixel-hotel/shared';
import { pairingBoard } from './pairingBoard.ts';

const stew = { drink: 'root_ale', dish: 'potato_stew' };
const seen = recordPairing(recordPairing({}, stew, 1), stew, 2);

it('only lists discovered pairings and distinguishes taps from the stash', () => {
  expect(pairingBoard({}, [])).toEqual([]);
  expect(pairingBoard(seen, [])).toEqual([{ ...stew, count: 2, hints: ['Put Root ale on tap.', 'Put Potato stew on the food counter.'] }]);
});

it('lists stocked pairs first and respects switches and empty stock', () => {
  const second = recordPairing(seen, { drink: 'root_ale', dish: 'roasted_turnip' }, 3);
  const rows = pairingBoard(second, [
    { id: 'root_ale', stock: 1, on: true }, { id: 'roasted_turnip', stock: 2, on: false },
    { id: 'potato_stew', stock: 1, on: true },
  ]);
  expect(rows.map(r => r.hints)).toEqual([[], ['Switch on Roasted turnip.']]);
  expect(pairingBoard(seen, [{ id: 'root_ale', stock: 0, on: true }])[0]!.hints).toHaveLength(2);
});

it('accepts a ripened tap for a known pair and identifies a switched-off tier', () => {
  const mug = { id: 'root_ale_aged' as const, stock: 1, on: false };
  const dish = { id: 'potato_stew' as const, stock: 1, on: true };
  expect(pairingBoard(seen, [dish, mug])[0]!.hints).toEqual(['Switch on Aged root ale.']);
  expect(pairingBoard(seen, [dish, { ...mug, on: true }, { ...mug, id: 'root_ale' }])[0]!.hints).toEqual([]);
});

const roast = recordPairing({}, { drink: 'root_ale', dish: 'roasted_turnip' }, 1);
const kitchen = { materials: { turnip: 2, potato: 1 }, at: 100, brews: [], cooks: [], tray: [] };

it('checks the combined minimum batches only for discovered pairs', () => {
  expect(pairingBoard({}, [], kitchen)).toEqual([]);
  expect(pairingBoard(roast, [], kitchen)[0]!.hints).toEqual([
    'Brew Root ale.', 'Cook Roasted turnip.', 'Both need 3 turnips · have 2.',
  ]);
  expect(pairingBoard(roast, [], { ...kitchen, materials: { turnip: 3, potato: 1 } })[0]!.hints)
    .toEqual(['Brew Root ale.', 'Cook Roasted turnip.']);
  expect(pairingBoard(seen, [], kitchen)[0]!.hints).toContain('Both need 3 potatoes · have 1.');
});

it('recalculates after either job starts and collects ready batches first', () => {
  const brewing = { ...kitchen, materials: {}, brews: [{ barrelUid: 2, drink: 'root_ale' as const, readyAt: 200 }] };
  expect(pairingBoard(roast, [], brewing)[0]!.hints)
    .toEqual(['Root ale is brewing.', 'Cook Roasted turnip.', 'Dish needs 1 turnip · have 0.']);
  const cooking = { ...kitchen, materials: { turnip: 1, potato: 1 }, cooks: [{ stoveUid: 1, food: 'roasted_turnip' as const, qty: 1, bonus: 1, readyAt: 200 }] };
  expect(pairingBoard(roast, [], cooking)[0]!.hints)
    .toEqual(['Brew Root ale.', 'Roasted turnip is cooking.', 'Brew needs 2 turnips · have 1.']);
  expect(pairingBoard(roast, [], { ...brewing, cooks: cooking.cooks, at: 200 })[0]!.hints)
    .toEqual(['Collect Root ale.', 'Collect Roasted turnip.']);
});

it('uses finished items, tray and menu stock before asking for ingredients', () => {
  expect(pairingBoard(roast, [], { ...kitchen, materials: { root_ale: 1, roasted_turnip: 1 } })[0]!.hints)
    .toEqual(['Put Root ale on tap.', 'Put Roasted turnip on the food counter.']);
  expect(pairingBoard(roast, [{ id: 'root_ale', on: true, stock: 1 }], { ...kitchen, materials: {} })[0]!.hints)
    .toEqual(['Cook Roasted turnip.', 'Dish needs 1 turnip · have 0.']);
  expect(pairingBoard(roast, [{ id: 'roasted_turnip', on: false, stock: 1 }], { ...kitchen, tray: [{ item: 'root_ale' }] })[0]!.hints)
    .toEqual(['Root ale is on the tray.', 'Switch on Roasted turnip.']);
});
