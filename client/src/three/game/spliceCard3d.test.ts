import { describe, expect, it } from 'vitest';
import { discoveryText, missingText } from './spliceCard3d.ts';

it('the pair to try names the seeds you still need, and nothing when you hold both', () => {
  expect(missingText([])).toBe('');
  expect(missingText(['beet_seed'])).toMatch(/^You still need: \S/);
  expect(missingText(['beet_seed', 'potato_seed'])).toContain(' and ');
});

describe('the discovery card says what you really got', () => {
  it('only blocks: names the block, never claims a seed, says how to get one', () => {
    const d = discoveryText({ result: 'stone_bricks_seed', seeds: 0, item: 'stone_bricks', qty: 3 });
    expect(d.id).toBe('stone_bricks');
    expect(d.got).toBe('You got 3 blocks, no seed yet.');
    expect(d.how).toContain('chance');
  });
  it('blocks and the seed: names the seed and both', () => {
    const d = discoveryText({ result: 'stone_bricks_seed', seeds: 1, item: 'stone_bricks', qty: 2 });
    expect(d.id).toBe('stone_bricks_seed');
    expect(d.got).toBe('You got 1 seed and 2 blocks.');
    expect(d.how).toBeNull();
  });
  it('a crop mix: one seed, with or without a parent bonus', () => {
    expect(discoveryText({ result: 'beet_seed', seeds: 1, item: null, qty: 0 }).got).toBe('You got 1 seed.');
    expect(discoveryText({ result: 'beet_seed', seeds: 1, item: 'turnip', qty: 1 }).got).toBe('You got 1 seed and 1 turnip.');
  });
});
