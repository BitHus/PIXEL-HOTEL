import { describe, expect, it } from 'vitest';
import { BUILD_CELL, SQUARE_H, SQUARE_W } from './config.ts';
import { cellAt, isCellFree } from './nav.ts';
import { liveSpaceDef, liveWalk } from './net/liveSpace.ts';
import { squareArchRect, squareGrid, squarePath, squareRoom, squareScene, squareTavernArrival, TOWN } from './square.ts';
import { TAPSTRAAT, tapGatePassage } from './tapstraat.ts';
import { bigRoadIds, bigSquareSize, onRoadEnd, roadArrival, roadCells, roadEndMid, roadEndRect, roadLength, roadWalkable, TOWN_ROADS } from './townRoads.ts';

const pathLen = (p: readonly { x: number; y: number }[]): number => p.slice(1).reduce((n, q, i) => n + Math.hypot(q.x - p[i]!.x, q.y - p[i]!.y), 0);

describe('W1a town roads (open gates, ?world=big)', () => {
  it('every road leaves by a town exit, its first point at that exit', () => {
    expect(TOWN_ROADS.map((r) => r.id).sort()).toEqual(['east', 'south', 'tap', 'west']);
    // W1b: 'tap' leaves by the Tappoort (big world only, no town exit; tapstraat.test.ts checks it starts where the street ends).
    for (const r of TOWN_ROADS.filter((x) => x.id !== TAPSTRAAT.road)) {
      const e = TOWN.exits.find((x) => x.id === r.exit);
      expect(e, r.id).toBeDefined();
      expect(Math.hypot(r.pts[0]![0] - e!.col, r.pts[0]![1] - e!.row), r.id).toBeLessThanOrEqual(1);
    }
  });

  it('south and east are walked today; west (x < 0) waits for a grid origin', () => {
    expect(roadWalkable('south')).toBe(true);
    expect(roadWalkable('east')).toBe(true);
    expect(roadWalkable('west')).toBe(false);
    expect(bigRoadIds().sort()).toEqual(['east', 'south', 'tap']);
  });

  it('the walked roads run 11.5 to 20 cells out of the gate with a bend or a turn', () => {
    for (const id of bigRoadIds()) {
      expect(roadLength(id), id).toBeGreaterThanOrEqual(11.5);
      expect(roadLength(id), id).toBeLessThanOrEqual(20);
      // Never one straight line: at least three points.
      expect(TOWN_ROADS.find((r) => r.id === id)!.pts.length, id).toBeGreaterThanOrEqual(3);
    }
  });

  it('road cells lie outside the town; the big room holds them, the plain room does not change', () => {
    const plain = squareRoom();
    expect(plain.w).toBe(SQUARE_W * BUILD_CELL);
    expect(plain.h).toBe(SQUARE_H * BUILD_CELL);
    const big = squareRoom(true);
    const size = bigSquareSize();
    expect(big.w).toBe(size.cols * BUILD_CELL);
    expect(big.h).toBe(size.rows * BUILD_CELL);
    expect(big.id).toBe(plain.id);
    for (const id of bigRoadIds()) for (const [c, r] of roadCells(id)) expect(c >= SQUARE_W || r >= SQUARE_H, `${id} ${c},${r}`).toBe(true);
  });

  it('the big grid frees exactly the town cells of today plus the road cells (no way out through a wall)', () => {
    const small = squareGrid(squareScene());
    const big = squareGrid(squareScene(true));
    const road = new Set(bigRoadIds().flatMap((id) => roadCells(id).map(([c, r]) => `${c},${r}`)));
    // W1b: inside the town only the Tappoort's passage and the moved street props differ (tapstraat.test.ts checks those cells).
    const gate = tapGatePassage(TOWN.buildings)!;
    const moved = new Set(TAPSTRAAT.moveProps.flatMap((m) => [`${m.col},${m.row}`, `${m.toCol},${m.toRow}`]));
    const under = (c: number, r: number): boolean => c >= gate.c0 && c <= gate.c1 && r >= gate.r0 && r <= gate.r1;
    for (let r = 0; r < big.rows; r++)
      for (let c = 0; c < big.cols; c++) {
        const free = isCellFree(big, c, r);
        if (under(c, r) || moved.has(`${c},${r}`)) continue;
        if (c < SQUARE_W && r < SQUARE_H) expect(free, `${c},${r}`).toBe(isCellFree(small, c, r));
        else expect(free, `${c},${r}`).toBe(road.has(`${c},${r}`));
      }
  });

  it('you walk from the tavern door to the end of each road; the end is a hand-over box on the road, the way back lands short of it', () => {
    const scene = squareScene(true);
    const grid = squareGrid(scene);
    const from = squareTavernArrival();
    const arch = squareArchRect();
    const toArch = squarePath(scene, from, { x: arch.x + arch.w / 2, y: arch.y + arch.h / 2 }, grid)!;
    for (const id of bigRoadIds()) {
      const end = roadEndMid(id)!;
      const p = squarePath(scene, from, end, grid);
      expect(p, id).not.toBeNull();
      const last = p![p!.length - 1]!;
      expect(onRoadEnd(id, last), id).toBe(true);
      const box = roadEndRect(id)!;
      expect(box.w * box.h, id).toBeLessThanOrEqual(9 * BUILD_CELL * BUILD_CELL);
      const back = roadArrival(id)!;
      const at = cellAt(grid, back);
      expect(isCellFree(grid, at.c, at.r), `${id} arrival`).toBe(true);
      expect(onRoadEnd(id, back), `${id} arrival off the end`).toBe(false);
      // Seconds at 128 px/s (CLAUDE.md 6), measured 21 Dec: tavern door -> south end 12.7 s, -> east end 6.9 s (the arch 8.7 s).
      expect(pathLen(p!) / 128, id).toBeGreaterThan(5);
    }
    // The south road adds at least 12 cells (3 s) to the walk from the tavern door to the beach hand-over.
    const south = squarePath(scene, from, roadEndMid('south')!, grid)!;
    expect(pathLen(south) - pathLen(toArch)).toBeGreaterThan(12 * BUILD_CELL);
  });

  it('W0 SERVER PRESENCE BOUNDS: the live square space refuses a walk onto a road (it is the plain town); big needs the server first', () => {
    const def = liveSpaceDef('square')!;
    expect(def.room.w).toBe(SQUARE_W * BUILD_CELL);
    expect(def.room.h).toBe(SQUARE_H * BUILD_CELL);
    const arch = squareArchRect();
    const inside = { x: arch.x + arch.w / 2, y: arch.y + arch.h / 2 - BUILD_CELL };
    expect(liveWalk(def, inside, { x: arch.x + arch.w / 2, y: arch.y + arch.h / 2 })).not.toBeNull();
    for (const id of bigRoadIds()) expect(liveWalk(def, inside, roadEndMid(id)!), id).toBeNull();
  });
});
