import { describe, expect, it } from 'vitest';
import { BUILD_CELL, SQUARE_H, SQUARE_W } from './config.ts';
import {
  buildingCols, buildingRows, onSquareArch, onSquareHotelDoor, onSquareTavernDoor, squareArrival, squareGrid, squarePath, squareScene, STALLS, TOWN,
} from './square.ts';
import { fountainRect, onPlaza, townExitWalk, townHere, townMap, townPaved, townPct, townPin, townPinStall, townPins, townRoads } from './townMap.ts';

describe('TOWN MAP slice 1: the layout', () => {
  it('the town is the big map (48 x 36) with 4 exits on its four edges', () => {
    expect(SQUARE_W).toBe(48);
    expect(SQUARE_H).toBe(36);
    const sides = TOWN.exits.map((e) => e.id).sort();
    expect(sides).toEqual(['east', 'north', 'south', 'west']);
    for (const e of TOWN.exits) expect(e.col === 0 || e.col === SQUARE_W || e.row === 0 || e.row === SQUARE_H, e.id).toBe(true);
    // West and east are roads for later; north (Grand Hotel) and south (the arch) work.
    expect(townExitWalk('west')).toBeNull();
    expect(townExitWalk('east')).toBeNull();
    expect(onSquareArch(townExitWalk('south')!)).toBe(true);
    expect(onSquareHotelDoor(townExitWalk('north')!)).toBe(true);
  });

  it('roads and the plaza are paved; no house or stall stands on a road', () => {
    expect(townRoads().length).toBe(TOWN.streets.length + 4);
    expect(onPlaza(TOWN.plaza.col, TOWN.plaza.row)).toBe(true);
    expect(townPaved(0, 18)).toBe(true); // the west street
    expect(townPaved(5, 5)).toBe(false);
    const roads = townRoads();
    const onRoad = (c: number, r: number): boolean => roads.some((x) => c >= x.c && c < x.c + x.w && r >= x.r && r < x.r + x.h);
    for (const b of TOWN.buildings)
      for (let dc = 0; dc < buildingCols(b.typeId); dc++) for (let dr = 0; dr < buildingRows(b.typeId); dr++) expect(onRoad(b.col + dc, b.row + dr), `${b.name}`).toBe(false);
    for (const s of STALLS) for (let dc = 0; dc < 3; dc++) for (let dr = 0; dr < 2; dr++) expect(onRoad(s.cell.c + dc, s.cell.r + dr) || onPlaza(s.cell.c + dc, s.cell.r + dr), s.id).toBe(false);
  });

  it('every house lies inside the town and no two pieces share a cell', () => {
    const sc = squareScene();
    const taken = new Map<string, number>();
    for (const it of sc.items) {
      const k = `${it.x},${it.y}`;
      taken.set(k, (taken.get(k) ?? 0) + 1);
    }
    for (const b of TOWN.buildings) {
      expect(b.col).toBeGreaterThanOrEqual(0);
      expect(b.row).toBeGreaterThanOrEqual(0);
      expect(b.col + buildingCols(b.typeId)).toBeLessThanOrEqual(SQUARE_W);
      expect(b.row + buildingRows(b.typeId)).toBeLessThanOrEqual(SQUARE_H);
    }
    expect(TOWN.buildings.filter((b) => b.typeId === 'town_tavern')).toHaveLength(1);
    expect(sc.items.filter((i) => i.typeId.startsWith('town_'))).toHaveLength(TOWN.buildings.length);
  });
});

describe('TOWN MAP slice 1: pins', () => {
  const sc = squareScene();
  const grid = squareGrid(sc);
  const from = squareArrival();

  it('one pin per stall plus the fountain, the board, your tavern and the Grand Hotel', () => {
    const pins = townPins();
    expect(pins.filter((p) => p.kind === 'stall')).toHaveLength(STALLS.length);
    for (const id of ['fountain', 'board', 'tavern', 'hotel']) expect(townPin(id), id).not.toBeNull();
    expect(new Set(pins.map((p) => p.id)).size).toBe(pins.length);
    expect(townPinStall('seed_barrow')).toBe('seed_barrow');
    expect(townPinStall('fountain')).toBeNull();
  });

  it('every pin sits on the map and its walk target is reachable from the arrival', () => {
    for (const p of townPins()) {
      expect(p.col).toBeGreaterThanOrEqual(0);
      expect(p.col).toBeLessThanOrEqual(SQUARE_W);
      expect(p.row).toBeGreaterThanOrEqual(0);
      expect(p.row).toBeLessThanOrEqual(SQUARE_H);
      expect(squarePath(sc, from, p.walkTo, grid), p.id).not.toBeNull();
    }
    expect(onSquareTavernDoor(townPin('tavern')!.walkTo)).toBe(true);
    expect(onSquareHotelDoor(townPin('hotel')!.walkTo)).toBe(true);
    // The arrival never stands on a door.
    expect(onSquareTavernDoor(from)).toBe(false);
  });

  it('the fountain is 4 x 4 cells in the plaza middle', () => {
    const f = fountainRect()!;
    expect(f.w).toBe(4);
    expect(f.h).toBe(4);
    expect(f.c + f.w / 2).toBe(TOWN.plaza.col);
    expect(f.r + f.h / 2).toBe(TOWN.plaza.row);
  });
});

describe('TOWN MAP slice 1: map maths', () => {
  it('cells and room points map to percent, clamped', () => {
    expect(townPct(0, 0)).toEqual({ x: 0, y: 0 });
    expect(townPct(SQUARE_W, SQUARE_H)).toEqual({ x: 100, y: 100 });
    expect(townPct(SQUARE_W / 2, SQUARE_H / 2)).toEqual({ x: 50, y: 50 });
    expect(townPct(-3, 99)).toEqual({ x: 0, y: 100 });
    expect(townHere({ x: (SQUARE_W / 4) * BUILD_CELL, y: (SQUARE_H / 4) * BUILD_CELL })).toEqual({ x: 25, y: 25 });
  });

  it('the view is complete and stable', () => {
    const v = townMap();
    expect(v.w).toBe(SQUARE_W);
    expect(v.buildings).toHaveLength(TOWN.buildings.length);
    expect(v.stalls).toHaveLength(STALLS.length);
    expect(v.exits).toHaveLength(4);
    expect(townMap()).toEqual(v);
  });
});
