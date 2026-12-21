import { describe, expect, it } from 'vitest';
import { CASK_LABEL_COLOR, CASK_LABEL_MAX, caskLabelSpots } from './caskLabels3d.ts';

describe('R21-CELLAR-1a cask labels', () => {
  it('one label per filled slot of a rack in this room, spread along the rack, in the metal of its stage', () => {
    const spots = caskLabelSpots([{ rackUid: 1, slot: 0, tier: 'fresh' }, { rackUid: 1, slot: 2, tier: 'vintage' }, { rackUid: 9, slot: 0, tier: 'aged' }], new Set([1]), 3);
    expect(spots).toHaveLength(2);
    expect(spots[0]!.dx).toBeLessThan(0);
    expect(spots[1]!.dx).toBeGreaterThan(0);
    expect(spots.map((s) => s.color)).toEqual(['cream', 'silver']);
    expect(new Set(Object.values(CASK_LABEL_COLOR)).size).toBe(4);
    const many = Array.from({ length: 40 }, (_, i) => ({ rackUid: 1, slot: i, tier: 'aged' as const }));
    expect(caskLabelSpots(many, new Set([1]), 3)).toHaveLength(CASK_LABEL_MAX);
  });
});