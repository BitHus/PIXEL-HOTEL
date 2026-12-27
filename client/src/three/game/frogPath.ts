import {
  BUILD_CELL, cellOnFloor, getFurnitureType, inflateRect, roomBlockers, segmentTouchesRect,
  type FurnitureItem, type Point, type Rect, type Room,
} from '@pixel-hotel/shared';
import { frogHops, frogLeave, frogSeat, frogStart, type XZ } from './guideFrog.ts';

// Coordinates are world cells, with (0.5, 0.5) at the centre of the first tile.
// At scale 1.5 the lamp sweeps a radius of 0.702 during the widest crouch.
export const FROG_RADIUS = 0.72;
const STEP = 0.25;
/** How far from the thing he may sit (units), and when every seat that near would cover a doll. */
const SEAT_RANGE = 2.25;
const SEAT_RANGE_CROWDED = 3.75;
const dist = (a: XZ, b: XZ) => Math.hypot(a.x - b.x, a.z - b.z);
const point = (p: XZ): Point => ({ x: p.x, y: p.z });

export interface FrogRoute {
  start: XZ;
  seat: XZ;
  hops: XZ[];
}

export interface FrogPath {
  /** `crowded` (HUD 27 DEC): spots where he would cover a doll; the nearest seat without one wins, else the nearest seat. */
  route(player: XZ, target: XZ, from?: XZ, crowded?: (p: XZ) => boolean): FrogRoute | null;
  leave(at: XZ, target: XZ): XZ[];
  clear(a: XZ, b: XZ): boolean;
}

/** Missing tiles are walls too, including the notch between the two kitchen wings. */
function walls(room: Room, width: number, depth: number): Rect[] {
  const edges = [
    { x: 0, y: 0, w: 0, h: depth }, { x: width, y: 0, w: 0, h: depth },
    { x: 0, y: 0, w: width, h: 0 }, { x: 0, y: depth, w: width, h: 0 },
  ];
  for (let r = 0; r < depth; r++) {
    let c = 0;
    while (c < width) {
      if (cellOnFloor(room, c, r)) { c++; continue; }
      const start = c++;
      while (c < width && !cellOnFloor(room, c, r)) c++;
      edges.push({ x: start, y: r, w: c - start, h: 1 });
    }
  }
  return edges;
}

export function frogPath(room: Room, items: readonly FurnitureItem[], radius = FROG_RADIUS): FrogPath {
  const width = room.w / BUILD_CELL, depth = room.h / BUILD_CELL;
  const border = walls(room, width, depth);
  const solid = roomBlockers(room, items).map(r => ({
    x: r.x / BUILD_CELL, y: r.y / BUILD_CELL, w: r.w / BUILD_CELL, h: r.h / BUILD_CELL,
  }));
  const obstacles = [...border, ...solid];
  // A full-body corridor for the entire hop. Never rely on clearing furniture at the top of the arc.
  const padded = [...border.map(b => inflateRect(b, radius + 0.30)), ...solid.map(b => inflateRect(b, radius + 0.10))];
  const inside = (p: XZ) => p.x > 0 && p.x < width && p.z > 0 && p.z < depth;
  const clear = (a: XZ, b: XZ) => {
    if (!inside(a) || !inside(b)) return false;
    const start = point(a), end = point(b);
    return !padded.some(r => segmentTouchesRect(start, end, r));
  };

  // Rasterise the expanded rectangles once. The lattice includes both tile centres and seams.
  const cols = Math.floor(width / STEP) + 1, rows = Math.floor(depth / STEP) + 1;
  const blocked = new Uint8Array(cols * rows);
  for (const b of padded) {
    const left = Math.max(0, Math.ceil(b.x / STEP)), right = Math.min(cols - 1, Math.floor((b.x + b.w) / STEP));
    const top = Math.max(0, Math.ceil(b.y / STEP)), bottom = Math.min(rows - 1, Math.floor((b.y + b.h) / STEP));
    for (let r = top; r <= bottom; r++) blocked.fill(1, r * cols + left, r * cols + right + 1);
  }
  const pos = (i: number): XZ => ({ x: i % cols * STEP, z: Math.floor(i / cols) * STEP });
  const nearby = (at: XZ, range: number, wish: XZ): number[] => {
    const out: number[] = [];
    for (let r = Math.max(0, Math.ceil((at.z - range) / STEP)); r <= Math.min(rows - 1, (at.z + range) / STEP); r++) {
      for (let c = Math.max(0, Math.ceil((at.x - range) / STEP)); c <= Math.min(cols - 1, (at.x + range) / STEP); c++) {
        const i = r * cols + c;
        if (!blocked[i] && dist(pos(i), at) <= range) out.push(i);
      }
    }
    return out.sort((i, j) => dist(pos(i), wish) - dist(pos(j), wish));
  };

  function route(player: XZ, target: XZ, from?: XZ, crowded?: (p: XZ) => boolean): FrogRoute | null {
    const wish = frogSeat(target, player);
    const seatsWithin = (range: number) => nearby(target, range, wish).filter(i => {
      const a = point(pos(i)), b = point(target);
      // The target may be a table or a wall. Do not sit on the other side of a different obstacle.
      return !obstacles.some(r => segmentTouchesRect(a, b, r) && !segmentTouchesRect(b, b, r));
    });
    const all = seatsWithin(SEAT_RANGE);
    if (!all.length) return null;
    let free = crowded ? all.filter(i => !crowded(pos(i))) : all;
    // You fill the nook by the hearth yourself: a little further off is better than on your toes.
    if (crowded && !free.length) free = seatsWithin(SEAT_RANGE_CROWDED).filter(i => !crowded(pos(i)));
    const seats = free.length ? free : all;
    const seat = pos(seats[0]!);
    const still = { start: seat, seat, hops: [] };
    const previous = from && clear(from, from) ? from : undefined;
    const origin = previous ?? player;
    const desired = previous ?? frogStart(player, seat);
    const first = nearby(origin, previous ? 0.5 : 1.5, desired).find(i => {
      const p = pos(i);
      if (previous) return clear(previous, p);
      return dist(player, p) >= 0.5 && !obstacles.some(r => segmentTouchesRect(point(player), point(p), r));
    });
    if (first === undefined) return still;
    const start = previous ?? pos(first);
    // Cardinal steps never cut across a blocked diagonal. Prefer the closest reachable seat in the target area.
    const parent = new Int32Array(blocked.length).fill(-1);
    parent[first] = first;
    const queue = [first];
    for (let k = 0; k < queue.length && parent[seats[0]!] === -1; k++) {
      const i = queue[k]!;
      for (const j of [i - 1, i + 1, i - cols, i + cols]) {
        if (blocked[j] || parent[j] !== -1) continue;
        parent[j] = i;
        queue.push(j);
      }
    }
    const last = seats.find(i => parent[i] !== -1);
    if (last === undefined) return still;
    const path = [pos(last)];
    for (let i = last; i !== first;) {
      i = parent[i]!;
      path.push(pos(i));
    }
    // Straighten only visible stretches and split each one separately. This preserves corners on landing.
    const hops: XZ[] = [];
    let at = start;
    for (let i = path.length - 1; i >= 0; i--) {
      if (i > 0 && clear(at, path[i - 1]!)) continue;
      const to = path[i]!;
      if (!clear(at, to)) return still;
      hops.push(...frogHops(at, to));
      at = hops.at(-1) ?? at;
    }
    return { start, seat: at, hops };
  }

  function leave(at: XZ, target: XZ): XZ[] {
    const out: XZ[] = [];
    for (const next of frogLeave(at, target)) {
      if (!clear(out.at(-1) ?? at, next)) break;
      out.push(next);
    }
    return out;
  }

  return { route, clear, leave };
}

/** One navigator per scene. Ignore guest movement, inventory, surface riders and purely decorative changes. */
export function createFrogNavigator(radius = FROG_RADIUS): (room: Room, items: readonly FurnitureItem[]) => FrogPath {
  let key = '';
  let path: FrogPath | undefined;
  return (room, items) => {
    const footprints: string[] = [];
    for (const i of items) {
      if (i.roomId !== room.id || i.onItemUid !== null) continue;
      const type = getFurnitureType(i.typeId);
      if (type.blocks && !type.placeFree && !type.wall) footprints.push([i.x, i.y, i.facing, i.typeId].join(','));
    }
    const next = [room.id, room.kind, room.shape, room.level, room.w, room.h, room.annexAbove, room.backRooms, room.planV,
      Object.keys(room.blocks).sort().join(';'), Object.keys(room.plants).sort().join(';'), footprints.sort().join(';')].join('|');
    if (!path || key !== next) {
      key = next;
      path = frogPath(room, items, radius);
    }
    return path;
  };
}
