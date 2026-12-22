import { describe, expect, it } from 'vitest';
import { aisleCheck } from './aisleCheck.ts';
import { BUILD_CELL, GUEST_SEAT_REACH_PX } from './config.ts';
import { behindPoint, canPlace, doorPoint, getFurnitureType, moveItem, pickUpItem, poseAtCell, roomBlockers, standPointFor } from './furniture.ts';
import { innDoorSpots } from './innDoors.ts';
import { furnishInn } from './innFurnishing.ts';
import { kitchenZone, prepTablesFor } from './kitchen.ts';
import { buildNavGrid, cellAt, reachableCells } from './nav.ts';
import { arrangeState, createNewPlayer, OPENING_BEFORE_22DEC } from './newPlayer.ts';
import { guestZones, npcGrid, npcPath } from './npcNav.ts';
import { roomApart } from './room.ts';
import { readSave, toSaveText } from './save.ts';
import { standReachable } from './stashStart.ts';
import { tavernSeats } from './tavern.ts';

describe('opening furniture in the starter inn', () => {
  const original = createNewPlayer(OPENING_BEFORE_22DEC, 0);
  const room = original.rooms.find(r => r.id === original.tavern.roomId)!;
  const inn = furnishInn(original, 1);
  const additions = inn.items.slice(original.items.length);
  const blockers = roomBlockers(room, inn.items);
  const grid = buildNavGrid(room, blockers);
  const door = doorPoint(room);

  it('places each new piece legally and issues one starter grant without changing coins or XP', () => {
    expect(additions.map(i => i.typeId)).toEqual(expect.arrayContaining(['round_table', 'prep_table', 'sink', 'pantry']));
    expect(inn.player.wallet).toEqual(original.player.wallet);
    expect(inn.player.xp).toBe(original.player.xp);
    const moved = original.items.map(item => {
      const cell = item.typeId === 'serving_hatch' ? [13, 5] as const : null; // TAVERN CLUTTER 18 DEC: the stove keeps its start cells
      if (!cell) return item;
      const pose = poseAtCell(getFurnitureType(item.typeId), item.facing, cell[0], cell[1]);
      return { ...item, ...pose };
    });
    expect(inn.items.slice(0, original.items.length)).toEqual(moved);
    expect(inn.ledger.slice(original.ledger.length)).toMatchObject([{ reason: 'start', furnitureUids: additions.map(i => i.uid) }]);
    expect(new Set(inn.items.map(i => i.uid)).size).toBe(inn.items.length);
    for (const piece of additions) {
      expect(piece).toMatchObject({ roomId: room.id, ownerId: original.player.id, onItemUid: null });
      const others = inn.items.filter(i => i !== piece);
      expect(canPlace(room, others, getFurnitureType(piece.typeId), piece.x, piece.y, piece.facing), piece.typeId).toBe(true);
    }
  });

  it('connects the opening table to the stove before the first order', () => {
    const stove = inn.items.find(i => i.roomId === room.id && i.typeId === 'stove')!;
    const prep = additions.find(i => i.typeId === 'prep_table')!;
    expect(prepTablesFor(inn.items, room, stove.uid)).toEqual([prep]);
  });

  it('allows guests to approach all ten seats from the front door without walking through staff areas', () => {
    const seats = tavernSeats(inn.items, room.id, kitchenZone(room));
    expect(seats).toHaveLength(10);
    const guests = npcGrid(grid, guestZones(inn.items, room));
    for (const seat of seats) {
      const end = npcPath(guests, door, seat).at(-1) ?? door;
      expect(Math.hypot(end.x - seat.x, end.y - seat.y), 'seat ' + seat.uid).toBeLessThanOrEqual(GUEST_SEAT_REACH_PX);
    }
    expect(aisleCheck(room, inn.items)).toEqual({ cells: [], line: null });
  });

  it('keeps all travel doors, taps, brewing, cooking and both sides of the serving hatch accessible', () => {
    const start = cellAt(grid, door);
    const reach = reachableCells(grid, start.r * grid.cols + start.c);
    const doors = innDoorSpots(room);
    expect(doors.map(d => d.id).sort()).toEqual(['tavern_to_cellar', 'tavern_to_garden', 'tavern_to_suite']);
    for (const { id, spot } of doors) {
      for (let x = spot.x + BUILD_CELL / 2; x < spot.x + spot.w; x += BUILD_CELL) {
        for (let y = spot.y + BUILD_CELL / 2; y < spot.y + spot.h; y += BUILD_CELL) {
          const c = cellAt(grid, { x, y });
          expect(reach[c.r * grid.cols + c.c], id).toBe(true);
        }
      }
    }
    for (const id of ['brewing_barrel', 'stove', 'serving_hatch']) {
      const machine = inn.items.find(i => i.roomId === room.id && i.typeId === id)!;
      expect(standReachable(room, blockers, standPointFor(machine, getFurnitureType(id))), id).toBe(true);
    }
    for (const id of ['tap_stand', 'register']) {
      const rider = inn.items.find(i => i.typeId === id)!;
      const bar = inn.items.find(i => i.uid === rider.onItemUid)!;
      expect(standReachable(room, blockers, behindPoint(bar, getFurnitureType(bar.typeId))), id).toBe(true);
    }
    const pass = roomApart(room)!.pass;
    expect(standReachable(room, blockers, { x: pass.x + BUILD_CELL / 2, y: pass.y - BUILD_CELL / 2 })).toBe(true);
  });

  it('does not grant a second set on reload, even after the player clears every new piece', () => {
    expect(furnishInn(inn, 2)).toBe(inn);
    const cleared = additions.reduce((items, i) => pickUpItem(items, i.uid), inn.items);
    for (const items of [inn.items, cleared]) {
      const saved = readSave(toSaveText(arrangeState({ ...inn, items }), 3));
      if (!saved.ok) throw new Error(saved.problem);
      expect(saved.state.items).toEqual(items);
      expect(furnishInn(saved.state, 4)).toBe(saved.state);
    }
  });

  it('preserves painted, upgraded and cleared layouts', () => {
    for (const change of [{ floorCells: { '0,1': 'stone' } }, { wallStyle: 'brick' }, { level: 2 as const }]) {
      const edited = { ...original, rooms: original.rooms.map(r => r === room ? { ...room, ...change } : r) };
      expect(furnishInn(edited, 1)).toBe(edited);
    }
    const cleared = { ...original, items: pickUpItem(original.items, original.items.find(i => i.typeId === 'chair')!.uid) };
    expect(furnishInn(cleared, 1)).toBe(cleared);
  });

  it.each(['chair', 'bar_stool', 'stove'])('respects a moved %s even with the original item count', id => {
    const piece = original.items.find(i => i.typeId === id)!;
    const type = getFurnitureType(id);
    const pose = id === 'stove' ? poseAtCell(type, piece.facing, 13, 1) : poseAtCell(type, piece.facing, 2, 10);
    expect(pose.x).not.toBe(piece.x);
    expect(canPlace(room, original.items.filter(i => i !== piece), type, pose.x, pose.y, pose.facing)).toBe(true);
    const items = moveItem(original.items, piece.uid, { ...pose, roomId: room.id, onItemUid: null });
    const edited = { ...original, items };
    expect(furnishInn(edited, 1) === edited).toBe(true);
  });
});
