// L20 GIFTS, the pure client part: retry vs refund of a send, texts.
import { describe, expect, it } from 'vitest';
import { giftAwayLine, giftLine, giftName, giftTileLabel, newGiftIds, sendOutcome } from './giftsModel.ts';

describe('gifts model', () => {
  it('a lost or busy answer is sent again with the same key; a real no is refunded', () => {
    for (const e of ['network', 'rate_limited', 'server_error', 'bad_answer', 'unauthorized', 'http_502', 'http_429'] as const) expect(sendOutcome(e)).toBe('retry');
    for (const e of ['gifts_off', 'daily_cap', 'box_full', 'self', 'blocked', 'not_found', 'off', 'no_name', 'http_400'] as const) expect(sendOutcome(e)).toBe('refund');
  });
  it('texts', () => {
    const g = { id: 1, from: 'Anna Inn', item: { kind: 'material' as const, id: 'turnip' as const }, at: 0, state: 'pending' as const, returned: false };
    expect(giftName(g.item)).toBe('Turnip');
    expect(giftLine(g)).toBe('From Anna Inn: Turnip');
    expect(giftLine({ ...g, returned: true })).toBe('Your gift came back: Turnip');
    expect(giftTileLabel(0)).toBe('Gifts');
    expect(giftTileLabel(2)).toBe('Gifts (2)');
    expect(newGiftIds(new Set([1]), [g, { ...g, id: 2 }])).toEqual([2]);
  });

  it('the welcome-back gift line', () => {
    expect(giftAwayLine(0)).toBeNull();
    expect(giftAwayLine(1)).toBe('A gift is waiting in your gift box.');
    expect(giftAwayLine(3)).toBe('3 gifts are waiting in your gift box.');
  });
});
