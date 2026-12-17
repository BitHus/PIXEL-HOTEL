import { expect, it } from 'vitest';
import { gardenSupper } from './gardenSupper.ts';

it('offers a stove after the crop reaches the bag, even when the seed comes first', () => {
  expect(gardenSupper([{from:'harvest', item:'turnip_seed', qty:1}, {from:'harvest', item:'turnip', qty:3}])?.id).toBe('turnip');
  expect(gardenSupper([{from:'harvest',item:'potato',qty:1}])?.id).toBe('potato');
});
it('leaves seed-only, dropped, block and splice pickups alone', () => {
  expect(gardenSupper([])).toBeNull();
  expect(gardenSupper([{from:'drop', item:'turnip',qty:1}])).toBeNull();
  expect(gardenSupper([{from:'harvest',item:'turnip_seed',qty:2}, {from:'harvest',item:'turnip',qty:0},
    {from:'block_break',item:'dirt',qty:1}, {from:'splice',item:'brick',qty:2}])).toBeNull();
});
