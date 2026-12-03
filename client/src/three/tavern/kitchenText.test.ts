import { describe, expect, it } from 'vitest';
import { dishCollectedText } from './kitchenText.ts';

describe('dishCollectedText', () => {
  it('one dish reads as one and names the serving hatch', () => {
    expect(dishCollectedText(1, 'Roasted turnip')).toBe('Roasted turnip is in your bag. Tap the serving hatch and put it out for guests.');
  });
  it('more dishes read as many', () => {
    expect(dishCollectedText(3, 'Roasted turnip')).toBe('3 x Roasted turnip are in your bag. Tap the serving hatch and put them out for guests.');
  });
});
