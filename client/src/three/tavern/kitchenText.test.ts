import { describe, expect, it } from 'vitest';
import { dishCollectedText, ingredientHint } from './kitchenText.ts';

describe('dishCollectedText', () => {
  it('one dish reads as one and names the serving hatch', () => {
    expect(dishCollectedText(1, 'Roasted turnip')).toBe('Roasted turnip is in your bag. Tap the serving hatch and put it out for guests.');
  });
  it('more dishes read as many', () => {
    expect(dishCollectedText(3, 'Roasted turnip')).toBe('3 x Roasted turnip are in your bag. Tap the serving hatch and put them out for guests.');
  });
});

describe('ingredientHint', () => {
  it('only names the first shortage, moving on when it is filled', () => {
    const turnip = { id: 'turnip', have: 1, need: 2 } as const;
    const beet = { id: 'beet', have: 0, need: 1 } as const;
    expect(ingredientHint([turnip, beet])).toBe('Turnip seeds at The Seed Barrow.');
    expect(ingredientHint([{ ...turnip, have: 2 }, beet])).toBe('Splice seeds for beet.');
    expect(ingredientHint([{ ...turnip, have: 2 }])).toBeNull();
  });

  it('distinguishes unsold spores, ordinary catches, land conditions and seasonal ingredients', () => {
    expect(ingredientHint([{ id: 'glowcap', have: 0, need: 1 }])).toContain('glowcap spore');
    expect(ingredientHint([{ id: 'pebble_perch', have: 0, need: 1 }])).toContain('pond fishing');
    expect(ingredientHint([{ id: 'glowgill', have: 0, need: 1 }])).toContain('land water, at night');
    expect(ingredientHint([{ id: 'pine_bough', have: 0, need: 1 }])).toContain('Midwinter Lights');
    expect(ingredientHint([{ id: 'wood', have: 0, need: 1 }])).toBeNull();
  });
});
