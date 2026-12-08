import { describe, expect, it } from 'vitest';
import { BUILD_CELL, TOWN_PARK_NAME } from './config.ts';
import { carnivalTownExitRect } from './carnivalGrounds.ts';
import { findPath } from './nav.ts';
import { createRoom, doorZoneRect, pointOnFloor } from './room.ts';
import { squareArrival, squareGrid, squareScene, TOWN } from './square.ts';
import { townExits, townExitWalk, townMap } from './townMap.ts';
import { lakePlaceName, onParkGate, onParkTownExit, parkGateRect, parkOnOf, parkRoadOpen, parkTownArrival, parkTownExit, parkTownExitRect, parkArrival } from './townPark.ts';
import { lakeBlockers } from './lakeLayout.ts';

describe('town park (L2e slice 1)', () => {
  it('the flag: the query wins over the switch', () => {
    expect(parkOnOf('1', false)).toBe(true);
    expect(parkOnOf('0', true)).toBe(false);
    expect(parkOnOf(null, true)).toBe(true);
    expect(parkOnOf(null, false)).toBe(false);
    expect(lakePlaceName(true)).toBe(TOWN_PARK_NAME);
    expect(lakePlaceName(false)).toBe('Lake and woods');
  });

  it('the road opens only with the park on AND the lake step discovered', () => {
    expect(parkRoadOpen(true, true)).toBe(true);
    expect(parkRoadOpen(true, false)).toBe(false);
    expect(parkRoadOpen(false, true)).toBe(false);
  });

  it('the data names one west road to the park, apart from the carnival road', () => {
    const e = parkTownExit();
    expect(e).not.toBeNull();
    expect(e!.dir).toBe('left');
    expect(TOWN.exits.filter((x) => x.to === 'park')).toHaveLength(1);
    const r = parkTownExitRect()!;
    const c = carnivalTownExitRect();
    if (c) expect(r.x === c.x && r.y === c.y).toBe(false);
  });

  it('closed on the map until the road is open; open walks onto the road cells', () => {
    expect(townExits(TOWN.exits, false, false).find((x) => x.to === 'park')!.open).toBe(false);
    expect(townExitWalk(parkTownExit()!.id, false, false)).toBeNull();
    expect(townMap(false, true).exits.find((x) => x.to === 'park')!.open).toBe(true);
    const to = townExitWalk(parkTownExit()!.id, false, true)!;
    expect(onParkTownExit(to)).toBe(true);
  });

  it('the road cells and the way back are walkable from the square arrival, and the way back is not on the road', () => {
    const grid = squareGrid(squareScene());
    const back = parkTownArrival()!;
    expect(onParkTownExit(back)).toBe(false);
    const to = townExitWalk(parkTownExit()!.id, false, true)!;
    const there = findPath(grid, squareArrival(), to);
    expect(there).not.toBeNull();
    expect(findPath(grid, back, to)).not.toBeNull();
  });

  it('the park gate is the bottom row of the lakeside door zone, on the floor and free of trees', () => {
    const room = createRoom(1, 'lakeside', 1, 1, 'lakeside');
    const g = parkGateRect(room);
    const z = doorZoneRect(room);
    expect(g.w).toBe(z.w);
    expect(g.y + g.h).toBe(z.y + z.h);
    expect(g.h).toBe(BUILD_CELL);
    const mid = { x: g.x + g.w / 2, y: g.y + g.h / 2 };
    expect(pointOnFloor(room, mid)).toBe(true);
    expect(onParkGate(room, mid)).toBe(true);
    expect(onParkGate(room, { x: mid.x, y: g.y - 1 })).toBe(false);
    expect(onParkGate({ ...room, kind: 'farm' }, mid)).toBe(false);
    const at = parkArrival(room);
    expect(onParkGate(room, at)).toBe(false);
    expect(pointOnFloor(room, at)).toBe(true);
    for (const b of lakeBlockers()) expect(at.x >= b.x && at.x < b.x + b.w && at.y >= b.y && at.y < b.y + b.h).toBe(false);
    for (const b of lakeBlockers()) expect(b.x + b.w <= g.x || b.x >= g.x + g.w || b.y + b.h <= g.y || b.y >= g.y + g.h).toBe(true);
  });
});
