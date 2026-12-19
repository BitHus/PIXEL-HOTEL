import { expect, it } from 'vitest';
import { anyItemIconUrl } from './itemCard.ts';
import { useFamilyIcons } from './itemIcon.ts';

it('resolves clothing, tools and the potion through their canonical item icons', () => {
  const ids = ['plumed_beret', 'lute', 'bucket', 'watering_can', 'steel_pickaxe', 'health_potion'];
  useFamilyIcons(new Map(ids.map(id => [id, `icons/${id}.png`])));
  for (const id of ids) expect(anyItemIconUrl(id)).toBe(`icons/${id}.png`);
});

it('gives the three mine gear clothes one effect line and other items none', async () => {
  const { mineGearLine } = await import('./itemCard.ts');
  expect(mineGearLine('glowcap_helm')).toMatch(/rare blocks glint/);
  expect(mineGearLine('padded_mine_coat')).toMatch(/hurt 1 less/);
  expect(mineGearLine('surefoot_boots')).toMatch(/0\.3 s longer/);
  expect(mineGearLine('plumed_beret')).toBeNull();
});
