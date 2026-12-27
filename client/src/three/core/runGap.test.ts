import { expect, it } from 'vitest';
import { RunGap } from './runGap.ts';

it('the time away is no run time; a slow frame is, up to the cap', () => {
  const g = new RunGap(500);
  expect(g.next(1000, 16)).toBe(16);
  expect(g.next(1200, 100)).toBe(200);
  g.back(60_000);
  expect(g.next(60_016, 100)).toBe(16);
  expect(g.next(70_000, 100)).toBe(500);
  g.reset();
  g.back(80_000);
  expect(g.next(90_000, 16)).toBe(16);
});
