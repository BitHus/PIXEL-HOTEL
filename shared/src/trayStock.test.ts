import { expect, it } from 'vitest';
import { SHOP_TICK_MS } from './config.ts';
import { stepTavern } from './guests.ts';
import { applyChange } from './ledger.ts';
import { createNewPlayer } from './newPlayer.ts';
import { seededRng } from './rng.ts';
import { loadStash, stashPieces } from './stash.ts';
import { menuOffers, openOrders, pourOrder, requestServe } from './tavern.ts';
import { tavernWorld, withAle } from './tavernTest.ts';

it.each(['root_ale', 'roasted_turnip'] as const)('picking up %s leaves the second serving available for another guest', item => {
  let s = withAle();
  if (item === 'root_ale') {
    s.tavern.taps[0]!.mugs = 2;
  } else {
    s = applyChange(createNewPlayer(undefined, 0), { reason: 'debug', materials: { roasted_turnip: 2 } }, 0)!;
    s.tavern.taps = [];
    s = loadStash(s, stashPieces(s.items, s.tavern.roomId)[0]!.uid, 0, item, 2, 0)!;
  }
  const rng = seededRng(4);
  for (let t = SHOP_TICK_MS; t <= 600_000 && !openOrders(s.tavern).length; t += SHOP_TICK_MS) {
    s = stepTavern(s, tavernWorld(s), SHOP_TICK_MS, rng, t).state;
  }
  const available = () => menuOffers(s).find(row => row.id === item)?.stock ?? 0;
  expect(available()).toBe(1);
  const guest = openOrders(s.tavern)[0]!;
  s = pourOrder(requestServe(s, guest.id)!)!.state;
  expect(s.tavern.tray).toEqual([{ item }]);
  expect(available()).toBe(1);
  s.tavern.tray.push({ item });
  expect(available()).toBe(1);
});
