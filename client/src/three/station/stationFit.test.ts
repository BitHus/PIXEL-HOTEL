import { describe, expect, it } from 'vitest';
import { getDrinkType, tapCards, type Cask } from '@pixel-hotel/shared';
import { fitCasks, fitsFirst, fitTaps } from './stationFit.ts';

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

it('what fits comes first, in the order of the bag', () => {
  expect(fitsFirst([1, 2, 3, 4], (n) => n % 2 === 0)).toEqual([2, 4, 1, 3]);
});
