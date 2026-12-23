// Step S3: what a new tavern starts with: three seats (a third stool at the table replaces the stall table), the early dish on the menu, 7 mugs of root ale,
// and the first hour of the model matches what a hand-run of the game gives.

import { describe, expect, it } from 'vitest';
import { TAVERN_START_DISH, TAVERN_START_DRINK, TAVERN_START_MUGS } from './config.ts';
import { itemBlockers } from './furniture.ts';
import { DEFAULT_NEW_PLAYER, OPENING_BEFORE_22DEC, createNewPlayer } from './newPlayer.ts';
import { buildNavGrid, findPath } from './nav.ts';
import { doorPoint } from './furniture.ts';
import { shapesFor } from './room.ts';
import { menuOffers, menuRows, tavernSeats } from './tavern.ts';
import { startCook } from './cooking.ts';
import { firstHourGold } from './balance.ts';
import { addToStash } from './stash.ts';

describe('a new tavern (step S3)', () => {
  it('OWNER 22 DEC: one table with one chair = one seat on every shop shape, reachable from the door', () => {
    for (const shape of shapesFor('shop')) {
      const s = createNewPlayer({ ...DEFAULT_NEW_PLAYER, shopShape: shape.id }, 0);
      const room = s.rooms.find((r) => r.id === s.player.shopRoomId)!;
      const seats = tavernSeats(s.items, room.id);
      expect(seats.length, shape.id).toBe(1);
      const grid = buildNavGrid(room, itemBlockers(s.items, room.id));
      for (const seat of seats) {
        // A guest walks to the cell beside the seat's stool (the seat itself is blocked by the stool): some path from the door must end near it.
        const path = findPath(grid, doorPoint(room), { x: seat.x, y: seat.y + 32 }) ?? findPath(grid, doorPoint(room), { x: seat.x + 32, y: seat.y }) ?? findPath(grid, doorPoint(room), { x: seat.x - 32, y: seat.y }) ?? findPath(grid, doorPoint(room), { x: seat.x, y: seat.y - 32 });
        expect(path, `${shape.id} seat ${seat.uid}`).not.toBeNull();
      }
    }
  });

  it('has no stall table (old saves keep theirs)', () => {
    expect(createNewPlayer(undefined, 0).items.some((i) => i.typeId === 'stall_table')).toBe(false);
  });

  it('a tavern from before 22 Dec opened with four chairs at the table and two bar stools at the bar (6 seats)', () => {
    const s = createNewPlayer(OPENING_BEFORE_22DEC, 0);
    const bars = new Set(s.items.filter((i) => i.typeId === 'bar').map((i) => i.uid));
    const round = s.items.find((i) => i.typeId === 'table')!;
    const seats = tavernSeats(s.items, s.tavern.roomId);
    expect(seats.filter((k) => bars.has(k.tableUid))).toHaveLength(2);
    expect(seats.filter((k) => k.tableUid === round.uid)).toHaveLength(4);
  });

  it('the first tap holds TAVERN_START_MUGS root ale and the early dish is on the menu', () => {
    const s = createNewPlayer(undefined, 0);
    expect(TAVERN_START_DRINK).toBe('root_ale');
    // Step T1: the root ale of a new game is loaded on the first tap; the barrel starts idle.
    expect(s.tavern.brews).toEqual([]);
    expect(s.tavern.taps).toMatchObject([{ drink: 'root_ale', slot: 0, mugs: TAVERN_START_MUGS }]);
    expect(TAVERN_START_MUGS).toBe(4); // PACE 23 Dec: 7 -> 4, the first brew takes one minute
    expect(menuRows(s).find((r) => r.id === 'root_ale')).toMatchObject({ on: true, stock: TAVERN_START_MUGS });
    expect(menuRows(s).find((r) => r.id === TAVERN_START_DISH)).toMatchObject({ on: true, stock: 0, price: 14 }); // on, but no stock: no guest is offered a dish that is not there
    expect(menuOffers(s).some((o) => o.id === TAVERN_START_DISH)).toBe(false);
    expect(s.tavern.menu[TAVERN_START_DISH]).toEqual({ on: true, price: 14 });
  });

  it('a cooked roasted turnip is offered at once (the stove has 20 s of work; one turnip per dish)', () => {
    let s = createNewPlayer(undefined, 0);
    const stove = s.items.find((i) => i.typeId === 'stove')!;
    const wheat = { ...s, player: { ...s.player, materials: { ...s.player.materials, turnip: 2 } } };
    const cooked = startCook(wheat, stove.uid, 'roasted_turnip', 2, 0);
    expect(cooked).not.toBeNull();
    s = cooked!;
    expect(s.tavern.cooks).toHaveLength(1);
    const done = { ...s, player: { ...s.player, materials: { ...s.player.materials, roasted_turnip: 2 } } };
    expect(menuOffers(done).some((o) => o.id === 'roasted_turnip')).toBe(false); // 3e: cooked into the bag, not yet in the food stash
    expect(menuOffers(addToStash(done, 'roasted_turnip', 0)!.state).some((o) => o.id === 'roasted_turnip')).toBe(true); // one click: the start hatch takes it
  });

  it('the model: 30 minutes about 250 gold, the first hour about 500 (4 start mugs, the short first brew, 7 mugs a visit at 9 gold, 2 dishes at 14 every 20 minutes)', () => {
    expect(firstHourGold(30).gold).toBe((4 + 7 * 3) * 9 + 2 * 14);
    expect(firstHourGold(60).gold).toBe((4 + 7 * 6) * 9 + 6 * 14);
    expect(firstHourGold(0).gold).toBe(0);
  });
});
