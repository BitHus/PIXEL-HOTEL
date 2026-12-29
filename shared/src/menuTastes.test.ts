import { expect, it } from 'vitest';
import { catchUpTavern, deliverOrder, newGuest, stepTavern } from './guests.ts';
import { cellarPartyLine, familyClue, guestPreference, menuStyle, regularPalate, tasteThanks } from './menuTastes.ts';
import { pairingOf } from './pairings.ts';
import { setRecipesOn } from './recipeKnown.ts';
import { regularOf, regularWish, wishOffers } from './regulars.ts';
import { seededRng } from './rng.ts';
import { tavernSeats } from './tavern.ts';
import { tavernWorld, withAle } from './tavernTest.ts';

const offers = (...ids: string[]) => ids.map(id => ({ id, on: true, stock: 1 }));

it('keeps favourites first, then offers a choice of dishes with the right taste', () => {
  const fenna = regularOf('fenna_dibble')!;
  expect(regularPalate(fenna)).toBe('sweet food · vintage drinks');
  expect(regularWish(regularOf('brannoc_flint')!, 'root_ale')).toBeNull();
  const sweets = offers('plum_dumplings', 'carrot_soup');
  expect(wishOffers(fenna, [...sweets, ...offers('potato_stew')])).toEqual(sweets);
  expect(wishOffers(fenna, [...sweets, ...offers(fenna.favourite)])).toEqual(offers(fenna.favourite));
  expect(regularWish(regularOf('tam_rook')!, 'smoked_dace')).toBe('taste');
  expect(tasteThanks(fenna, 'carrot_soup', { 'served:carrot_soup': { count: 1, firstSeenAt: 0 } })).toContain('Carrot soup');
  expect(tasteThanks(fenna, 'potato_stew', {})).toBeUndefined();
});

it('chooses a preferred tier when available and keeps the other tiers as fallbacks', () => {
  for (const [id, base, tier] of [['hob_wicket', 'root_ale', ''], ['old_gorran', 'pumpkin_stout', '_reserve']] as const) {
    const r = regularOf(id)!;
    const fallback = offers(base + '_aged');
    expect(wishOffers(r, [...fallback, ...offers(base + tier)])).toEqual(offers(base + tier));
    expect(wishOffers(r, fallback)).toEqual(fallback);
  }
});

it('announces the Saturday party in advance and prefers cellar stock only for groups', () => {
  const sat = 2 * 86400000;
  const g = { id: -2, kind: 'chatty' } as const;
  const stock = offers('root_ale', 'root_ale_vintage');
  expect(cellarPartyLine(sat - 1)).toContain('Saturday');
  expect(cellarPartyLine(sat)).toContain('Today');
  expect(guestPreference(g, stock, true, sat)?.offers).toEqual(offers('root_ale_vintage'));
  expect(guestPreference(g, stock, false, sat)).toBeNull();
  expect(guestPreference(g, stock, true, sat - 1)).toBeNull();
  expect(guestPreference(g, offers('root_ale'), true, sat)).toBeNull();
  expect(guestPreference({ ...g, id: -5 }, offers('plum_wine', 'root_ale'), false, sat)?.offers).toEqual(offers('plum_wine'));
});

it('lets only one person claim the last aged mug and keeps the rest of the table ordering', () => {
  const s = withAle();
  const world = tavernWorld(s);
  const rng = seededRng(7);
  s.tavern.renown = 600;
  s.tavern.nextGuestInMs = 60000;
  s.tavern.taps.push({ ...s.tavern.taps[0]!, slot: 1, drink: 'root_ale_aged', mugs: 1 });
  s.tavern.guests = tavernSeats(s.items, world.room.id).slice(0, 2).map((seat, i) => ({
    ...newGuest(-20 - i, -20, rng, seat, seat), seated: true, phase: 'settle', waitMs: 1, tolerance: 2,
  }));
  const { state, events } = stepTavern(s, world, 100, rng, 2 * 86400000);
  expect(state.tavern.guests.map(g => g.order?.item)).toEqual(['root_ale_aged', 'root_ale']);
  expect(events).toContainEqual({ t: 'say', guestId: -20, text: 'Something from the cellar for our table!' });
});

it('uses the group arrival day even when the player returns on Sunday', () => {
  const s = withAle();
  s.tavern.renown = 600;
  s.tavern.updatedAt = 3 * 86400000 - 1000;
  s.tavern.nextGuestInMs = 0;
  s.tavern.taps.push({ ...s.tavern.taps[0]!, slot: 1, drink: 'root_ale_aged', mugs: 1 });
  // Two guests. Without a Saturday preference the normal roll picks plain ale.
  const rolls = [0.6];
  const back = catchUpTavern(s, tavernWorld(s, false), s.tavern.updatedAt + 2000, () => rolls.shift() ?? 0.45);
  expect(back.state.tavern.guests.map(g => g.order?.item)).toEqual(['root_ale_aged', 'root_ale']);
});

it('honours a solo guest’s taste while away after the learning period', () => {
  const s = withAle();
  s.tavern.nextGuestId = -5;
  s.tavern.nextGuestInMs = 0;
  s.tavern.taps.push({ ...s.tavern.taps[0]!, slot: 1, drink: 'plum_wine', mugs: 1 });
  function visit(renown: number) {
    const state = { ...s, tavern: { ...s.tavern, renown } };
    const rolls = [0, 0.8, 0.8]; // solo, seat, chatty
    return catchUpTavern(state, tavernWorld(state, false), 1000, () => rolls.shift() ?? 0.45).state.tavern.guests[0];
  }
  expect(visit(600)).toMatchObject({ kind: 'chatty', order: { item: 'plum_wine' } });
  expect(visit(0)?.order?.item).toBe('root_ale');
});

it('describes the stocked menu, counting tiers only once', () => {
  expect(menuStyle(offers('potato_stew', 'pumpkin_stout'))).toBe('Hearty suppers');
  expect(menuStyle(offers('grilled_perch', 'frost_cider'))).toBe('Catch of the day');
  expect(menuStyle(offers('roasted_turnip', 'root_ale'))).toBe('Quick bites');
  const menu = offers('root_ale_vintage', 'root_ale', 'carrot_soup');
  expect(menuStyle(menu)).toBe('Cellar selection');
  menu[2]!.stock = 0;
  expect(menuStyle(menu)).toBe('');
  menu[2]!.stock = 1;
  menu[2]!.on = false;
  expect(menuStyle(menu)).toBe('');
});

it('gives the family clue once during a meal and stops when the recipe is known', () => {
  const s = withAle();
  const world = tavernWorld(s);
  const seat = tavernSeats(s.items, world.room.id)[0]!;
  const rng = seededRng(1);
  const guest = newGuest(-10, -10, rng, seat, seat);
  s.tavern.guests = [{ ...guest, seated: true, regular: 'tam_rook', phase: 'eat', waitMs: 10100, order: { item: 'root_ale', price: 9, coins: 9 } }];
  s.player.recipes = [];
  setRecipesOn(true);
  try {
    const clue = familyClue('tam_rook', s.player);
    expect(clue).toContain('tide line');
    const first = stepTavern(s, world, 150, rng, 0);
    expect(first.events).toContainEqual({ t: 'say', guestId: -10, text: clue });
    expect(stepTavern(first.state, world, 150, rng, 150).events).not.toContainEqual({ t: 'say', guestId: -10, text: clue });
    expect(familyClue('tam_rook', { recipes: ['smoked_trout'] })).toBeUndefined();
  } finally { setRecipesOn(); }
});

it('uses both orders once and lets two fresh orders form a second pair', () => {
  const s = withAle();
  const rng = seededRng(2);
  const items = ['potato_stew', 'root_ale', 'root_ale', 'potato_stew'] as const;
  s.tavern.guests = items.map((item, i) => ({
    ...newGuest(-1 - i, -1, rng, { x: 0, y: 0 }, null),
    phase: 'order', order: { item, price: 9, coins: 9 },
  }));
  let state = s;
  for (const [i, item] of items.entries()) {
    const result = deliverOrder({ ...state, tavern: { ...state.tavern, tray: [{ item }] } }, rng, -1 - i)!;
    state = result.state;
    expect(!!result.pairing).toBe(i % 2 === 1);
    expect(state.tavern.guests[i]!.order!.coins).toBe(9 + i % 2);
  }
  expect(state.player.seen['pairing:root_ale+potato_stew']?.count).toBe(2);
});

it('pays one gem on the second delivery only when the house cap has room', () => {
  expect(pairingOf('berry_pudding', 'plum_wine_vintage')?.drink).toBe('plum_wine');
  expect(pairingOf('frost_cider', 'smoked_trout')).toBeTruthy();
  for (const menu of [0, 1]) {
    const s = withAle();
    const rng = seededRng(2);
    const g = newGuest(-1, -1, rng, { x: 0, y: 0 }, null);
    s.tavern.guests = [
      { ...g, phase: 'eat', order: { item: 'potato_stew', price: 10, coins: 10 } },
      { ...g, id: -2, phase: 'order', order: { item: 'root_ale', price: 9, coins: 9 + menu, extra: { menu, seat: 0 } } },
    ];
    s.tavern.tray = [{ item: 'root_ale' }];
    const result = deliverOrder(s, rng, -2)!;
    expect(result.state.tavern.guests[1]!.order).toMatchObject({ coins: 10, extra: { menu: 1 } });
    expect(deliverOrder(result.state, rng, -2)).toBeNull();
  }
});
