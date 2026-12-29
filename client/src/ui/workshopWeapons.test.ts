import { getHandWeapon } from '@pixel-hotel/shared';
import { expect, it } from 'vitest';
import { weaponRowKey } from './workshopPanel.ts';

it('a weapon row is drawn again only when something on it changed', () => {
  const w = getHandWeapon('boar_spear')!;
  const at = (gear: Parameters<typeof weaponRowKey>[1]['gear'], materials: Parameters<typeof weaponRowKey>[1]['materials'] = {}): string => weaponRowKey(w, { gear, materials });
  const rich = Object.fromEntries(Object.keys(w.cost).map((id) => [id, 50]));
  const start = at(['copper_sword']);
  expect(at(['copper_sword', 'copper_axe'], { turnip: 3 })).toBe(start); // nothing of it on the row
  const [first] = Object.keys(w.cost);
  expect(at(['copper_sword'], { [first!]: 1 })).not.toBe(start);
  expect(at([], rich)).not.toBe(at(['copper_sword'], rich));
  expect(at(['copper_sword', 'boar_spear'], rich)).toBe(at(['iron_sword', 'boar_spear']));
  expect(at(['copper_sword', 'boar_spear'], rich)).not.toBe(at(['copper_sword'], rich));
});
