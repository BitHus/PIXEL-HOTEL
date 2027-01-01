import { describe, expect, it } from 'vitest';
import { createNewPlayer, DEFAULT_NEW_PLAYER } from './newPlayer.ts';
import { kitchenZone } from './kitchen.ts';
import { planGhost, startNewPlacing } from './placing.ts';
import { seatStartSpot } from './seatStart.ts';
import { getFurnitureType } from './furniture.ts';
import { aisleCheck } from './aisleCheck.ts';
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

  it('1392 keeps the only passage to another table open', () => {
    const items: FurnitureItem[] = [];
    const add = (typeId: string, x: number, y: number) =>
      items.push({ uid: items.length + 1, ownerId: 1, typeId, x, y, facing: 'down', roomId: room.id, onItemUid: null });
    const row = room.h - 128;
    add('chair', 688, row - 32);
    add('table', 704, row);
    // Enclose the corner up to the right wall, leaving one chair-sized gap above the table.
    add('table', 608, row + 32);
    for (let x = 592; x < room.w; x += 32) add('brewing_barrel', x, row - 128);
    for (let y = row - 96; y <= room.h; y += 32) if (y !== row && y !== row + 32) add('brewing_barrel', 592, y);
    const cutOff = (layout: FurnitureItem[]) => aisleCheck(room, layout).cells.some((c) => c.reason === 'seat_cut_off');
    expect(cutOff(items)).toBe(false);
    const near = { x: 592, y: row - 16 };
    expect(planGhost(room, items, startNewPlacing('chair', near, null)).ok).toBe(true);
    const gap = { ...items[0]!, uid: -1, x: 592, y: row };
    expect(cutOff([...items, gap])).toBe(true);
    const spot = seatStartSpot(room, items, 'chair', near)!;
    expect(spot).not.toBeNull();
    const plan = planGhost(room, items, spot);
    expect(plan.ok).toBe(true);
    const layout = [...items, { ...gap, x: plan.x, y: plan.y, facing: plan.facing }];
    expect(tavernSeats(layout, room.id, kitchen)).toHaveLength(2);
    expect(cutOff(layout)).toBe(false);
  });

  it('leaves other pieces, and a tavern with no table, where they start', () => {
    expect(seatStartSpot(room, state.items, 'lamp', middle)).toBeNull();
    expect(seatStartSpot(room, state.items.filter((i) => !isTable(getFurnitureType(i.typeId))), 'chair', middle)).toBeNull();
  });
});
