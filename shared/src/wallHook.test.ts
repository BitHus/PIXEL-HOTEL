import { describe, expect, it } from 'vitest';
import { cancelPlacing, confirmPlacing, planGhost, startMovePlacing, startNewPlacing, type PlacingSession } from './placing.ts';
import { createRoom } from './room.ts';
import type { FurnitureItem } from './types.ts';

const shop = { ...createRoom(1, 'shop', 1, 1, 'square_shop'), planV: 1 as const }; // the kept brewhouse wing
const owner = { ownerId: 1, newUid: () => 3 };
const shelf: FurnitureItem = { uid: 1, typeId: 'shelf', ownerId: 1, roomId: 1, x: 64, y: 32, facing: 'down', onItemUid: null };
// Curtains can also hang over windows. Keep the tests independent of the window pattern.
const fresh = startNewPlacing('window_curtains', { x: 64, y: -32 }, null);
const side = (wall: 'left' | 'right' | 'front', x: number, y: number): PlacingSession =>
  ({ ...fresh, side: wall, center: { x, y }, mid: 32 });

describe('new tavern wall hooks', () => {
  const cases: [string, PlacingSession, FurnitureItem][] = [
    ['back', fresh, shelf],
    ['front', side('front', 96, shop.h), { ...shelf, x: 96, y: shop.h }],
    ['left', side('left', 0, 416), { ...shelf, x: 32, y: 416 }],
    ['right', side('right', shop.w, 416), { ...shelf, x: shop.w - 32, y: 416 }],
  ];
  it.each(cases)('rejects a new hook behind a cabinet on the %s wall in preview and on Place', (_, session, cabinet) => {
    expect(planGhost(shop, [], session).ok).toBe(true);
    expect(planGhost(shop, [cabinet], session).ok).toBe(false);
    expect(confirmPlacing(shop, [cabinet], session, owner)).toBeNull();
    expect(confirmPlacing(shop, [], session, owner)).not.toBeNull();
  });

  it.each(cases)('keeps an old pixel hook on the %s wall when snap changes', (_, session, cabinet) => {
    const { x, y } = session.center;
    const alongX = !session.side || session.side === 'front';
    const precise = {
      ...session,
      center: { x: alongX ? x + 1 : x, y: !session.side ? -31.5 : alongX ? y : y + 1 },
      ...(session.side ? { mid: 31.5 } : {}),
    };
    const wall = confirmPlacing(shop, [], precise, owner, false)![0]!;
    const items = [wall, cabinet];
    const moving = startMovePlacing(wall);
    for (const snap of [true, 'grid'] as const) {
      expect(planGhost(shop, items, moving, snap).ok).toBe(true);
      expect(confirmPlacing(shop, items, moving, owner, snap)).toEqual(items);
      const moved = { ...moving, center: session.center };
      expect(confirmPlacing(shop, items, moved, owner, snap)).toBeNull();
      expect(cancelPlacing(items, moved)).toEqual(items);
    }
  });

  it('keeps an inventory decoration in the bag and checks tall pieces without a usable top', () => {
    const bag = { ...shelf, uid: 2, typeId: fresh.typeId, roomId: null };
    const items = [{ ...shelf, typeId: 'pot_belly_stove' }, bag];
    expect(confirmPlacing(shop, items, { ...fresh, uid: 2 }, owner)).toBeNull();
    expect(bag.roomId).toBeNull();
  });

  it('allows low furniture, a free wall edge, a gap to the wall and a cabinet in another room', () => {
    for (const piece of [{ ...shelf, typeId: 'barrel' }, { ...shelf, x: 128 }, { ...shelf, y: 64 }, { ...shelf, roomId: 2 }]) {
      expect(planGhost(shop, [piece], fresh).ok).toBe(true);
    }
    expect(planGhost(shop, [{ ...shelf, x: 124 }], fresh).ok).toBe(false);
  });

  it('preserves the original hook and permits moving out but refuses a different covered hook', () => {
    const wall = confirmPlacing(shop, [], fresh, owner)![0]!;
    const items = [wall, shelf];
    const moving = startMovePlacing(wall);
    expect(planGhost(shop, items, moving).ok).toBe(true);
    const blocked = { ...moving, center: { x: 80, y: moving.center.y } };
    expect(confirmPlacing(shop, items, blocked, owner)).toBeNull();
    expect(cancelPlacing(items, blocked)).toEqual(items);
    expect(planGhost(shop, items, { ...moving, center: { x: 128, y: moving.center.y } }).ok).toBe(true);
  });
});
