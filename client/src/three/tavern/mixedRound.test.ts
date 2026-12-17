import { expect, it } from 'vitest';
import { START_CROPS, createNewPlayer, DEFAULT_NEW_PLAYER, guestMaxOf, startCook, collectCook, loadStash, menuOffers, startNight, stepNight, readSave, toSaveText, NIGHT_MS, NIGHT_LAST_ROUND_MS, openingRush, RUSH_MS, type Guest, type MaterialId } from '@pixel-hotel/shared';
import { mixedOffer, mixedServed, mixedStep, matchesInvitation, MIXED_MS } from './mixedRound.ts';

const dish = { guestId: -1, item: 'roasted_turnip' } as const;
const drink = { guestId: -2, item: 'root_ale' } as const;
const left = NIGHT_MS - RUSH_MS - 1;
const rush = openingRush();

function order(id: number, item: MaterialId, hidden = false): Guest {
  return { id, phase: 'order', patienceMs: 65_000, order: { item, ...(hidden ? { riddle: { text: 'Guess!' } } : {}) } } as Guest;
}
function floor(): Parameters<typeof mixedOffer>[0] {
  return {
    guests: [order(-1, dish.item), order(-2, drink.item)], tray: [], serveQueue: [],
    taps: [{ standUid: 2, slot: 0, drink: drink.item, mugs: 1 }],
    stash: [{ pieceUid: 5, slot: 0, dish: dish.item, plates: 1 }],
  };
}

it('leaves the opening rush and last round alone and waits through the opening on reload', () => {
  expect(mixedOffer(floor(), null, left + 1)).toBeNull();
  expect(mixedOffer(floor(), rush, null)).toBeNull();
  expect(mixedOffer(floor(), rush, left + 1)).toBeNull();
  expect(mixedOffer(floor(), rush, NIGHT_LAST_ROUND_MS + MIXED_MS - 1)).toBeNull();
  expect(mixedOffer(floor(), rush, left)?.tickets).toEqual([dish, drink]);
});

it('matches only available orders and tray stock without revealing riddles', () => {
  const v = floor();
  v.taps = [];
  expect(mixedOffer(v, rush, left)).toBeNull();
  v.tray = [{ item: drink.item }];
  const a = mixedOffer(v, rush, left)!;
  v.guests[0] = order(-3, dish.item);
  expect(matchesInvitation(a, mixedOffer(v, rush, left)!)).toBe(false);
  v.guests.push(order(-4, dish.item));
  expect(mixedOffer(v, rush, left)?.tickets[0]?.guestId).toBe(-3);
  v.guests[1] = { ...v.guests[1]!, patienceMs: 12 };
  expect(mixedOffer(v, rush, left)).toBeNull();
  v.guests[1] = order(-2, drink.item);
  v.guests.pop();
  v.guests[0] = order(-3, dish.item, true);
  expect(mixedOffer(v, rush, left)).toBeNull();
  v.guests[0] = { ...order(-3, dish.item), patienceMs: 12 };
  expect(mixedOffer(v, rush, left)).toBeNull();
});

it('scores unique real handovers in either order and includes the deadline', () => {
  for (const [first, second] of [[dish, drink], [drink, dish]] as const) {
    const start = mixedOffer(floor(), rush, left)!;
    expect(mixedStep(start, left, { ...first, guestId: -8 })).toBe(start);
    expect(mixedStep(start, left, { ...first, item: 'berry_pudding' })).toBe(start);
    const one = mixedStep(start, left - 3000, first);
    expect(mixedStep(one, left - 4000, first)).toBe(one);
    const v = floor();
    v.guests = [order(second.guestId, second.item)];
    expect(mixedStep(one, left - 5000, v)).toBe(one);
    const won = mixedStep(one, left - MIXED_MS, second);
    expect(won.phase).toBe('won');
    expect(won.finishedMs).toBe(MIXED_MS);
    expect(mixedStep(won, null, v)).toBe(won);
  }
});

it('closes on a departure, timeout or lost night and cannot score a replacement guest', () => {
  const start = mixedOffer(floor(), rush, left)!;
  expect(mixedStep(start, null, dish).phase).toBe('expired');
  expect(mixedStep(start, left - MIXED_MS - 1, drink).phase).toBe('expired');
  const gone = mixedStep(start, left - 10, { ...floor(), guests: [order(-3, dish.item), order(-2, drink.item)] });
  expect(gone.phase).toBe('left');
  expect(mixedStep(gone, left - 20, drink)).toBe(gone);
});

it('requires a loaded hatch and an actual drink after a restored starter night', () => {
  for (const start of ['classic', 'bar'] as const) {
    const fresh = createNewPlayer({ ...DEFAULT_NEW_PLAYER, start, materials: START_CROPS });
    const stove = fresh.items.find(i => i.typeId === 'stove')!;
    const hatch = fresh.items.find(i => i.typeId === 'serving_hatch')!;
    expect(guestMaxOf(undefined, 0, fresh.player.level)).toBe(2);
    const cooking = startCook(fresh, stove.uid, dish.item, 1, 0)!;
    const batch = cooking.tavern.cooks[0]!;
    const bag = collectCook(cooking, stove.uid, batch.readyAt)!;
    expect(mixedOffer({ ...bag.state.tavern, guests: floor().guests }, rush, left)).toBeNull();
    const stocked = loadStash(bag.state, hatch.uid, 0, dish.item, bag.qty, batch.readyAt)!;
    const offers = menuOffers(stocked);
    expect(offers.map(o => o.id)).toEqual(expect.arrayContaining([dish.item, drink.item]));
    const night = startNight(stocked, batch.readyAt, offers.length);
    if (!('state' in night)) throw new Error(night.refused);
    const active = stepNight(night.state, RUSH_MS + 1, true).state;
    const save = readSave(toSaveText(active, batch.readyAt + RUSH_MS + 1));
    if (!save.ok) throw new Error('Invalid save');
    const t = save.state.tavern;
    expect(mixedOffer({ ...t, guests: floor().guests }, null, t.night!.leftMs)?.tickets).toEqual([dish, drink]);
  }
});

it('can start with a dish and bind the next stocked drink to a different guest', () => {
  const v = floor();
  v.guests.pop();
  expect(mixedOffer(v, rush, left, [])).toBeNull();
  const start = mixedOffer(v, rush, left, [drink.item])!;
  expect(mixedServed(start)).toBe(0);
  const pair = mixedOffer(floor(), rush, left)!;
  expect(matchesInvitation(start, pair)).toBe(true);
  expect(matchesInvitation(pair, start)).toBe(false);
  const one = mixedStep(start, left, dish);
  expect(mixedServed(one)).toBe(1);
  expect(mixedStep(one, left, drink)).toBe(one);
  v.guests = [order(dish.guestId, drink.item), order(drink.guestId, drink.item, true)];
  expect(mixedStep(one, left, v)).toBe(one);
  v.guests = [order(drink.guestId, drink.item)];
  const bound = mixedStep(one, left - 5000, v);
  expect(bound.tickets).toEqual([drink]);
  expect(mixedServed(bound)).toBe(1);
  expect(mixedStep(bound, left - 7000, drink).phase).toBe('won');
  expect(mixedStep(one, left - MIXED_MS - 1, v).phase).toBe('expired');
});
