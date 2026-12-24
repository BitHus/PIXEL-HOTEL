import { expect, it } from 'vitest';
import { KEEPER_LINES, keeperLine, lighthouseLine } from './beachKeeper.ts';

it('keeper lines cycle through all of them, start a day later one on, and name him', () => {
  const seen = new Set(KEEPER_LINES.map((_, n) => keeperLine(n, 3)));
  expect(seen.size).toBe(KEEPER_LINES.length);
  expect(keeperLine(0, 1)).toBe(keeperLine(1, 0));
  expect(keeperLine(-1, 0)).toMatch(/^Hobb: /);
  expect(lighthouseLine(true)).not.toBe(lighthouseLine(false));
});
