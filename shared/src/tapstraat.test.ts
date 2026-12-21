import { describe, expect, it } from 'vitest';
import { BUILD_CELL, SQUARE_W } from './config.ts';
import { cellAt, isCellFree, type NavGrid } from './nav.ts';
import { squareGrid, squarePath, squareScene, squareTavernArrival, TOWN } from './square.ts';
import { TAPSTRAAT, tapBuildings, tapGatePassage, tapGateToDoor, tapProps, tapStreetToDoor } from './tapstraat.ts';
import { roadEndMid, roadLength, townRoad } from './townRoads.ts';
import type { Point } from './types.ts';

/** Every point along the polyline, every quarter cell, lies on a free cell. */
function walkable(grid: NavGrid, pts: readonly Point[]): string[] {
  const bad: string[] = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i]!, b = pts[i + 1]!;
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (BUILD_CELL / 4)));
    for (let k = 0; k <= n; k++) {
      const p = { x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n };
      const c = cellAt(grid, p);
      if (!isCellFree(grid, c.c, c.r)) bad.push(`${c.c},${c.r}`);
    }
  }
  return bad;
}

describe('W1b Tapstraat + Tappoort (big world only)', () => {
  const big = squareScene(true);
  const grid = squareGrid(big);

  it('the gate house keeps its north rows, the road passes under it, and only in the big world', () => {
    const gate = tapGatePassage(TOWN.buildings)!;
    expect(gate).not.toBeNull();
    const house = tapBuildings(TOWN.buildings).find((b) => b.name === TAPSTRAAT.gateHouse)!;
    expect(house.row + house.d).toBe(gate.r0);
    expect(house.typeId).toBe(`town_h_${house.w}x${house.d}`);
    // The passage reaches the east wall: the road starts right outside it.
    expect(gate.c1).toBe(SQUARE_W - 1);
    const small = squareGrid(squareScene());
    for (let r = gate.r0; r <= gate.r1; r++)
      for (let c = gate.c0; c <= gate.c1; c++) {
        expect(isCellFree(grid, c, r), `big ${c},${r}`).toBe(true);
        expect(isCellFree(small, c, r), `plain ${c},${r}`).toBe(false);
      }
    // The plain town is untouched: the same house and props as the data.
    expect(squareScene().items.length).toBe(big.items.length);
  });

  it('the street props in the way move aside to free cells', () => {
    const moved = tapProps(TOWN.props);
    expect(moved.length).toBe(TOWN.props.length);
    for (const m of TAPSTRAAT.moveProps) {
      expect(TOWN.props.some((p) => p.col === m.col && p.row === m.row), `${m.col},${m.row}`).toBe(true);
      expect(isCellFree(grid, m.col, m.row), `old ${m.col},${m.row}`).toBe(true);
      expect(isCellFree(grid, m.toCol, m.toRow), `new ${m.toCol},${m.toRow}`).toBe(false);
    }
  });

  it('the street joins the outside road at the wall; the road runs 14.5 to 20 cells with a bend (it bends round the pine and the mine knoll)', () => {
    const last = TAPSTRAAT.street[TAPSTRAAT.street.length - 1]!;
    const road = townRoad(TAPSTRAAT.road)!;
    expect(Math.hypot(road.pts[0]![0] - last[0], road.pts[0]![1] - last[1])).toBeLessThanOrEqual(1);
    expect(roadLength(TAPSTRAAT.road)).toBeGreaterThanOrEqual(14.5);
    expect(roadLength(TAPSTRAAT.road)).toBeLessThanOrEqual(20);
    expect(road.pts.length).toBeGreaterThanOrEqual(3);
  });

  it('W1c: the street to your door and the way in through the Tappoort lie on walkable cells and end in front of your door', () => {
    const door = squareTavernArrival();
    const town = tapStreetToDoor();
    const gate = tapGateToDoor();
    expect(walkable(grid, town)).toEqual([]);
    expect(walkable(grid, gate)).toEqual([]);
    expect(town[town.length - 1]).toEqual(door);
    expect(gate[gate.length - 1]).toEqual(door);
    // The gate way starts at the road's far end (the land bridge) and passes under the Tappoort.
    const end = roadEndMid(TAPSTRAAT.road)!;
    expect(Math.hypot(gate[0]!.x - end.x, gate[0]!.y - end.y)).toBeLessThan(2 * BUILD_CELL);
    const g = tapGatePassage(TOWN.buildings)!;
    expect(gate.some((p) => p.x / BUILD_CELL >= g.c0 && p.y / BUILD_CELL >= g.r0 && p.y / BUILD_CELL <= g.r1 + 1)).toBe(true);
  });

  it('you walk from your tavern door through the Tappoort to the land bridge: door to gate about 3 s, door to bridge under 9 s', () => {
    const from = squareTavernArrival();
    const len = (p: Point[]): number => p.slice(1).reduce((n, q, i) => n + Math.hypot(q.x - p[i]!.x, q.y - p[i]!.y), 0);
    const gate = squarePath(big, from, { x: SQUARE_W * BUILD_CELL - BUILD_CELL / 2, y: 4 * BUILD_CELL }, grid)!;
    expect(gate).not.toBeNull();
    const bridge = squarePath(big, from, roadEndMid(TAPSTRAAT.road)!, grid)!;
    expect(bridge).not.toBeNull();
    // 128 px/s (CLAUDE.md 6). Vault W1: door to Tappoort 3 s, door to land bridge 8 s.
    expect(len(gate) / 128).toBeLessThan(4);
    expect(len(bridge) / 128).toBeLessThan(9);
  });
});
