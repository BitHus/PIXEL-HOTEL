// VOXEL PROTOTYPE: walking over the blocks (pure). A stand spot is a cell (x, y, z) with a solid block under it and two free cells
// (the avatar is about 1.3 blocks tall). A step goes to one of the 8 neighbours: level, ONE block up (a hop, needs head room) or down
// up to 3 blocks; diagonals only on the level and never past a corner. Lava cells are never stood in; hot spots (next to lava) cost more.
import { AIR, nearLava, type Realm, solid } from './world.ts';

export interface Cell {
  x: number;
  y: number;
  z: number;
}

/** How far (in blocks) the avatar reaches to punch or place, sideways and up/down from its feet. */
export const REACH_SIDE = 2;
export const REACH_DOWN = 2;
export const REACH_UP = 2;
/** The biggest drop a step may take. */
export const MAX_DROP = 3;
const MAX_NODES = 8000;
const HOT_COST = 4;

export function standable(r: Realm, x: number, y: number, z: number): boolean {
  return y >= 1 && r.inside(x, y, z) && solid(r.get(x, y - 1, z)) && r.get(x, y, z) === AIR && r.get(x, y + 1, z) === AIR;
}

export function inReach(feet: Cell, b: Cell): boolean {
  const dy = b.y - feet.y;
  return Math.abs(b.x - feet.x) <= REACH_SIDE && Math.abs(b.z - feet.z) <= REACH_SIDE && dy >= -REACH_DOWN && dy <= REACH_UP;
}

const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const;

/** The stand spots one step away from c, with the step's cost. */
export function steps(r: Realm, c: Cell): { cell: Cell; cost: number }[] {
  const out: { cell: Cell; cost: number }[] = [];
  for (const [dx, dz] of DIRS) {
    const nx = c.x + dx;
    const nz = c.z + dz;
    const diag = dx !== 0 && dz !== 0;
    if (diag) {
      if (!standable(r, nx, c.y, nz) || !standable(r, c.x + dx, c.y, c.z) || !standable(r, c.x, c.y, c.z + dz)) continue;
      out.push({ cell: { x: nx, y: c.y, z: nz }, cost: Math.SQRT2 + (nearLava(r, nx, c.y, nz) ? HOT_COST : 0) });
      continue;
    }
    let to: Cell | null = null;
    if (standable(r, nx, c.y, nz)) to = { x: nx, y: c.y, z: nz };
    else if (standable(r, nx, c.y + 1, nz) && r.get(c.x, c.y + 2, c.z) === AIR) to = { x: nx, y: c.y + 1, z: nz };
    else if (r.inside(nx, c.y, nz) && r.get(nx, c.y, nz) === AIR && r.get(nx, c.y + 1, nz) === AIR)
      for (let dy = 1; dy <= MAX_DROP; dy++) {
        if (standable(r, nx, c.y - dy, nz)) {
          to = { x: nx, y: c.y - dy, z: nz };
          break;
        }
        if (r.get(nx, c.y - dy, nz) !== AIR) break;
      }
    if (to) out.push({ cell: to, cost: 1 + Math.abs(to.y - c.y) * 0.3 + (nearLava(r, to.x, to.y, to.z) ? HOT_COST : 0) });
  }
  return out;
}

/**
 * A* from `from` to the first stand spot where `done` holds (h = the estimate toward `aim`). When nothing qualifies it walks to the
 * explored spot closest to `aim` (`reached` false). Returns the cells including `from`.
 */
export function findPath(r: Realm, from: Cell, done: (c: Cell) => boolean, aim: Cell): { path: Cell[]; reached: boolean } {
  const key = (c: Cell): number => (c.y * r.d + c.z) * r.w + c.x;
  const h = (c: Cell): number => Math.max(Math.abs(c.x - aim.x), Math.abs(c.z - aim.z)) + Math.abs(c.y - aim.y) * 0.5;
  const g = new Map<number, number>([[key(from), 0]]);
  const prev = new Map<number, Cell>();
  const cells = new Map<number, Cell>([[key(from), from]]);
  const open = new Heap();
  open.push(h(from), key(from));
  const closed = new Set<number>();
  let best = from;
  let bestH = h(from);
  const build = (end: Cell): Cell[] => {
    const path = [end];
    let k = key(end);
    while (prev.has(k)) {
      const p = prev.get(k)!;
      path.push(p);
      k = key(p);
    }
    return path.reverse();
  };
  while (open.size > 0 && closed.size < MAX_NODES) {
    const k = open.pop();
    if (closed.has(k)) continue;
    closed.add(k);
    const c = cells.get(k)!;
    if (done(c)) return { path: build(c), reached: true };
    const hc = h(c);
    if (hc < bestH) {
      bestH = hc;
      best = c;
    }
    for (const s of steps(r, c)) {
      const nk = key(s.cell);
      if (closed.has(nk)) continue;
      const ng = g.get(k)! + s.cost;
      if (ng >= (g.get(nk) ?? Infinity)) continue;
      g.set(nk, ng);
      prev.set(nk, c);
      cells.set(nk, s.cell);
      open.push(ng + h(s.cell), nk);
    }
  }
  return { path: build(best), reached: false };
}

/** The stand spot on top of a block column hit at block b (the block itself is the floor), or null. */
export function standOn(r: Realm, b: Cell): Cell | null {
  return standable(r, b.x, b.y + 1, b.z) ? { x: b.x, y: b.y + 1, z: b.z } : null;
}

/** A min-heap of (priority, key). */
class Heap {
  private readonly p: number[] = [];
  private readonly k: number[] = [];
  get size(): number {
    return this.p.length;
  }
  push(pri: number, key: number): void {
    const { p, k } = this;
    let i = p.length;
    p.push(pri);
    k.push(key);
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (p[up]! <= pri) break;
      p[i] = p[up]!;
      k[i] = k[up]!;
      i = up;
    }
    p[i] = pri;
    k[i] = key;
  }
  pop(): number {
    const { p, k } = this;
    const top = k[0]!;
    const lp = p.pop()!;
    const lk = k.pop()!;
    const n = p.length;
    if (n === 0) return top;
    let i = 0;
    for (;;) {
      let c = 2 * i + 1;
      if (c >= n) break;
      if (c + 1 < n && p[c + 1]! < p[c]!) c++;
      if (p[c]! >= lp) break;
      p[i] = p[c]!;
      k[i] = k[c]!;
      i = c;
    }
    p[i] = lp;
    k[i] = lk;
    return top;
  }
}
