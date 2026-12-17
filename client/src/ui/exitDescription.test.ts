import { expect, it } from 'vitest';
import { exitDescription, mineLossText, sealedLine } from './runScreens.ts';

it('distinguishes the final mine exit from a descent or a crypt exit', () => {
  expect(exitDescription('mine', 4, 5)).toContain('Depth 4 of 5');
  expect(exitDescription('mine', 5, 5)).toBe('Leave the mine and bring your bag home.');
  expect(exitDescription('crypt', 5, 5)).toBe('Leave the crypt and bring your bag home.');
});

it('reports actual ore losses after rounding instead of promising a fixed fraction', () => {
  expect(mineLossText({ gold: 0, gems: 0, slots: [] })).toBe('You kept everything in your bag.');
  const iron = { kind: 'material', id: 'iron_ore', qty: 1 } as const;
  expect(mineLossText({ gold: 0, gems: 0, slots: [iron] })).toBe('1 item lost or left behind.');
  expect(mineLossText({ gold: 0, gems: 0, slots: [iron, { kind: 'material', id: 'coal', qty: 2 }] })).toBe('3 items lost or left behind.');
});

it('C5 rune gate: the sealed stairs say how many keys are missing and that leaving stays open', () => {
  expect(sealedLine(1, 3)).toBe('The stairs down are sealed. Find 2 more rune keys (1 of 3). Leaving is always open.');
  expect(sealedLine(2, 3)).toContain('Find 1 more rune key (2 of 3)');
});
