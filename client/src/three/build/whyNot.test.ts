import { createRoom, doorZoneRect, getFurnitureType, planGhost, startNewPlacing, type FurnitureItem } from '@pixel-hotel/shared';
import { describe, expect, it } from 'vitest';
import { whyNot } from './whyNot.ts';

const rackType = getFurnitureType('keg_rack');
const rack = (uid: number, x: number): FurnitureItem => ({ uid, typeId: 'keg_rack', ownerId: 1, roomId: 1, x, y: 96, facing: 'down', onItemUid: null });

describe('why the ghost is red', () => {
  it('names the keg rack limit of this cellar, and the bigger one only when there is one', () => {
    const racks = [rack(1, 96), rack(2, 192)];
    const cellar = createRoom(1, 'cellar', 1, 1);
    const plan = planGhost(cellar, racks, startNewPlacing('keg_rack', { x: 160, y: 200 }, null));
    expect(plan.ok).toBe(false);
    expect(whyNot(cellar, racks, rackType, plan, null)).toBe('This cellar holds 2 keg racks. Upgrade it to hold 3.');
    expect(whyNot(cellar, racks, rackType, plan, 2)).not.toMatch(/holds/); // moving one of the two is no third rack
    const top = { ...cellar, level: 3 as const };
    expect(whyNot(top, [...racks, rack(3, 288)], rackType, plan, null)).toBe('This cellar holds 3 keg racks.');
  });

  it('names the door mat', () => {
    const room = createRoom(1, 'hotel', 1, 1, 'square');
    const zone = doorZoneRect(room);
    const plan = planGhost(room, [], startNewPlacing('bar_stool', { x: zone.x + 16, y: zone.y + 16 }, null));
    expect(whyNot(room, [], getFurnitureType('bar_stool'), plan, null)).toBe('Keep the door mat free.');
  });
});
