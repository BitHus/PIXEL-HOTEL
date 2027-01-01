import { describe, expect, it } from 'vitest';
import { createNewPlayer, DEFAULT_NEW_PLAYER } from './newPlayer.ts';
import { kitchenZone } from './kitchen.ts';
import { confirmPlacing, planGhost, startNewPlacing } from './placing.ts';
import { seatStartSpot } from './seatStart.ts';
import { roomAtLevel } from './room.ts';
import { WAITING_BENCH_ID } from './config.ts';
import { canPlace, getFurnitureType } from './furniture.ts';
import { pourPoint } from './taps.ts';
import { innDoorSpots } from './innDoors.ts';
import { aisleCheck } from './aisleCheck.ts';
import { isTable, tavernSeats } from './tavern.ts';
import type { FurnitureItem } from './types.ts';

describe('the start spot of a new chair', () => {
  const state = createNewPlayer(DEFAULT_NEW_PLAYER, 0);
  const room = state.rooms.find((r) => r.id === state.tavern.roomId)!;
  const kitchen = kitchenZone(room)!;
  const middle = { x: kitchen.x + kitchen.w / 2, y: kitchen.y + kitchen.h / 2 };

  it.each([room, roomAtLevel(room, 3)])('bounds seat placement time in level $level', (hall) => {
    const at = { x: hall.w / 2, y: hall.h - 176 };
    const bench = startNewPlacing(WAITING_BENCH_ID, at, null);
    const measure = () => {
      const start = performance.now();
      const suggestion = seatStartSpot(hall, state.items, WAITING_BENCH_ID, at);
      const plan = planGhost(hall, state.items, bench);
      const chair = seatStartSpot(hall, state.items, 'chair', middle);
      const ms = performance.now() - start;
      expect(suggestion).toBeNull();
      expect(plan.ok).toBe(true);
      expect(chair).not.toBeNull();
      return ms;
    };
    measure();
    const median = Array.from({ length: 7 }, measure).sort((a, b) => a - b)[3]!;
    console.log(hall.w, hall.h, median, 'ms');
    expect(median).toBeLessThan(75);
  });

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
    expect(planGhost(room, items, startNewPlacing('chair', near, null)).ok).toBe(false);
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

  it.each(['brewing_barrel', 'keg_rack', 'stove', 'prep_table', 'serving_hatch', 'grain_mill'])('keeps the only passage to %s open without any other seats', (typeId) => {
    const row = room.h - 128;
    const items: FurnitureItem[] = [];
    const add = (id: string, x: number, y: number) =>
      items.push({ uid: items.length + 1, ownerId: 1, typeId: id, x, y, facing: 'down', roomId: room.id, onItemUid: null });
    add(typeId, 672 + getFurnitureType(typeId).w / 2, row - 64);
    add('table', 608, row + 32);
    for (let x = 592; x < room.w; x += 32) add('crate', x, row - 128);
    for (let y = row - 96; y <= room.h; y += 32) if (y !== row && y !== row + 32) add('crate', 592, y);
    const near = { x: 592, y: row - 16 };
    const attempt = startNewPlacing('chair', near, null);
    expect(canPlace(room, items, getFurnitureType('chair'), near.x, row, 'down')).toBe(true);
    expect(confirmPlacing(room, items, attempt, { ownerId: 1, newUid: () => 99 })).toBeNull();
    const safe = seatStartSpot(room, items, 'chair', near);
    expect(safe).not.toBeNull();
    expect(planGhost(room, items, safe!).ok).toBe(true);
  });

  it('keeps the path to the suite open even outside the doorway itself', () => {
    const { x, y, h } = innDoorSpots(room).find(d => d.id === 'tavern_to_suite')!.spot;
    const crates: FurnitureItem[] = [[x, y - 32], [x, y + h], [x + 32, y + 32]].map(([left, top], uid) => ({
      uid, ownerId: 1, typeId: 'crate', x: left! + 16, y: top! + 32, facing: 'down', roomId: room.id, onItemUid: null,
    }));
    const at = startNewPlacing('chair', { x: x + 48, y: y + 16 }, null);
    expect(planGhost(room, crates.slice(0, 2), at).ok).toBe(true);
    expect(planGhost(room, crates, at).ok).toBe(false);
  });

  it('protects the pouring spot at the end of a bar even if its middle stays open', () => {
    const bar: FurnitureItem = { uid: 1, ownerId: 1, typeId: 'counter', x: 592, y: room.h - 128, facing: 'down', roomId: room.id, onItemUid: null };
    const tap = { ...bar, typeId: 'tap_stand', uid: 2, onItemUid: bar.uid, x: bar.x + 32 };
    const at = pourPoint(bar, tap);
    expect(canPlace(room, [bar, tap], getFurnitureType('chair'), at.x, at.y + 16, 'down')).toBe(true);
    expect(planGhost(room, [bar, tap], startNewPlacing('chair', at, null)).ok).toBe(false);
  });

  it('keeps the last working cell free but accepts a second approach', () => {
    const stove: FurnitureItem = { uid: 1, ownerId: 1, typeId: 'stove', x: 608, y: room.h - 160, facing: 'down', roomId: room.id, onItemUid: null };
    const crate = { ...stove, uid: 2, typeId: 'crate', x: 624, y: stove.y + 32 };
    const at = startNewPlacing('chair', { x: 592, y: stove.y + 16 }, 3);
    expect(planGhost(room, [stove], at).ok).toBe(true);
    expect(planGhost(room, [stove, crate], at).ok).toBe(false);
  });

  it('leaves other pieces, and a tavern with no table, where they start', () => {
    expect(seatStartSpot(room, state.items, 'lamp', middle)).toBeNull();
    expect(seatStartSpot(room, state.items.filter((i) => !isTable(getFurnitureType(i.typeId))), 'chair', middle)).toBeNull();
  });
});
