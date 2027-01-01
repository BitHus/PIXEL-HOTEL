import { describe, expect, it } from 'vitest';
import { createNewPlayer, DEFAULT_NEW_PLAYER } from './newPlayer.ts';
import { kitchenZone } from './kitchen.ts';
import { planGhost } from './placing.ts';
import { seatStartSpot } from './seatStart.ts';
import { getFurnitureType } from './furniture.ts';
import { isTable, tavernSeats } from './tavern.ts';
import type { FurnitureItem } from './types.ts';

describe('the start spot of a new chair', () => {
  const state = createNewPlayer(DEFAULT_NEW_PLAYER, 0);
  const room = state.rooms.find((r) => r.id === state.tavern.roomId)!;
  const kitchen = kitchenZone(room)!;
  const middle = { x: kitchen.x + kitchen.w / 2, y: kitchen.y + kitchen.h / 2 };

  it('asked for in the kitchen it starts by a table, where a guest can sit', () => {
    const s = seatStartSpot(room, state.items, 'chair', middle)!;
    expect(s).not.toBeNull();
    const plan = planGhost(room, state.items, s);
    expect(plan.ok).toBe(true);
    const chair: FurnitureItem = { uid: -1, ownerId: 0, typeId: 'chair', x: plan.x, y: plan.y, facing: plan.facing, roomId: room.id, onItemUid: null };
    expect(tavernSeats([...state.items, chair], room.id, kitchen).some((t) => t.uid === -1)).toBe(true);
  });

  it('leaves other pieces, and a tavern with no table, where they start', () => {
    expect(seatStartSpot(room, state.items, 'lamp', middle)).toBeNull();
    expect(seatStartSpot(room, state.items.filter((i) => !isTable(getFurnitureType(i.typeId))), 'chair', middle)).toBeNull();
  });
});
