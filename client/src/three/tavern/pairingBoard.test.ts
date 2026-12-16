import { expect, it } from 'vitest';
import { recordPairing } from '@pixel-hotel/shared';
import { pairingBoard } from './pairingBoard.ts';

const stew = { drink: 'root_ale', dish: 'potato_stew' };
const seen = recordPairing(recordPairing({}, stew, 1), stew, 2);

it('only lists discovered pairings and distinguishes taps from the stash', () => {
  expect(pairingBoard({}, [])).toEqual([]);
  expect(pairingBoard(seen, [])).toEqual([{ ...stew, count: 2, hints: ['Put Root ale on tap.', 'Stock Potato stew in the food stash.'] }]);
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
