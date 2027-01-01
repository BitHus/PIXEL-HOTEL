import { describe, expect, it } from 'vitest';
import type { OrderChip } from '@pixel-hotel/shared';
import { CARD_PITCH, MORE_BADGE_W, ORDERS_LEARN_RENOWN, bestGuestForTrayItem, cardsThatFit, chipLeadWord, chipMood, chipShort, leadChip, grabAllSay, chipTitle, needsTapRefill, orderMakes, followingGuest, matchingOrder, perfectReady, chipVerb, ordersLearning, serveControls, showGrabAll, showServeAll, visibleOrders } from './ordersStripLogic.ts';

const chip = (guestId: number, item: string, state: OrderChip['state'], where: OrderChip['where'] = 'table'): OrderChip =>
  ({ guestId, item: item as OrderChip['item'], patience: 0.5, urgent: false, state, where });

describe('the next guest after a handover', () => {
  const first = chip(-1, 'root_ale', 'ready');
  const second = chip(-2, 'root_ale', 'waiting');
  const served = { guestId: first.guestId, item: first.item };

  it('distinguishes a new order from the old ready ticket even across delayed refreshes', () => {
    expect(followingGuest(served, [first, second])).toEqual(served);
    expect(followingGuest(served, [])).toEqual(served);
    const active = followingGuest(served, [second]);
    expect(active?.nextId).toBe(-2);
    expect(followingGuest(active, [{ ...second }])).toBe(active);
    expect(followingGuest(active, [{ ...second, state: 'queued' }])).toBeNull();
    expect(followingGuest(active, [chip(-3, 'root_ale', 'waiting')])).toBeNull();
    expect(followingGuest(active, [])).toBeNull();
  });

  it('never signals a cancellation, a different drink, a hidden riddle or an order already being served', () => {
    expect(followingGuest(null, [second])).toBeNull();
    expect(followingGuest(served, [chip(-2, 'carrot_cider', 'waiting')])).toBeNull();
    expect(followingGuest(served, [{ ...second, riddle: 'Which?' }])).toBeNull();
    expect(followingGuest(served, [second, chip(-3, 'root_ale', 'pouring')])).toBeNull();
    expect(followingGuest(served, [{ ...second, state: 'ready' }])).toBeNull();
  });

  it('also points to the next plate without changing its action', () => {
    const plate = chip(-3, 'grilled_perch', 'waiting');
    expect(followingGuest({ ...served, item: plate.item }, [plate])?.nextId).toBe(-3);
    expect(chipLeadWord(plate)).toBe('Tap to fetch');
    expect(chipLeadWord(second)).toBe('Hold to pour');
  });
});

describe('orders cards 9 Dec (look only)', () => {
  it('keeps both Mixed round cards on a phone, then frees one slot for the oldest order', () => {
    const other = chip(1, 'root_ale', 'ready');
    const food = chip(2, 'soup', 'waiting');
    const drink = chip(3, 'root_ale', 'waiting');
    const all = [other, food, drink];
    expect(visibleOrders(all, 2, [drink, food])).toEqual({ chips: [food, drink], targets: new Set([food, drink]) });
    expect(visibleOrders([other, drink], 2, [drink])).toEqual({ chips: [other, drink], targets: new Set([drink]) });
    expect(visibleOrders(all, 2)).toEqual({ chips: [other, food], targets: new Set() });
  });
  it('never marks a riddle or a replacement order for the same guest', () => {
    const drink = chip(3, 'root_ale', 'waiting');
    const food = chip(2, 'soup', 'waiting');
    expect(visibleOrders([{ ...drink, riddle: 'Guess!' }, { ...food, item: drink.item }], 2, [drink, food]).targets.size).toBe(0);
  });
  it('names the destination on duplicate learning cards without guessing screen direction', () => {
    const bar = chip(1, 'root_ale', 'waiting', 'bar');
    const table = chip(2, 'root_ale', 'waiting');
    const pair = [table, bar];
    expect(chipVerb(bar, 'Root ale', pair)).toBe('Bar: Root ale');
    expect(chipVerb(table, 'Root ale', pair)).toBe('Table: Root ale');
    expect(chipVerb(table, 'Root ale', [table])).toBe('Wants Root ale: hold here');
    expect(chipVerb(table, 'Root ale', [table, { ...bar, riddle: 'Guess!' }])).toBe('Wants Root ale: hold here');
    // TESTER 19 DEC LIVE M2: the one-line matching card says it short ('Hold anywhere to ...' was cut); a single card keeps the long line.
    expect(chipVerb({ ...bar, state: 'pouring' }, 'Root ale', pair)).toBe('Hold to pour');
    expect(chipVerb({ ...bar, state: 'queued' }, 'Root ale', pair)).toBe('To the tap...');
    expect(chipVerb({ ...bar, state: 'pouring' }, 'Root ale', [{ ...bar, state: 'pouring' }])).toBe('Hold anywhere to pour');
  });
  it('keeps the destination on ready orders and ignores a copy of the same ticket', () => {
    const bar = chip(1, 'root_ale', 'ready', 'bar');
    const table = chip(2, 'root_ale', 'ready');
    expect(chipVerb(bar, 'Root ale', [table, bar])).toBe('Serve at bar');
    expect(chipVerb(table, 'Root ale', [bar, table])).toBe('Serve at table');
    expect(matchingOrder(bar, [{ ...bar }])).toBe(false);
    expect(matchingOrder(table, [table, { ...bar, riddle: 'Guess!' }])).toBe(false);
    expect(chipVerb(table, 'Root ale', [table])).toBe('Tap here to carry it over');
  });
  it('distinguishes matching plates without changing the Mixed round target or tray order', () => {
    const first = chip(8, 'grilled_perch', 'ready');
    const second = chip(9, 'grilled_perch', 'ready');
    const { chips, targets } = visibleOrders([first, second], 2, [second]);
    expect(matchingOrder(first, chips)).toBe(true);
    expect(chipVerb(second, 'Grilled perch', chips)).toBe('Serve at table');
    expect(targets).toEqual(new Set([second]));
    expect(bestGuestForTrayItem(chips, first.item)).toBe(8);
  });
  it('keeps unsolved orders out of tray taps and group pours', () => {
    const hidden = { ...chip(1, 'root_ale', 'waiting'), riddle: 'Guess my usual.' };
    const plain = chip(2, 'root_ale', 'waiting');
    expect(showGrabAll([hidden, plain])).toBe(false);
    expect(bestGuestForTrayItem([hidden], hidden.item)).toBeNull();
    expect(bestGuestForTrayItem([hidden, plain], plain.item)).toBe(2);
  });
  it('mood follows patience and the call-out', () => {
    expect(chipMood(1, false)).toBe('happy');
    expect(chipMood(0.56, false)).toBe('happy');
    expect(chipMood(0.55, false)).toBe('meh');
    expect(chipMood(0.3, false)).toBe('meh');
    expect(chipMood(0.25, false)).toBe('cross');
    expect(chipMood(0.9, true)).toBe('cross');
  });
  it('fits the actual tray and a 44px page button on a phone', () => {
    expect(cardsThatFit(336, 8, 4, 0)).toBe(4);
    expect(cardsThatFit(336, 8, 4, 88)).toBe(3);
    expect(cardsThatFit(336, 8, 4, 146)).toBe(2);
    expect(cardsThatFit(336, 8, 4, 278)).toBe(1);
    expect(cardsThatFit(388, 4, 4, 146)).toBe(4);
    expect(cardsThatFit(2000, 9, 6, 0)).toBe(6);
    for (const width of [336, 388, 404]) {
      for (const tray of [0, 88, 146, 190, 234, 278]) {
        const n = cardsThatFit(width, 8, 4, tray);
        if (width - tray >= CARD_PITCH + MORE_BADGE_W) {
          expect(n * CARD_PITCH + MORE_BADGE_W + tray).toBeLessThanOrEqual(width);
        }
      }
    }
  });
  it('pages past mixed tickets without hiding the other guests or changing tray priority', () => {
    const all = [1, 2, 3, 4, 5].map(id => chip(id, 'root_ale', 'waiting'));
    const tickets = all.slice(3);
    const page = (n: number) => visibleOrders(all, 2, tickets, n).chips.map(c => c.guestId);
    expect(page(0)).toEqual([4, 5]);
    expect(page(1)).toEqual([1, 2]);
    expect(page(2)).toEqual([3]);
    expect(page(3)).toEqual([4, 5]);
    expect(visibleOrders(all, 1, tickets, 1).chips).toEqual([all[4]]);
    expect(all.map(c => c.guestId)).toEqual([1, 2, 3, 4, 5]);
  });
  it('perfect mugs star the ready orders of their item, one each, in strip order', () => {
    const chips = [chip(1, 'root_ale', 'ready'), chip(2, 'root_ale', 'ready'), chip(3, 'carrot_cider', 'ready'), chip(4, 'root_ale', 'waiting')];
    expect([...perfectReady(chips, ['root_ale', 'root_ale', 'carrot_cider'], [false, true, false])]).toEqual([1]);
    expect([...perfectReady(chips, ['root_ale', 'carrot_cider'], [true, true])]).toEqual([1, 3]);
    expect(perfectReady(chips, [], []).size).toBe(0);
  });
});

describe('orders strip logic', () => {
  it('Grab all needs 2 idle orders of one item', () => {
    expect(showGrabAll([chip(1, 'root_ale', 'waiting')])).toBe(false);
    expect(showGrabAll([chip(1, 'root_ale', 'waiting'), chip(2, 'root_ale', 'waiting', 'bar')])).toBe(true);
    expect(showGrabAll([chip(1, 'root_ale', 'queued'), chip(2, 'root_ale', 'waiting')])).toBe(false);
    expect(showGrabAll([chip(1, 'root_ale', 'waiting'), chip(2, 'root_ale', 'waiting')], 1)).toBe(false); // the tray is the control now
  });
  it('Serve all needs 2 ready orders', () => {
    expect(showServeAll([chip(1, 'a', 'ready')])).toBe(false);
    expect(showServeAll([chip(1, 'a', 'ready'), chip(2, 'b', 'ready')])).toBe(true);
  });
  it('a tray icon serves the ready order of its item first, never one being poured', () => {
    expect(bestGuestForTrayItem([chip(1, 'a', 'waiting'), chip(2, 'a', 'ready')], 'a' as never)).toBe(2);
    expect(bestGuestForTrayItem([chip(1, 'a', 'pouring')], 'a' as never)).toBeNull();
    expect(bestGuestForTrayItem([chip(1, 'b', 'ready')], 'a' as never)).toBeNull();
  });
  it('titles say bar or table', () => {
    expect(chipTitle(chip(1, 'root_ale', 'ready', 'bar'))).toContain('hand it over');
    expect(chipTitle(chip(1, 'root_ale', 'pouring'))).toContain('Pouring');
  });
  it('guides a grilled perch order from the hatch to the table without asking for a pour', () => {
    const meal = chip(1, 'grilled_perch', 'waiting');
    expect(chipTitle(meal)).toBe('Tap to serve this dish (at a table)');
    expect(chipVerb(meal, 'Grilled perch')).toBe('Wants Grilled perch: tap here');
    for (const state of ['queued', 'pouring'] as const) {
      expect(chipTitle({ ...meal, state })).toContain('Fetching the dish');
      expect(chipVerb({ ...meal, state }, 'Grilled perch')).toBe('Fetching the plate...');
    }
    expect(chipTitle({ ...meal, state: 'ready' })).toContain('Plate ready');
    expect(chipVerb({ ...meal, state: 'ready' }, 'Grilled perch')).toBe('Plate ready for the table');
    const mystery = { ...meal, riddle: 'Something from the lake?' };
    expect(chipTitle(mystery)).toBe(chipTitle({ ...mystery, item: 'root_ale' }));
    expect(chipVerb(mystery, 'Grilled perch')).toBe('Guess the order: tap here');
  });
});

describe('FIRST MINUTES: chip cards with a verb line', () => {
  it('learning lasts the first few guests (renown under ORDERS_LEARN_RENOWN)', () => {
    expect(ordersLearning(0)).toBe(true);
    expect(ordersLearning(ORDERS_LEARN_RENOWN - 1)).toBe(true);
    expect(ordersLearning(ORDERS_LEARN_RENOWN)).toBe(false);
  });
  it('the verb follows the state: tap, going, hold, hand over / carry; a riddle asks for the guess', () => {
    expect(chipVerb(chip(1, 'root_ale', 'waiting'), 'Root ale')).toBe('Wants Root ale: hold here');
    expect(chipVerb(chip(1, 'root_ale', 'queued'), 'Root ale', [], false, true)).toBe('Keep holding to pour');
    const walking = chip(1, 'root_ale', 'queued');
    expect(chipVerb(walking, 'Root ale', [walking, chip(2, 'root_ale', 'waiting')], false, true)).toBe('Keep holding');
    expect(chipVerb(chip(1, 'root_ale', 'queued'), 'Root ale')).toBe('Going to the tap...');
    expect(chipVerb(chip(1, 'root_ale', 'pouring'), 'Root ale')).toBe('Hold anywhere to pour');
    expect(chipVerb(chip(1, 'root_ale', 'ready', 'bar'), 'Root ale')).toBe('Tap here to hand it over');
    expect(chipVerb(chip(1, 'root_ale', 'ready', 'table'), 'Root ale')).toBe('Tap here to carry it over');
    expect(chipVerb({ ...chip(1, 'root_ale', 'waiting'), riddle: 'Something cold?' }, 'Root ale')).toBe('Guess the order: tap here');
    expect(chipVerb({ ...chip(1, 'root_ale', 'waiting'), riddle: 'The usual, please.', usual: true }, 'Root ale')).toBe('The usual: tap here'); // F5-1
    for (const s of ['waiting', 'queued', 'pouring', 'ready'] as const) expect(chipVerb(chip(1, 'x', s), 'Spiced turnip soup').length).toBeLessThanOrEqual(40);
  });
});

describe('chipShort (serve 17 Dec)', () => {
  it('gives every everyday card one short word for its state', () => {
    expect(chipShort(chip(1, 'root_ale', 'waiting'))).toBe('Pour');
    expect(chipShort(chip(1, 'root_ale', 'queued'))).toBe('Going');
    expect(chipShort(chip(1, 'root_ale', 'pouring'))).toBe('Hold');
    expect(chipShort(chip(1, 'root_ale', 'ready'))).toBe('Serve');
    expect(chipShort(chip(1, 'roasted_turnip', 'waiting'))).toBe('Fetch');
    expect(chipShort({ ...chip(1, 'root_ale', 'waiting'), riddle: '?' })).toBe('Guess');
  });
  it('fits the 50 px card (at most 5 letters)', () => {
    for (const st of ['waiting', 'queued', 'pouring', 'ready'] as const) expect(chipShort(chip(1, 'root_ale', st)).length).toBeLessThanOrEqual(5);
  });
});
describe('chipLeadWord + leadChip (CALM SCREEN 20 DEC: one card speaks, and says what a tap does)', () => {
  it('the lead card says the action', () => {
    expect(chipLeadWord(chip(1, 'root_ale', 'waiting'))).toBe('Hold to pour');
    expect(chipLeadWord(chip(1, 'root_ale', 'ready'))).toBe('Tap to serve');
    expect(chipLeadWord(chip(1, 'root_ale', 'pouring'))).toBe('Hold to pour');
    expect(chipLeadWord(chip(1, 'root_ale', 'queued'))).toBe('');
    expect(chipLeadWord(chip(1, 'roasted_turnip', 'waiting'))).toBe('Tap to fetch');
    expect(chipLeadWord({ ...chip(1, 'root_ale', 'waiting'), riddle: '?' })).toBe('Tap to guess');
  });
  it('the lead is the next card, else the first', () => {
    expect(leadChip(['a', 'b'], 'b')).toBe('b');
    expect(leadChip(['a', 'b'], null)).toBe('a');
    expect(leadChip([], null)).toBeNull();
  });
});
describe('serveControls (owner 30 Dec: one serving control at a time)', () => {
  const wait = [chip(1, 'root_ale', 'waiting'), chip(2, 'root_ale', 'waiting')];
  const both = [chip(1, 'root_ale', 'ready'), chip(2, 'carrot_cider', 'ready'), ...[3, 4].map((id) => chip(id, 'root_ale', 'waiting'))];
  it('empty tray: Grab all over the cards; mugs on it: the tray, with Put back or Serve all, never both and never Grab all', () => {
    expect(serveControls(wait, 0)).toEqual({ grabAll: true, serveAll: 0, putBack: false, cardSpeaks: true });
    expect(serveControls([{ ...wait[0]!, state: 'ready' }, ...both.slice(2)], 1)).toEqual({ grabAll: false, serveAll: 0, putBack: true, cardSpeaks: true });
    expect(serveControls(both, 2)).toEqual({ grabAll: false, serveAll: 2, putBack: false, cardSpeaks: false });
  });
});

describe('grabAllSay (serve 17 Dec)', () => {
  it('says how many orders Grab all took and where the avatar goes', () => {
    expect(grabAllSay(2, 'Root ale', true)).toBe('2 × Root ale: walking to the tap.');
    expect(grabAllSay(1, 'Potato stew', false)).toBe('1 × Potato stew: going to the food counter.');
    expect(grabAllSay(0, 'Root ale', true)).toBe('Finish this round first.');
  });
});

it('only suggests refilling an uncovered drink order with known empty taps', () => {
  const c = chip(-1, 'root_ale', 'waiting', 'bar');
  expect(needsTapRefill(c, [c])).toBe(false);
  expect(needsTapRefill(c, [c], [])).toBe(true);
  expect(needsTapRefill(c, [c, chip(-2, 'root_ale', 'ready')], [])).toBe(false);
  expect(needsTapRefill({ ...c, riddle: 'Which drink?' }, [c], [])).toBe(false);
  expect(needsTapRefill({ ...c, state: 'pouring' }, [c], [])).toBe(false);
  expect(needsTapRefill(chip(-3, 'potato_stew', 'waiting'), [c], [])).toBe(false);
  expect(chipVerb(c, 'Root ale', [c, chip(-4, 'root_ale', 'waiting')], true)).toBe('Bar · Refill');
});

describe('orderMakes: the card shows the ingredients (27 Dec)', () => {
  type View = Parameters<typeof orderMakes>[1];
  const view = (o: Partial<View> = {}): View => ({ taps: [], stash: [], tray: [], brews: [], cooks: [], works: [], ...o });
  const ale = (mugs: number): View['taps'] => [{ standUid: 1, slot: 0, drink: 'root_ale', mugs }];
  const ids = (chips: OrderChip[], v: View, bag = {}): number[] => orderMakes(chips, v, bag).map((m) => m.guestId);

  it('is quiet while more stands ready, lies in the bag or is being made', () => {
    const c = [chip(1, 'root_ale', 'waiting')];
    expect(ids(c, view({ taps: ale(2) }))).toEqual([]);
    expect(ids(c, view({ taps: ale(1) }))).toEqual([1]);
    expect(ids(c, view({ taps: ale(1) }), { root_ale: 1 })).toEqual([]);
    expect(ids(c, view({ taps: ale(1), brews: [{ barrelUid: 9, drink: 'root_ale', readyAt: 5 }] as View['brews'] }))).toEqual([]);
  });

  it('gives every ingredient with have and need', () => {
    const [m] = orderMakes([chip(1, 'potato_stew', 'waiting')], view(), { potato: 1 });
    expect(m!.inputs.length).toBeGreaterThan(0);
    expect(m!.inputs.find((i) => i.id === 'potato')).toMatchObject({ have: 1 });
    expect(m!.inputs.every((i) => i.need > 0)).toBe(true);
  });

  it('puts what is not there at all before what runs out', () => {
    expect(ids([chip(1, 'root_ale', 'waiting'), chip(2, 'potato_stew', 'waiting')], view({ taps: ale(1) }))).toEqual([2, 1]);
  });

  it('keeps a riddle secret, also in the counting, and skips ripened drinks', () => {
    const riddle = { ...chip(1, 'root_ale', 'waiting'), riddle: 'Which?' };
    expect(ids([riddle], view())).toEqual([]);
    expect(ids([riddle, chip(2, 'root_ale', 'waiting')], view({ taps: ale(2) }))).toEqual([]);
    expect(ids([chip(3, 'root_ale_aged', 'waiting')], view())).toEqual([]);
  });
});
