import { describe, expect, it } from 'vitest';
import type { ShowcaseView } from '@pixel-hotel/shared';
import { fitTank, tankLine } from './tankBag3d.ts';

const fish = { id: 'mudfin', name: 'Mudfin', rank: 'common', size: 'small' } as const;

describe('your own fish: the bag at the tank', () => {
  it('a tap goes in the spot you chose, else the first free one; a hold fills what your fish can fill', () => {
    expect(fitTank([fish, null, null], 5).puts).toEqual([{ slot: 1, qty: 1 }]);
    expect(fitTank([fish, null, null], 5, false, 2).puts).toEqual([{ slot: 2, qty: 1 }]);
    expect(fitTank([null, null, null], 2, true).puts.map((p) => p.slot)).toEqual([0, 1]);
  });
  it('full, or none left: nothing moves and one line says why', () => {
    expect(fitTank([fish], 3).why).toContain('full');
    expect(fitTank([null], 0).why).toContain('None left');
  });
  it('the line says who swims there now', () => {
    const v = { slots: [null, null], swim: [{ id: 'mudfin', cm: 14, rank: 'common', size: 0.4 }] } as unknown as ShowcaseView;
    expect(tankLine(v, 'stripe_pike')).toContain('Your best catches');
    expect(tankLine(v, 'mudfin')).toContain('Fish of the week');
    expect(tankLine({ ...v, slots: [fish, null] }, 'mudfin')).toContain('take it out');
  });
});
