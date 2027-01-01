import { baitOffers, SHOP_BAITS } from '@pixel-hotel/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { bagBait, baitReturned, lastBaitText, refreshBagBait, setBagBait } from './bagBait.ts';

const TURNIP = { roasted_turnip: 1 } as const;

describe('bait kept: the last portion comes back with its choice', () => {
  beforeEach(() => {
    refreshBagBait(TURNIP);
    const o = baitOffers(TURNIP)[0]!;
    setBagBait({ dish: o.dish, family: o.family });
    expect(bagBait()?.dish).toBe('roasted_turnip');
  });
  it('the next cast uses it again', () => {
    const picked = bagBait();
    expect(refreshBagBait({})).toBeUndefined(); // on the hook: the bag is empty
    baitReturned('roasted_turnip');
    expect(bagBait()).toEqual(picked);
    expect(refreshBagBait(TURNIP)).toEqual(picked);
  });
  it('choosing no bait meanwhile stays chosen, and another dish picks nothing', () => {
    refreshBagBait({});
    baitReturned('mushroom_soup');
    expect(bagBait()).toBeUndefined();
    refreshBagBait(TURNIP);
    setBagBait({ dish: 'roasted_turnip', family: baitOffers(TURNIP)[0]!.family });
    refreshBagBait({});
    setBagBait(null);
    baitReturned('roasted_turnip');
    expect(bagBait()).toBeUndefined();
  });
  it('a dish that ran out and is cooked again is not picked by itself', () => {
    refreshBagBait({});
    expect(refreshBagBait(TURNIP)).toBeUndefined();
  });
});

it('the last portion is told by its own name, dish or shop bait', () => {
  expect(lastBaitText('roasted_turnip')).toBe('Your last Roasted turnip is on the hook.');
  for (const b of SHOP_BAITS) expect(lastBaitText(b.id)).toContain(b.name);
});
