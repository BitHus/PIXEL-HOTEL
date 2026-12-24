import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RECIPE_PAGES, setRecipesOn, slotShadowed, START_RECIPES } from '@pixel-hotel/shared';
import { bookIngredients, bookPage, bookPages, makesWith, pageDetail, pageSource, valueWords } from './recipeBookModel.ts';

const who = (materials: Record<string, number>, ...extra: string[]) => ({ materials, recipes: [...START_RECIPES, ...extra], skills: undefined }) as never;

beforeEach(() => setRecipesOn(true));
afterEach(() => setRecipesOn());

describe('the recipe book', () => {
  it('shows only known pages, what can be made now first', () => {
    expect(bookPages(who({}), false).map((p) => p.id)).toEqual(['roasted_turnip', 'potato_stew', 'root_roast']);
    expect(bookPages(who({ beet: 1 }), false)[0]).toMatchObject({ id: 'root_roast', ready: true });
    expect(bookPages(who({}), true).map((p) => p.id)).toEqual(['root_ale']);
  });

  it('searches by an ingredient from the bag, open slots included', () => {
    const me = who({ leek: 3, stone: 9 }, 'leek_broth');
    expect(bookIngredients(me, false)).toEqual(['leek']);
    expect(bookPages(me, false, 'leek' as never).map((p) => p.id).sort()).toEqual(['leek_broth', 'root_roast']);
  });

  it('gives an open slot one page with its value range', () => {
    const range = (id: string) => valueWords(bookPage(id, {}).value);
    expect([range('root_pot'), range('fish_pie'), range('fruit_glaze')]).toEqual(['24 to 51', '24 to 43', '36 to 53']);
    expect(valueWords(bookPage('potato_stew', {}).value)).not.toContain('to');
  });

  it('lists what the bag holds for the open slot and what each makes', () => {
    const d = pageDetail('fish_pie', who({ pebble_perch: 1, copper_trout: 2 }, 'fish_pie'));
    expect(d.open!.choices.map((c) => c.dish)).toEqual(['fish_pie_copper_trout', 'fish_pie_pebble_perch']);
    expect(d.ready).toBe(false); // no potato
    expect(d.inputs).toEqual([{ id: 'potato', need: 1, have: 0 }]);
    // A turnip in Roast roots IS the roasted turnip: the choice leads to the dish the stove has.
    const roast = pageDetail('root_roast', who({ turnip: 2 })).open!.choices[0]!;
    expect(roast.dish).toBe('roasted_turnip');
    expect(slotShadowed(roast.dish)).toBe(false);
  });

  it('answers what can I make with this, or points the way', () => {
    expect(makesWith('leek', who({}))!.pages.map((p) => p.id)).toEqual(['root_roast']);
    const mint = makesWith('river_mint', who({}))!;
    expect(mint.pages).toEqual([]);
    expect(mint.hint).toBeTruthy();
    expect(makesWith('stone', who({}))).toBeNull();
  });

  it('draws every page of the game and says where it is from', () => {
    for (const p of RECIPE_PAGES) {
      const d = pageDetail(p.id, who({}, p.id));
      expect(d.name, p.id).toBeTruthy();
      expect(Number.isFinite(d.value[0]) && d.ms > 0, p.id).toBe(true);
      expect(pageSource(p), p.id).not.toContain('undefined');
    }
  });
});
