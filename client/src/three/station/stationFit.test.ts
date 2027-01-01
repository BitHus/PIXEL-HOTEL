import { describe, expect, it } from 'vitest';
import { FORGE, getDrinkType, STASH_CAP, stashCards, tapCards, type Cask } from '@pixel-hotel/shared';
import { dropSlots, fitCasks, fitForge, fitsFirst, fitStash, fitTaps, splitCask, putLine } from './stationFit.ts';

const cards = (taps: { slot: number; drink: string; mugs: number }[]) => tapCards([7], taps.map((t) => ({ ...t, standUid: 7 })) as never, {}, 12);

describe('slot + bag: taps', () => {
  it('one tap on a drink fills up to the cap, the tap that pours it first', () => {
    expect(fitTaps(cards([]), 'root_ale', 5).puts).toEqual([{ slot: 0, qty: 5 }]);
    expect(fitTaps(cards([{ slot: 1, drink: 'root_ale', mugs: 7 }]), 'root_ale', 30).puts).toEqual([{ slot: 1, qty: 5 }]);
  });
  it('a hold fills every tap that takes it', () => {
    expect(fitTaps(cards([{ slot: 1, drink: 'root_ale', mugs: 7 }]), 'root_ale', 30, true).puts).toEqual([{ slot: 1, qty: 5 }, { slot: 0, qty: 12 }]);
    expect(fitTaps(cards([]), 'root_ale', 5, true).puts).toEqual([{ slot: 0, qty: 5 }]);
  });
  it('the empty tap the player tapped wins', () => {
    expect(fitTaps(cards([]), 'root_ale', 5, false, 1).puts).toEqual([{ slot: 1, qty: 5 }]);
  });
  it('blocks, a full tap and another drink stay in the bag, with a reason', () => {
    expect(fitTaps(cards([]), 'stone', 5).why).toMatch(/Only drinks/);
    expect(fitTaps(cards([{ slot: 0, drink: 'root_ale', mugs: 12 }, { slot: 1, drink: 'sweetmead', mugs: 1 }]), 'root_ale', 5).why).toMatch(/full/);
    expect(fitTaps(cards([{ slot: 0, drink: 'sweetmead', mugs: 2 }, { slot: 1, drink: 'sweetmead', mugs: 1 }]), 'root_ale', 5).why).toMatch(/Another drink/);
  });
});

describe('slot + bag: casks', () => {
  const cask = (slot: number): { slot: number; cask: Cask | null } => ({ slot, cask: { rackUid: 1, slot, drink: 'root_ale', mugs: 3, startedAt: 0 } });
  const free = (slot: number) => ({ slot, cask: null });
  const brew = getDrinkType('root_ale').mugs;
  it('lets the player age four mugs and keep three even on a hold, in the chosen slot', () => {
    const plan = fitCasks([free(0), free(1)], 'root_ale', 7, true, 1);
    expect(splitCask(plan, 4).puts).toEqual([{ slot: 1, qty: 4 }]);
    expect(splitCask(plan, 1).puts).toEqual([{ slot: 1, qty: 1 }]);
    expect(splitCask(fitCasks([free(0), free(1)], 'root_ale', 12, true), 4).puts).toEqual([{ slot: 0, qty: 4 }]);
    expect(plan.puts).toEqual([{ slot: 1, qty: 7 }]);
  });
  it('rejects a stale split or a smaller brew without losing the usual refusals', () => {
    expect(splitCask(fitCasks([free(0)], 'root_ale', 2), 4).puts).toEqual([]);
    expect(splitCask(fitCasks([free(0)], 'moonmilk_porter', 12), 6).puts).toEqual([]);
    expect(splitCask(fitCasks([free(0)], 'root_ale_aged', 5), 3).why).toMatch(/aged already/);
  });
  it('a whole brew goes into the first free cask, a hold fills them all', () => {
    expect(fitCasks([cask(0), free(1), free(2)], 'root_ale', brew + 2).puts).toEqual([{ slot: 1, qty: brew }]);
    expect(fitCasks([cask(0), free(1), free(2)], 'root_ale', brew + 2, true).puts).toEqual([{ slot: 1, qty: brew }, { slot: 2, qty: 2 }]);
  });
  it('aged drinks, blocks and a full rack are refused', () => {
    expect(fitCasks([free(0)], 'root_ale_aged', 3).why).toMatch(/aged already/);
    expect(fitCasks([free(0)], 'stone', 3).why).toMatch(/fresh drinks/);
    expect(fitCasks([cask(0)], 'root_ale', 3).why).toMatch(/full/);
  });
});

describe('slot + bag: food counter', () => {
  const cards = (stash: { slot: number; dish: string; plates: number }[]) => stashCards([9], stash.map((s) => ({ ...s, pieceUid: 9 })) as never);
  it('a dish joins its own slot first, then a free one; the empty slot you tapped wins', () => {
    expect(fitStash(cards([]), 'potato_stew', 3).puts).toEqual([{ slot: 0, qty: 3 }]);
    expect(fitStash(cards([{ slot: 2, dish: 'potato_stew', plates: 1 }]), 'potato_stew', 3).puts).toEqual([{ slot: 2, qty: Math.min(3, STASH_CAP - 1) }]);
    expect(fitStash(cards([]), 'potato_stew', 3, false, 3).puts).toEqual([{ slot: 3, qty: 3 }]);
  });
  it('a hold goes on into the next slot', () => {
    expect(fitStash(cards([]), 'potato_stew', STASH_CAP + 2, true).puts).toEqual([{ slot: 0, qty: STASH_CAP }, { slot: 1, qty: 2 }]);
  });
  it('drinks, raw things and full counters are refused with a reason', () => {
    expect(fitStash(cards([]), 'root_ale', 3).why).toMatch(/tap/);
    expect(fitStash(cards([]), 'turnip', 3).why).toMatch(/cooked/);
    expect(fitStash(cards([0, 1, 2, 3].map((slot) => ({ slot, dish: 'carrot_soup', plates: 1 }))), 'potato_stew', 3).why).toMatch(/Every slot/);
  });
});

describe('slot + bag: dragging', () => {
  const over = (taps: { slot: number; drink: string; mugs: number }[], id: string, have = 5) => dropSlots([0, 1], (picked) => fitTaps(cards(taps), id, have, false, picked));
  it('every slot that takes the item lights up, and it goes into the one it is let go on', () => {
    expect(over([], 'root_ale')).toEqual([0, 1]);
    expect(over([{ slot: 0, drink: 'root_ale', mugs: 3 }], 'root_ale')).toEqual([0, 1]);
    expect(over([{ slot: 0, drink: 'root_ale', mugs: 3 }, { slot: 1, drink: 'root_ale', mugs: 3 }], 'root_ale')).toEqual([0, 1]);
    expect(fitTaps(cards([{ slot: 0, drink: 'root_ale', mugs: 3 }, { slot: 1, drink: 'root_ale', mugs: 3 }]), 'root_ale', 5, false, 1).puts).toEqual([{ slot: 1, qty: 5 }]);
  });
  it('a full slot, another drink and what does not belong here light nothing', () => {
    expect(over([{ slot: 0, drink: 'root_ale', mugs: 12 }, { slot: 1, drink: 'sweetmead', mugs: 1 }], 'root_ale')).toEqual([]);
    expect(over([], 'stone')).toEqual([]);
    expect(over([], 'root_ale', 0)).toEqual([]);
  });
  it('ore goes on the ore side of the forge only', () => {
    expect(dropSlots([0, 1], () => fitForge({ copper_ore: 9 }, 60, 'copper_ore'))).toEqual([0]);
  });
});

describe('slot + bag: forge', () => {
  const n = FORGE.orePerBar;
  it('a tap is the ore of one bar, a hold every bar the ore and the gems pay for', () => {
    expect(fitForge({ copper_ore: 3 * n + 1 }, 100, 'copper_ore').puts).toEqual([{ slot: 0, qty: n }]);
    expect(fitForge({ copper_ore: 3 * n + 1 }, 100, 'copper_ore', true).puts).toEqual([{ slot: 0, qty: 3 * n }]);
    expect(fitForge({ copper_ore: 3 * n }, 2 * FORGE.smelting[0]!.fee, 'copper_ore', true).puts).toEqual([{ slot: 0, qty: 2 * n }]);
  });
  it('too little ore, too few gems, a bar and anything else stay in the bag, with a reason', () => {
    expect(fitForge({ copper_ore: n - 1 }, 100, 'copper_ore').why).toMatch(/You have 2/);
    expect(fitForge({ copper_ore: n }, 0, 'copper_ore').why).toMatch(/gems/);
    expect(fitForge({ copper_bar: 2 }, 100, 'copper_bar').why).toMatch(/bar already/);
    expect(fitForge({ dirt: 9 }, 100, 'dirt').why).toMatch(/Only ore/);
  });
});

it('what fits comes first, in the order of the bag', () => {
  expect(fitsFirst([1, 2, 3, 4], (n) => n % 2 === 0)).toEqual([2, 4, 1, 3]);
});

it('the line after a tap says what went in and what stayed', () => {
  expect(putLine('Root ale', 5, 2, 'on tap')).toBe('5 \u00d7 Root ale on tap. 2 stay in your bag.');
  expect(putLine('Potato stew', 4, 1, 'put out')).toBe('4 \u00d7 Potato stew put out. 1 stays in your bag.');
  expect(putLine('Root ale', 7, 0, 'ageing')).toBe('7 \u00d7 Root ale ageing.');
});
