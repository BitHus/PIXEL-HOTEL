import { expect, it } from 'vitest';
import { fishPrice } from '@pixel-hotel/shared';
import { fishWorth } from './fishWorth.ts';
import { itemFacts } from './itemLinks.ts';

it('the bag and the card show what the fishmonger pays, never the base value', () => {
  expect(itemFacts('mudfin').value).toBeNull();
  expect(itemFacts('stormwhisker').value).toBeNull();
  expect(fishWorth('mudfin', { materials: { mudfin: 4 } })).toBe(`sells for ${fishPrice('mudfin', 'medium')} gems`);
  expect(fishWorth('mudfin', { materials: { mudfin: 1 }, fishSizes: { mudfin: { small: 1, large: 0, huge: 0 } } })).toBe('sells for 1 gem');
  expect(fishWorth('mudfin')).toBe('sells for 1 to 5 gems');
  expect(fishWorth('wood')).toBeNull();
});
