import { expect, it } from 'vitest';
import { exitDescription } from './runScreens.ts';

it('distinguishes the final mine exit from a descent or a crypt exit', () => {
  expect(exitDescription('mine', 4, 5)).toContain('Depth 4 of 5');
  expect(exitDescription('mine', 5, 5)).toBe('Leave the mine and bring your bag home.');
  expect(exitDescription('crypt', 5, 5)).toBe('Leave the crypt and bring your bag home.');
});
