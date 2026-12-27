import { expect, it } from 'vitest';
import { RollKey } from './rollKey.ts';

it('a fresh Space presses the card, one still held from a roll does not', () => {
  const k = new RollKey();
  expect(k.down(true, false, true)).toBe('roll');
  expect(k.down(true, true, true)).toBe('eat');
  expect(k.down(true, true, false)).toBe('eat'); // the card opened under the held key
  expect(k.up()).toBe(true);
  expect(k.down(true, false, false)).toBe('pass');
  expect(k.up()).toBe(false);
});
