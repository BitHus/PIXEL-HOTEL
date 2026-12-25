import { describe, expect, it } from 'vitest';
import type { Plant } from '@pixel-hotel/shared';
import { ripeTagText } from './ripeTag.ts';

const plant = (over: Partial<Plant> = {}): Plant => ({ seed: 'dirt_seed', plantedAt: 0, readyAt: 1000, ...over }) as Plant;

describe('ripeTagText', () => {
  it('shows nothing for an unripe plant', () => {
    expect(ripeTagText(plant(), 500)).toBeNull();
  });
  it('shows a count for a ripe plant', () => {
    expect(ripeTagText(plant(), 1000)).toMatch(/^(x\d+|\d+ to \d+)$/);
  });
  it('shows nothing for a spliced plant', () => {
    expect(ripeTagText(plant({ with: 'stone_seed' } as Partial<Plant>), 2000)).toBeNull();
  });
});
