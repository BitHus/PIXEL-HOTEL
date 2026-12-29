import { describe, expect, it } from 'vitest';
import { FIXED_FOOD_TYPES, FOOD_TYPES, getFoodType, getMaterialType, CROP_TYPES } from './materials.ts';
import { SLOT_FAMILIES, SLOT_TEMPLATES, expandSlotFoods, menuFamilyOf, slotChoices, slotDishName, slotDishValue, slotOfDish, slotShadowed } from './slotRecipes.ts';
import { SLOT_VALUE_SHARE } from './config.ts';
import { canCookWith } from './cooking.ts';
import { recipeTastes } from './recipeKnown.ts';

describe('free-slot recipes (TC 7)', () => {
  const slotFoods = expandSlotFoods();
  it('layers the chosen ingredient on the recipe without changing the family or doubling a taste', () => {
    expect(recipeTastes('root_pot_carrot')).toEqual(['hearty', 'sweet']);
    expect(recipeTastes('root_pot_leek')).toEqual(['hearty', 'fresh']);
    expect(recipeTastes('root_pot')).toEqual(['hearty']);
    expect(recipeTastes('root_roast_leek')).toEqual(['smoky', 'fresh']);
    expect(recipeTastes('fruit_glaze_pepper')).toEqual(['sweet', 'smoky']);
    expect(recipeTastes('fish_pie_mudfin')).toEqual(['salty']);
    expect(recipeTastes('fish_pie_pond_loach')).toEqual(['salty', 'fresh']);
    expect(recipeTastes('fish_pie_silver_dace')).toEqual(['salty', 'smoky']);
    expect(recipeTastes('root_ale_vintage')).toEqual(['hearty']);
    expect(recipeTastes('fish_pie_unknown')).toEqual([]);
  });
  it('expands every template x member into one normal dish with a unique id and name', () => {
    const n = SLOT_TEMPLATES.reduce((a, t) => a + SLOT_FAMILIES.find((f) => f.id === t.family)!.members.length, 0);
    expect(slotFoods).toHaveLength(n);
    expect(new Set(FOOD_TYPES.map((f) => f.id)).size).toBe(FOOD_TYPES.length);
    expect(new Set(FOOD_TYPES.map((f) => f.name)).size).toBe(FOOD_TYPES.length);
    expect(FOOD_TYPES.slice(0, FIXED_FOOD_TYPES.length)).toEqual(FIXED_FOOD_TYPES);
  });
  it('every variant is a complete recipe and a material', () => {
    for (const f of slotFoods) {
      expect(f.baseValue).toBeGreaterThan(0);
      expect(f.cookMs).toBeGreaterThan(0);
      expect(f.icon.colors.length).toBeGreaterThanOrEqual(2);
      expect(getMaterialType(f.id).group).toBe('food');
      expect(getFoodType(f.id).id).toBe(f.id);
    }
  });
  it('names the dish after the chosen item', () => {
    expect(getFoodType('root_pot_beet').name).toBe('Pot of beet');
    expect(getFoodType('fruit_glaze_berry').name).toBe('Glazed bramble berry');
    expect(getFoodType('fish_pie_mudfin').name).toBe('Mudfin pie');
  });
  it('value = base + floor(share x extra item value); the cheapest member pays the base', () => {
    const t = SLOT_TEMPLATES.find((x) => x.id === 'root_pot')!;
    expect(slotDishValue(t, 'turnip')).toBe(t.baseValue);
    expect(slotDishValue(t, 'carrot')).toBe(t.baseValue + Math.floor(SLOT_VALUE_SHARE * (22 - 10)));
    for (const tpl of SLOT_TEMPLATES) {
      const fam = SLOT_FAMILIES.find((f) => f.id === tpl.family)!;
      for (const m of fam.members) expect(slotDishValue(tpl, m)).toBeGreaterThanOrEqual(tpl.baseValue);
    }
  });
  it('strictly increases with ingredient value and treats equally valuable ingredients alike', () => {
    for (const t of SLOT_TEMPLATES) {
      const members = SLOT_FAMILIES.find(f => f.id === t.family)!.members;
      for (const a of members) for (const b of members) {
        const value = (id: string) => getMaterialType(id as Parameters<typeof getMaterialType>[0]).baseValue;
        expect(Math.sign(slotDishValue(t, a) - slotDishValue(t, b))).toBe(Math.sign(value(a) - value(b)));
      }
    }
  });
  it('no variant is worth more than the best fixed dish', () => {
    const best = Math.max(...FIXED_FOOD_TYPES.map((f) => f.baseValue));
    for (const f of slotFoods) expect(f.baseValue).toBeLessThanOrEqual(best);
  });
  it('inputs name only real crops or fish', () => {
    for (const f of slotFoods) for (const id of Object.keys(f.inputs)) expect(getMaterialType(id as never)).toBeTruthy();
  });
  it('slotOfDish and menuFamilyOf group the variants of one template', () => {
    expect(slotOfDish('root_pot_carrot')!.member).toBe('carrot');
    expect(slotOfDish('roasted_turnip')).toBeNull();
    expect(menuFamilyOf('root_pot_carrot')).toBe(menuFamilyOf('root_pot_beet'));
    expect(menuFamilyOf('potato_stew')).toBe('potato_stew');
    expect(slotDishName(SLOT_TEMPLATES[0]!, 'honey_root')).toBe('Pot of honey root');
  });
  it('slotChoices lists what the bag can fill, best first, and a variant cooks from its item', () => {
    const t = SLOT_TEMPLATES.find((x) => x.id === 'root_pot')!;
    expect(slotChoices({ turnip: 2, carrot: 5, beet: 1 }, t)).toEqual(['carrot', 'turnip']);
    const pie = SLOT_TEMPLATES.find((x) => x.id === 'fish_pie')!;
    expect(slotChoices({ mudfin: 1 }, pie)).toEqual([]);
    expect(slotChoices({ mudfin: 1, potato: 1 }, pie)).toEqual(['mudfin']);
    expect(canCookWith({ mudfin: 1, potato: 1 }, getFoodType('fish_pie_mudfin'))).toBe(true);
    expect(canCookWith({ mudfin: 1 }, getFoodType('fish_pie_mudfin'))).toBe(false);
  });
  it('plain variants (no splice-only input) average no more than the plain fixed dishes, so the balance hours model stays valid (OWNER OPEN)', () => {
    const plain = (f: { inputs: Partial<Record<string, number>> }) => Object.keys(f.inputs).every((id) => !CROP_TYPES.some((c) => c.id === id && c.spliceOnly));
    const avg = (xs: { baseValue: number }[]) => xs.reduce((a, f) => a + f.baseValue, 0) / xs.length;
    expect(avg(slotFoods.filter(plain))).toBeLessThanOrEqual(avg(FIXED_FOOD_TYPES.filter(plain)));
  });
  it('a spliced (splice-only) crop reaches the menu through a root slot', () => {
    expect(CROP_TYPES.find((c) => c.id === 'honey_root')!.spliceOnly).toBe(true);
    expect(FOOD_TYPES.some((f) => f.id === 'root_roast_honey_root')).toBe(true);
  });
  it('RUN 3D-5 #16: a variant with exactly the inputs of a fixed dish is shadowed (Baked turnip vs Roasted turnip), the rest are not', () => {
    expect(getFoodType('root_roast_turnip').name).toBe('Baked turnip');
    expect(slotShadowed('root_roast_turnip')).toBe(true);
    expect(slotShadowed('roasted_turnip')).toBe(false);
    expect(slotShadowed('root_roast_potato')).toBe(false);
    expect(slotShadowed('root_roast_honey_root')).toBe(false);
    // Every shadowed variant really has a fixed twin with the same inputs, and it stays a valid dish.
    const key = (i: Record<string, number | undefined>): string => JSON.stringify(Object.entries(i).sort());
    for (const f of slotFoods.filter((x) => slotShadowed(x.id))) {
      expect(FIXED_FOOD_TYPES.some((d) => key(d.inputs) === key(f.inputs)), f.id).toBe(true);
      expect(getFoodType(f.id).id).toBe(f.id);
    }
  });
});
