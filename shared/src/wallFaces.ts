// FP1 WALL FACES (pure). Every floor edge with no floor behind it carries a wall piece; the pieces of one side on one line form a RUN.
// Wall decor hangs on any run (freePlace.ts). The list is in the SAME order as the 3D building draws its wall pieces (client/src/three/world.ts
// walks rows, then columns, then back / front / left / right), because the piece counter decides which piece has a window.
//   back  = the wall ABOVE an up-facing floor edge (the old "back wall band"); along = x, line = the edge's y
//   front = the wall below a down-facing edge (the front door is a gap in it); along = x, line = the edge's y
//   left / right = the walls at the west / east floor edges; along = y, line = the edge's x
import { BUILD_CELL, WALL_BAND, WALL_WINDOW } from './config.ts';
import { doorX, doorY, rectInsideFloor, roomApart, roomAtLevel, type Room } from './room.ts';
import type { FurnitureItem, FurnitureType, Point } from './types.ts';

export type WallSide = 'back' | 'front' | 'left' | 'right';
export const WALL_SIDES: readonly WallSide[] = ['back', 'front', 'left', 'right'];

export interface WallPiece {
  side: WallSide;
  /** The floor cell the piece stands at. */
  c: number;
  r: number;
  /** The building's piece counter (world.ts n). */
  n: number;
  window: boolean;
}

/** True when the n-th wall piece of a room of this kind has a window (world.ts draws it; cellars have none). */
export function wallPieceHasWindow(kind: Room['kind'], n: number): boolean {
  return kind !== 'cellar' && n % 4 === 2;
}

/** Keep existing windows clear of saved decorations. The open row adds side pieces
 * where the old partitions ended. Give those a separate range with solid frames. */
export function wallPieceIndex(room: Room, c: number, r: number, n: number, side: WallSide): number {
  if (room.kind === 'shop' && room.shape === 'tavern_hall') return bigHallNumber(room, c, r, side);
  // TAVERN 22 DEC (planV 3): every wall that stood before the brewhouse wing went keeps its number, so no window or post jumps under a
  // saved decoration. The new wall left of the bar: plain, a window, the cellar door (cols 2 and 3), plain.
  if (room.kind === 'shop' && room.planV === 3 && room.backRooms === 'apart') return winglessNumbers(room).get(`${side}:${c},${r}`) ?? 12_001 + c;
  const back = roomApart(room);
  if (!back || r < back.shift / BUILD_CELL - 1) return n;
  const onRow = r === back.shift / BUILD_CELL - 1;
  const solidFrame = 12_000 + 12 * n; // frame every third piece, window every fourth
  for (const area of back.floor) {
    for (const x of [area.x, area.x + area.w - BUILD_CELL]) {
      if (onRow && x > c * BUILD_CELL) return n;
      if ([...back.gates, back.pass].some(g => x >= g.x && x < g.x + g.w)) continue;
      if (onRow && x === c * BUILD_CELL) return solidFrame;
      n--;
    }
  }
  return n;
}

const WINGLESS = new Map<string, Map<string, number>>();
/** The piece numbers of the same tavern with its brewhouse wing (planV 1), per side and cell. */
function winglessNumbers(room: Room): Map<string, number> {
  const key = `${room.shape}:${room.level}`;
  let m = WINGLESS.get(key);
  if (!m) {
    m = new Map(wallPieces({ ...room, planV: 1 }).map((p) => [`${p.side}:${p.c},${p.r}`, p.n]));
    WINGLESS.set(key, m);
  }
  return m;
}

/** THE BIG TAVERN (SAVE 92): where a cell's row lay before the hall grew (bigTavern.ts), or null = new floor (the two rows the kitchen got). */
export const BIG_TAVERN_ROWS = { from: 5, by: 2 } as const;
const rowBefore = (room: Room, r: number): number | null => {
  if (!roomApart(room) || r < BIG_TAVERN_ROWS.from) return r;
  return r < BIG_TAVERN_ROWS.from + BIG_TAVERN_ROWS.by ? null : r - BIG_TAVERN_ROWS.by;
};

const GROWN = new Map<string, Map<string, number>>();
/**
 * THE BIG TAVERN: a wall that already stood in the smaller tavern keeps its number, so no window or post jumps under a saved decoration (what
 * hung on the right or front wall hangs on the new one at the same height along it). Every other piece counts by its place: a post every third
 * cell, a window every fourth, the same after an upgrade.
 */
function bigHallNumber(room: Room, c: number, r: number, side: WallSide): number {
  const place = 24_000 + (side === 'back' || side === 'front' ? c : r);
  if (room.planV === 4) return place;
  const key = `${room.level}:${room.backRooms ?? ''}:${room.planV ?? 0}`;
  let m = GROWN.get(key);
  if (!m) {
    const { plan: _plan, ...plain } = room;
    const old = roomAtLevel({ ...plain, shape: 'square_shop' }, room.level);
    m = new Map(wallPieces(old).map((p) => [cellKey(old, p.side, p.c, p.r), p.n]));
    GROWN.set(key, m);
  }
  const was = rowBefore(room, r);
  return was === null ? place : (m.get(cellKey(room, side, c, was)) ?? place);
}
/** The right and front walls moved out: their pieces are known by the place along the wall, the others by their cell. */
const cellKey = (room: Room, side: WallSide, c: number, r: number): string => {
  if (side === 'front') return `front:${c}`;
  const moved = side === 'right' && (c + 1) * BUILD_CELL >= (roomApart(room)?.kitchen.x ?? 0) + BUILD_CELL;
  return moved ? `right:${r}` : `${side}:${c},${r}`;
};

const DIRS: readonly [WallSide, number, number][] = [['back', 0, -1], ['front', 0, 1], ['left', -1, 0], ['right', 1, 0]];

/** Every wall piece of the room, in the building's order. The two cells of the front door carry no piece. */
export function wallPieces(room: Room): WallPiece[] {
  const g = BUILD_CELL;
  const on = (c: number, r: number): boolean => rectInsideFloor(room, { x: c * g, y: r * g, w: g, h: g });
  const cols = Math.ceil(room.w / g);
  const rows = Math.ceil(room.h / g);
  const doorCx = doorX(room) / g;
  const doorZ = doorY(room) / g;
  const out: WallPiece[] = [];
  let index = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!on(c, r)) continue;
      for (const [side, dx, dz] of DIRS) {
        if (on(c + dx, r + dz)) continue;
        if (dz === 1 && Math.abs(r + 1 - doorZ) < 0.1 && Math.abs(c + 0.5 - doorCx) < 1) continue;
        const n = wallPieceIndex(room, c, r, index++, side);
        out.push({ side, c, r, n, window: wallPieceHasWindow(room.kind, n) });
      }
    }
  }
  return out;
}

export interface WallRun {
  side: WallSide;
  /** The fixed coordinate of the floor edge the wall stands on (y for back / front, x for left / right), world px. */
  line: number;
  /** The run along the wall (x for back / front, y for left / right), world px. */
  from: number;
  to: number;
  /** The windows in the run, along the wall (px). */
  windows: { from: number; to: number }[];
}

const lineOf = (p: WallPiece): number => (p.side === 'back' ? p.r : p.side === 'front' ? p.r + 1 : p.side === 'left' ? p.c : p.c + 1) * BUILD_CELL;
const alongOf = (p: WallPiece): number => (p.side === 'back' || p.side === 'front' ? p.c : p.r) * BUILD_CELL;

/** The wall runs of the room: touching pieces of one side on one line joined. */
export function wallRuns(room: Room): WallRun[] {
  const out: WallRun[] = [];
  const pieces = wallPieces(room).map((p) => ({ p, line: lineOf(p), a: alongOf(p) }));
  pieces.sort((x, y) => WALL_SIDES.indexOf(x.p.side) - WALL_SIDES.indexOf(y.p.side) || x.line - y.line || x.a - y.a);
  for (const { p, line, a } of pieces) {
    let run = out[out.length - 1];
    if (!run || run.side !== p.side || run.line !== line || run.to !== a) {
      run = { side: p.side, line, from: a, to: a, windows: [] };
      out.push(run);
    }
    run.to = a + BUILD_CELL;
    if (p.window) run.windows.push({ from: a + WALL_WINDOW.from, to: a + WALL_WINDOW.to });
  }
  return out;
}

/** What a wall piece covers on its wall: the side and line, the range along the wall and the height range above the floor (px). */
export interface WallSpan {
  side: WallSide;
  line: number;
  from: number;
  to: number;
  z0: number;
  z1: number;
}

/** The height a wall piece takes on the wall (px): its drawn height, at most the free band. */
export function wallHeightOf(type: Pick<FurnitureType, 'height'>): number {
  return Math.min(type.height, WALL_BAND);
}

/** The span of a wall piece hanging on a side wall or the front wall (wallSide set): middle at `along`, bottom at height z. */
export function sideSpan(side: WallSide, line: number, along: number, z: number, type: Pick<FurnitureType, 'w' | 'height'>): WallSpan {
  return { side, line, from: along - type.w / 2, to: along + type.w / 2, z0: z, z1: z + wallHeightOf(type) };
}

/** The back wall line (a floor edge's y) a legacy wall piece at (x, y) hangs on: the nearest back run that holds its x, by its band. */
export function backLineOf(runs: readonly WallRun[], p: Point): number | null {
  let best: number | null = null;
  let bestD = Infinity;
  for (const r of runs) {
    if (r.side !== 'back') continue;
    const dx = p.x < r.from ? r.from - p.x : p.x > r.to ? p.x - r.to : 0;
    const top = r.line - WALL_BAND;
    const dy = p.y < top ? top - p.y : p.y > r.line ? p.y - r.line : 0;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = r.line;
    }
  }
  return best;
}

/** The span of a PLACED wall piece (any side), or null when the room has no wall for it. */
export function wallSpanOf(room: Room, item: Pick<FurnitureItem, 'x' | 'y' | 'wallSide' | 'z'>, type: Pick<FurnitureType, 'w' | 'height'>, runs: readonly WallRun[] = wallRuns(room)): WallSpan | null {
  if (item.wallSide) {
    const upright = item.wallSide === 'front';
    return sideSpan(item.wallSide, upright ? item.y : item.x, upright ? item.x : item.y, item.z ?? 0, type);
  }
  const line = backLineOf(runs, item);
  if (line === null) return null;
  return sideSpan('back', line, item.x, Math.max(0, line - item.y), type);
}

/** True when two spans on the same wall overlap (touching is fine). */
export function spansOverlap(a: WallSpan, b: WallSpan): boolean {
  return a.side === b.side && a.line === b.line && a.from < b.to && b.from < a.to && a.z0 < b.z1 && b.z0 < a.z1;
}

/** The run that holds the whole span along the wall, or null. */
export function runOf(runs: readonly WallRun[], s: WallSpan): WallRun | null {
  return runs.find((r) => r.side === s.side && r.line === s.line && s.from >= r.from && s.to <= r.to) ?? null;
}

/** True when the span covers part of a window of its run. */
export function overWindow(run: WallRun, s: WallSpan): boolean {
  return s.z0 < WALL_WINDOW.z1 && s.z1 > WALL_WINDOW.z0 && run.windows.some((w) => s.from < w.to && s.to > w.from);
}

/** The point on the floor edge under a piece on a side or front wall: what FurnitureItem.x / y hold. */
export function sidePoint(side: WallSide, line: number, along: number): Point {
  return side === 'front' || side === 'back' ? { x: along, y: line } : { x: line, y: along };
}
