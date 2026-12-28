import { expect, it } from 'vitest';
import { KEEPER_LINES, keeperLine, keeperReply, lighthouseLine } from './beachKeeper.ts';

it('keeper lines cycle through all of them, start a day later one on, and name him', () => {
  const seen = new Set(KEEPER_LINES.map((_, n) => keeperLine(n, 3)));
  expect(seen.size).toBe(KEEPER_LINES.length);
  expect(keeperLine(0, 1)).toBe(keeperLine(1, 0));
  expect(keeperLine(-1, 0)).toMatch(/^Hobb: /);
  expect(lighthouseLine(true)).not.toBe(lighthouseLine(false));
});

it('first says what matters at this step of the storm bottle, however often you spoke before, and comes back to it', () => {
  expect(keeperReply('lighthouse', 0, 9, 1)).toContain('light her');
  expect(keeperReply('lighthouse', 1, 9, 1)).toBe(keeperLine(9, 1));
  expect(keeperReply('lighthouse', 3, 11, 1)).toBe(keeperReply('lighthouse', 0, 0, 0));
  expect(new Set((['shore', 'lighthouse', 'nella'] as const).map((s) => keeperReply(s, 0, 0, 0))).size).toBe(3);
  expect(keeperReply('done', 0, 2, 1)).toBe(keeperLine(2, 1));
});
