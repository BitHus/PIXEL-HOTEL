import { describe, expect, it } from 'vitest';
import type { OrderChip } from '@pixel-hotel/shared';
import { ORDERS_LEARN_RENOWN, bestGuestForTrayItem, chipTitle, chipVerb, ordersLearning, showGrabAll, showServeAll } from './ordersStripLogic.ts';

const chip = (guestId: number, item: string, state: OrderChip['state'], where: OrderChip['where'] = 'table'): OrderChip =>
  ({ guestId, item: item as OrderChip['item'], patience: 0.5, urgent: false, state, where });

describe('orders strip logic', () => {
  it('Grab all needs 2 idle orders of one item', () => {
    expect(showGrabAll([chip(1, 'root_ale', 'waiting')])).toBe(false);
    expect(showGrabAll([chip(1, 'root_ale', 'waiting'), chip(2, 'root_ale', 'waiting', 'bar')])).toBe(true);
    expect(showGrabAll([chip(1, 'root_ale', 'queued'), chip(2, 'root_ale', 'waiting')])).toBe(false);
    expect(showGrabAll([chip(1, 'root_ale', 'waiting'), chip(2, 'root_ale', 'waiting')], 0)).toBe(false);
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
    expect(chipTitle({ state: 'ready', where: 'bar' })).toContain('hand it over');
    expect(chipTitle({ state: 'pouring', where: 'table' })).toContain('Pouring');
  });
});

describe('FIRST MINUTES: chip cards with a verb line', () => {
  it('learning lasts the first few guests (renown under ORDERS_LEARN_RENOWN)', () => {
    expect(ordersLearning(0)).toBe(true);
    expect(ordersLearning(ORDERS_LEARN_RENOWN - 1)).toBe(true);
    expect(ordersLearning(ORDERS_LEARN_RENOWN)).toBe(false);
  });
  it('the verb follows the state: tap, going, hold, hand over / carry; a riddle asks for the guess', () => {
    expect(chipVerb(chip(1, 'root_ale', 'waiting'), 'Root ale')).toBe('Wants Root ale: tap here');
    expect(chipVerb(chip(1, 'root_ale', 'queued'), 'Root ale')).toBe('Going to the tap...');
    expect(chipVerb(chip(1, 'root_ale', 'pouring'), 'Root ale')).toBe('Hold anywhere to pour');
    expect(chipVerb(chip(1, 'root_ale', 'ready', 'bar'), 'Root ale')).toBe('Tap here to hand it over');
    expect(chipVerb(chip(1, 'root_ale', 'ready', 'table'), 'Root ale')).toBe('Tap here to carry it over');
    expect(chipVerb({ ...chip(1, 'root_ale', 'waiting'), riddle: 'Something cold?' }, 'Root ale')).toBe('Guess the order: tap here');
    for (const s of ['waiting', 'queued', 'pouring', 'ready'] as const) expect(chipVerb(chip(1, 'x', s), 'Spiced turnip soup').length).toBeLessThanOrEqual(40);
  });
});
