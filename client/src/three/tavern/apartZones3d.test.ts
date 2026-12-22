import { describe, expect, it } from 'vitest';
import { createRoom } from '@pixel-hotel/shared';
import { apartZoneAt } from './apartZones3d.ts';

describe('KITCHEN APART: the indoor sound zones of an apart tavern', () => {
  it('hears the brewhouse, the kitchen and the hall by where the avatar stands', () => {
    const room = { ...createRoom(2, 'shop', 1, 1, 'square_shop'), planV: 1 as const }; // the kept brewhouse wing
    expect(apartZoneAt(room, 1.5, 2.5)).toBe('brewhouse');
    expect(apartZoneAt(room, 3.5, 5.5)).toBe('brewhouse'); // in its gate
    expect(apartZoneAt(room, 12.5, 1.5)).toBe('kitchen');
    expect(apartZoneAt(room, 10.5, 5.5)).toBe('kitchen'); // at the pass
    expect(apartZoneAt(room, 7.5, 9.5)).toBeNull();
    // TAVERN 22 DEC (planV 3): no wing; the barrel's corner of the hall sounds like the brewhouse.
    const fresh = createRoom(2, 'shop', 1, 1, 'square_shop');
    expect(apartZoneAt(fresh, 0.5, 7.5)).toBe('brewhouse');
    expect(apartZoneAt(fresh, 12.5, 1.5)).toBe('kitchen');
    expect(apartZoneAt(fresh, 7.5, 9.5)).toBeNull();
  });

  it('an open-annex tavern or another room is the hall (null)', () => {
    const open = { ...createRoom(2, 'shop', 1, 1, 'long') };
    expect(apartZoneAt(open, 1.5, 1.5)).toBeNull();
    expect(apartZoneAt(createRoom(1, 'hotel', 1, 1), 1.5, 1.5)).toBeNull();
  });
});
