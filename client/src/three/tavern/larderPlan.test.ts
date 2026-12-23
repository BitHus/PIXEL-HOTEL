import { describe, expect, it } from 'vitest';
import { createRoom, kitchenZone } from '@pixel-hotel/shared';
import { larderUse, shelfCrops } from './larderPlan.ts';

describe('larderUse', () => {
  const tavern = createRoom(2, 'shop', 1, 1, 'square_shop');
  const cellar = createRoom(5, 'cellar', 1, 1, 'cellar_room');
  const z = kitchenZone(tavern)!;
  it('pantry and sink work anywhere, a crate only in the kitchen and the cellar', () => {
    expect(larderUse({ typeId: 'pantry', x: 0, y: 0 }, tavern)).toBe('store');
    expect(larderUse({ typeId: 'sink', x: 0, y: 0 }, tavern)).toBe('wash');
    expect(larderUse({ typeId: 'crate', x: z.x + 48, y: z.y + 64 }, tavern)).toBe('store');
    expect(larderUse({ typeId: 'crate', x: 48, y: tavern.h - 32 }, tavern)).toBeNull();
    expect(larderUse({ typeId: 'barrel', x: 48, y: 64 }, cellar)).toBe('store');
    expect(larderUse({ typeId: 'chair', x: 48, y: 64 }, cellar)).toBeNull();
  });
});

describe('shelfCrops', () => {
  it('lists owned crops, most first, and nothing else from the bag', () => {
    expect(shelfCrops({ potato: 3, carrot: 9, wood: 40, turnip: 3, onion: 0 })).toEqual(['carrot', 'turnip', 'potato']);
    expect(shelfCrops({})).toEqual([]);
  });
});
