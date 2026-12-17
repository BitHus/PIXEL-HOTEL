import { expect, it } from 'vitest';
import { pondBaitHint } from './pondBaitHint.ts';

it('counts additional water columns for the first bait-friendly pond', () => {
  expect(pondBaitHint('pond', 6)).toBe('Bait kept. Add 10 more water tiles to use it.');
  expect(pondBaitHint('pond', 15)).toContain('1 more water tile to use it.');
});
