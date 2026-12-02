import { ITEM_TIP_MS, TAP_MAX_MOVE_PX } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { tipHoldStep } from './itemTip.ts';
import { tradeNote } from './itemTradeNote.ts';

describe('item tip hold', () => {
  it('waits, then fires at the hold time', () => {
    expect(tipHoldStep(0, 0)).toBe('wait');
    expect(tipHoldStep(ITEM_TIP_MS - 1, 3)).toBe('wait');
    expect(tipHoldStep(ITEM_TIP_MS, 3)).toBe('fire');
  });
  it('cancels once the finger or mouse moved past the tap limit', () => {
    expect(tipHoldStep(ITEM_TIP_MS + 100, TAP_MAX_MOVE_PX)).toBe('cancel');
  });
});

describe('trade note on the card', () => {
  it('bound claw prizes say they are not tradeable', () => {
    expect(tradeNote('claw_plush_mouse')).toMatch(/Not tradeable/);
  });
  it('plain items and unknown ids give no note', () => {
    expect(tradeNote('root_ale')).toBeNull();
    expect(tradeNote('no_such_thing')).toBeNull();
  });
});
