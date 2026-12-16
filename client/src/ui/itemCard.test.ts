import { expect, it } from 'vitest';
import { anyItemIconUrl } from './itemCard.ts';
import { useFamilyIcons } from './itemIcon.ts';

it('resolves clothing, tools and the potion through their canonical item icons', () => {
  const ids = ['plumed_beret', 'lute', 'bucket', 'watering_can', 'steel_pickaxe', 'health_potion'];
  useFamilyIcons(new Map(ids.map(id => [id, `icons/${id}.png`])));
  for (const id of ids) expect(anyItemIconUrl(id)).toBe(`icons/${id}.png`);
});
