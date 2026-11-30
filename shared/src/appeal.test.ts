import { describe, expect, it } from 'vitest';
import { tavernAppeal } from './appeal.ts';
import { createNewPlayer } from './newPlayer.ts';
import { guestIntervalMs } from './tavern.ts';
import type { FurnitureItem } from './types.ts';

describe('tavern appeal (section 9)', () => {
  const room = { ...createNewPlayer(undefined, 0).rooms[1]! };
  const item = (typeId: string, uid: number): FurnitureItem => ({ uid, typeId, ownerId: 1, roomId: room.id, x: 0, y: 0, facing: 'down', onItemUid: null });

  it('K1: copies of a type count half of the one before (rounded down at the end), adds the styles, and never exceeds 100', () => {
    expect(tavernAppeal(room, [item('counter', 1)])).toBe(8);
    const banners = [1, 2, 3, 4, 5].map((u) => item('banner', u));
    // 6 + 3 + 1.5 + 0.75 + 0.375 = 11.625
    expect(tavernAppeal(room, banners)).toBe(11);
    expect(tavernAppeal({ ...room, floorStyle: 'wood_planks', wallStyle: 'brick' }, banners)).toBe(19);
    // Mixing types beats copies: two different 6-appeal pieces give 12, two banners 9.
    expect(tavernAppeal(room, [item('banner', 1), item('display_case', 2)])).toBe(12);
    expect(tavernAppeal(room, [item('banner', 1), item('banner', 2)])).toBe(9);
    // The Decorator skill: one more copy counts in full.
    expect(tavernAppeal(room, [item('banner', 1), item('banner', 2)], [], { decorTypeCapPlus: 1 })).toBe(12);
    const lots = ['sign', 'banner', 'display_case', 'shop_rug', 'counter', 'lamp', 'plant', 'heartwood_throne', 'bone_throne', 'kings_banner', 'ember_lamp'].flatMap((t, k) =>
      [0, 1, 2, 3].map((n) => item(t, k * 10 + n)),
    );
    expect(tavernAppeal({ ...room, floorStyle: 'red_carpet', wallStyle: 'plaster' }, lots)).toBe(100);
  });

  it('stalls, shelves and cases still count as decor (S1)', () => {
    // The display case has appeal 6; the table and the shelf have none (as before). Placing them is still fine.
    expect(tavernAppeal(room, [item('display_case', 1)])).toBe(6);
    expect(tavernAppeal(room, [item('stall_table', 1), item('shelf', 2), item('display_case', 3)])).toBe(6);
  });

  it('the guest interval shrinks as appeal rises (the rate stays as in 9t)', () => {
    expect(guestIntervalMs(0)).toBe(45_000);
    expect(guestIntervalMs(100)).toBe(22_500);
    for (let a = 0; a < 100; a += 10) expect(guestIntervalMs(a + 10)).toBeLessThan(guestIntervalMs(a));
  });
});
