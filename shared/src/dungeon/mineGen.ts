// The dig mine's generator (MG-3, docs/PLAN-MINIGAMES.md 1.2; J5 caves + J6 portal, docs/PLAN-OB-REWORK.md 3.2 + 3.4).
// generateDigMine(seed, depth) is pure: the same seed and depth give the same cave. A cave is DIG_COLS x DIG_ROWS blocks; every
// block is solid (a kind from mineBlocks.json) except the open CAVES. Steps: (a) stone with a dirt band on top and a bedrock border,
// (b) 4 to 7 chambers (the entry cave at the top, the others spread down; types from mineCaves.json) seeded open inside an oval and
// smoothed by a cellular automaton (4-5 rule), tiny bits filled back; (c) every cave joins the network by a tunnel to the nearest
// joined cave, each tunnel with a PLUG of 1 to 3 solid blocks to dig; (d) ore veins by weights per depth plus each cave's blockMix;
// (e) the EXIT PORTAL on a random cave cell far from the spawn by dig distance (>= PORTAL_FAR_FRAC of the farthest), (f) the
// cheapest dig route spawn -> exit (hard blocks on it become stone, so bare hands always get through), (g) 0 to 2 rare blocks at
// least DIG_RARE_ROUTE_GAP blocks off that route, (h) mobs and cave-in tiles per cave type, none within DIG_SPAWN_CLEAR of the spawn.

import {
  DIG_CAVE_FILL,
  DIG_CAVE_MIN_CELLS,
  DIG_CAVE_SMOOTH,
  DIG_CAVE_TRIES,
  DIG_COLS,
  DIG_DIRT_BAND,
  DIG_EXIT_MIN_DIST,
  DIG_POCKETS_MAX,
  DIG_POCKETS_MIN,
  DIG_RARE_MAX,
  DIG_RARE_ROUTE_GAP,
  DIG_ROWS,
  DIG_SPAWN_CLEAR,
  DIG_TUNNEL_PLUG_MAX,
  DIG_TUNNEL_PLUG_MIN,
  DIG_TUNNEL_WIGGLE,
  MINE_ENEMIES,
  PORTAL_FAR_FRAC,
} from '../config.ts';
import { rngInt, rngPick } from '../rng.ts';
import type { Rng } from '../types.ts';
import { blockCenter } from './grid.ts';
import { floorRng, makeEnemy, type FloorPlan } from './layoutCommon.ts';
import { blockWeight, getMineBlock, rareWeights, veinWeights, type MineBlockId } from './mineBlocks.ts';
import { caveTypesAt, ENTRY_CAVE, getMineCave, type MineCaveType } from './mineCaves.ts';
import type { BlockRect, DigHazard, DigState, DungeonBlock, DungeonMap, Enemy } from './run.ts';

/** J5: one open cave of a generated floor. */
export interface DigCave {
  /** Cave type id (mineCaves.json). */
  type: string;
  /** Bounding rect in blocks. */
  rect: BlockRect;
  /** Its open cells (cell indexes, ascending). */
  cells: number[];
}

/** A generated dig floor: the usual plan (no chests, no rocks) plus the dig state and what tests and art may want to know. */
export interface DigPlan extends FloorPlan {
  dig: DigState;
  /** The cheapest dig route from the spawn to the exit (cell indexes, spawn first). */
  route: number[];
  /** The caves' bounding rects (blocks; [0] is the spawn cave). Same order as caves. */
  pockets: BlockRect[];
  /** J5: the caves ([0] = the spawn cave). */
  caves: DigCave[];
  /** J5: the plug cells of the tunnels (solid blocks you dig through between caves). */
  plugs: number[];
}

/** MINE CAVES slice 1: the size of a generated cave and the band caves may open in, so the dig mine (48 x 64) and the cave floors
 *  (40 x 40, caveGen.ts) share the chamber, cellular-automaton, region and tunnel helpers. Plain data. */
export interface GenGeom {
  cols: number;
  rows: number;
  /** Caves open only inside this band (columns cMin..cMax, rows rMin..rMax, both ends included). */
  cMin: number;
  cMax: number;
  rMin: number;
  rMax: number;
  /** Caves per floor (the spawn cave included). */
  pocketsMin: number;
  pocketsMax: number;
  /** A non-spawn cave must reach this many blocks (Manhattan) from the spawn. */
  farDist: number;
  /** Chamber widths (mineCaves.json size) are multiplied by this (default 1), at most the band width minus 2. */
  sizeScale?: number;
}

/** The dig mine's geometry (a solid rim inside the bedrock, and below the dirt band). */
export const DIG_GEOM: GenGeom = {
  cols: DIG_COLS,
  rows: DIG_ROWS,
  cMin: 2,
  cMax: DIG_COLS - 3,
  rMin: DIG_DIRT_BAND + 2,
  rMax: DIG_ROWS - 3,
  pocketsMin: DIG_POCKETS_MIN,
  pocketsMax: DIG_POCKETS_MAX,
  farDist: DIG_EXIT_MIN_DIST,
};

const idx = (c: number, r: number): number => r * DIG_COLS + c;
const gIdx = (g: GenGeom, c: number, r: number): number => r * g.cols + c;
export const NEIGH: readonly (readonly [number, number])[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const NEIGH8: readonly (readonly [number, number])[] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
export const inBand = (g: GenGeom, c: number, r: number): boolean => c >= g.cMin && c <= g.cMax && r >= g.rMin && r <= g.rMax;

export function pickWeighted<T extends { weight: number }>(rng: Rng, list: readonly T[]): T {
  const total = list.reduce((a, x) => a + x.weight, 0);
  let roll = rng() * total;
  for (const x of list) {
    roll -= x.weight;
    if (roll < 0) return x;
  }
  return list[list.length - 1]!;
}

/** The heap's order: the lower cost first, then the lower cell. */
const before = (x: readonly [number, number], y: readonly [number, number]): boolean => x[0] < y[0] || (x[0] === y[0] && x[1] < y[1]);

/** A tiny binary heap of [cost, cell] pairs for the route search. */
class MinHeap {
  private readonly a: [number, number][] = [];
  get size(): number {
    return this.a.length;
  }
  push(cost: number, cell: number): void {
    const a = this.a;
    a.push([cost, cell]);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p]![0] < a[i]![0] || (a[p]![0] === a[i]![0] && a[p]![1] <= a[i]![1])) break;
      [a[p], a[i]] = [a[i]!, a[p]!];
      i = p;
    }
  }
  pop(): [number, number] {
    const a = this.a;
    const top = a[0]!;
    const last = a.pop()!;
    if (a.length > 0) {
      let i = 0;
      for (;;) {
        let m = 2 * i + 1;
        if (m >= a.length) break;
        if (m + 1 < a.length && before(a[m + 1]!, a[m]!)) m++;
        if (!before(a[m]!, last)) break;
        a[i] = a[m]!;
        i = m;
      }
      a[i] = last;
    }
    return top;
  }
}

/** The cost of walking onto a cell on the cheapest route: open = 1, a block = 2 + its hits, a hard block (steel pickaxe) a lot more, bedrock never. */
function stepCost(kind: MineBlockId | ''): number {
  if (kind === '') return 1;
  const b = getMineBlock(kind);
  if (b.unbreakable) return Infinity;
  return 2 + b.hits + (b.hard ? 100 : 0);
}

/** The cheapest dig route between two cells (4 directions, fixed neighbour order = deterministic). Cell indexes, from first to last; null if none. */
export function cheapestRoute(kinds: readonly (MineBlockId | '')[], from: number, to: number, g: GenGeom = DIG_GEOM): number[] | null {
  const { cols, rows } = g;
  const dist = new Float64Array(kinds.length).fill(Infinity);
  const prev = new Int32Array(kinds.length).fill(-1);
  const heap = new MinHeap();
  dist[from] = 0;
  heap.push(0, from);
  while (heap.size > 0) {
    const [d, cell] = heap.pop();
    if (d > dist[cell]!) continue;
    if (cell === to) break;
    const c = cell % cols;
    const r = (cell - c) / cols;
    for (const [dc, dr] of NEIGH) {
      const nc = c + dc;
      const nr = r + dr;
      if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
      const n = nr * cols + nc;
      const cost = stepCost(kinds[n]!);
      if (!Number.isFinite(cost)) continue;
      const nd = d + cost;
      if (nd < dist[n]!) {
        dist[n] = nd;
        prev[n] = cell;
        heap.push(nd, n);
      }
    }
  }
  if (!Number.isFinite(dist[to]!)) return null;
  const out: number[] = [];
  for (let c = to; c !== -1; c = prev[c]!) out.push(c);
  return out.reverse();
}

/** Distance in blocks (4 directions, through anything) from the nearest of the given cells to every cell. */
export function distanceField(sources: readonly number[], g: GenGeom = DIG_GEOM): Int32Array {
  const { cols, rows } = g;
  const dist = new Int32Array(cols * rows).fill(-1);
  const queue: number[] = [];
  for (const s of sources) {
    dist[s] = 0;
    queue.push(s);
  }
  for (let k = 0; k < queue.length; k++) {
    const cell = queue[k]!;
    const c = cell % cols;
    const r = (cell - c) / cols;
    for (const [dc, dr] of NEIGH) {
      const nc = c + dc;
      const nr = r + dr;
      if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
      const n = nr * cols + nc;
      if (dist[n] !== -1) continue;
      dist[n] = dist[cell]! + 1;
      queue.push(n);
    }
  }
  return dist;
}

/** Blocks away (4 directions, through anything) between two cells: the plain Manhattan distance. */
export const blockSteps = (a: number, b: number, cols: number = DIG_COLS): number => Math.abs((a % cols) - (b % cols)) + Math.abs(Math.floor(a / cols) - Math.floor(b / cols));

/** Dig distance from a cell to every cell (the cost cheapestRoute uses: open 1, a block 2 + hits, hard +100); Infinity where none. */
export function digDistances(kinds: readonly (MineBlockId | '')[], from: number, g: GenGeom = DIG_GEOM): Float64Array {
  const { cols, rows } = g;
  const dist = new Float64Array(kinds.length).fill(Infinity);
  const heap = new MinHeap();
  dist[from] = 0;
  heap.push(0, from);
  while (heap.size > 0) {
    const [d, cell] = heap.pop();
    if (d > dist[cell]!) continue;
    const c = cell % cols;
    const r = (cell - c) / cols;
    for (const [dc, dr] of NEIGH) {
      const nc = c + dc;
      const nr = r + dr;
      if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
      const n = nr * cols + nc;
      const nd = d + stepCost(kinds[n]!);
      if (nd < dist[n]!) {
        dist[n] = nd;
        heap.push(nd, n);
      }
    }
  }
  return dist;
}

export interface Chamber {
  type: MineCaveType;
  c: number;
  r: number;
  w: number;
  h: number;
}

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** (b) The chambers: the entry cave at the top, the others spread down the cave, each of a type rolled for this depth. */
export function rollChambers(rng: Rng, depth: number, g: GenGeom = DIG_GEOM): Chamber[] {
  const n = rngInt(rng, g.pocketsMin, g.pocketsMax);
  const types = caveTypesAt(depth);
  const out: Chamber[] = [];
  for (let i = 0; i < n; i++) {
    const type = i === 0 || types.length === 0 ? ENTRY_CAVE : pickWeighted(rng, types);
    const w = Math.min(g.cMax - g.cMin - 1, Math.round(rngInt(rng, type.size[0], type.size[1]) * (g.sizeScale ?? 1)));
    const h = Math.max(3, Math.round(w * 0.75));
    const row = i === 0 ? 7 : Math.round(7 + ((g.rows - 15) * i) / (n - 1)) + rngInt(rng, -3, 3);
    const col = i === 0 ? Math.floor(g.cols / 2) + rngInt(rng, -6, 6) : rngInt(rng, 6, g.cols - 7);
    out.push({ type, w, h, c: clamp(col, g.cMin + Math.floor(w / 2), g.cMax - Math.floor(w / 2)), r: clamp(row, g.rMin + Math.floor(h / 2), g.rMax - Math.floor(h / 2)) });
  }
  return out;
}

/** (b) Seeds each chamber's oval open (by its fill chance), then smooths with the 4-5 rule: a solid cell with under 4 solid neighbours
 *  (of 8) opens, an open cell with 5 or more closes. Returns the open mask and which chamber seeded each cell (-1 = none). */
export function growCaves(rng: Rng, chambers: readonly Chamber[], g: GenGeom = DIG_GEOM): { open: Uint8Array; owner: Int16Array } {
  const idx = (c: number, r: number): number => gIdx(g, c, r);
  let open = new Uint8Array(g.cols * g.rows);
  const owner = new Int16Array(g.cols * g.rows).fill(-1);
  chambers.forEach((ch, i) => {
    const fill = ch.type.fill ?? DIG_CAVE_FILL;
    const rx = ch.w / 2;
    const ry = ch.h / 2;
    for (let r = ch.r - Math.ceil(ry); r <= ch.r + Math.ceil(ry); r++) {
      for (let c = ch.c - Math.ceil(rx); c <= ch.c + Math.ceil(rx); c++) {
        if (!inBand(g, c, r)) continue;
        const dx = (c - ch.c) / rx;
        const dy = (r - ch.r) / ry;
        if (dx * dx + dy * dy > 1) continue;
        if (rng() >= fill) continue;
        const k = idx(c, r);
        open[k] = 1;
        if (owner[k] === -1) owner[k] = i;
      }
    }
  });
  for (let pass = 0; pass < DIG_CAVE_SMOOTH; pass++) {
    const next = open.slice();
    for (let r = g.rMin; r <= g.rMax; r++) {
      for (let c = g.cMin; c <= g.cMax; c++) {
        let solid = 0;
        for (const [dc, dr] of NEIGH8) if (!open[idx(c + dc, r + dr)]) solid++;
        const k = idx(c, r);
        if (open[k] && solid >= 5) next[k] = 0;
        else if (!open[k] && solid < 4) next[k] = 1;
      }
    }
    open = next;
  }
  return { open, owner };
}

/** The 4-connected open regions, each as ascending cell indexes, in order of their first cell. */
export function regions(open: Uint8Array, g: GenGeom = DIG_GEOM): number[][] {
  const { cols, rows } = g;
  const seen = new Uint8Array(open.length);
  const out: number[][] = [];
  for (let s = 0; s < open.length; s++) {
    if (!open[s] || seen[s]) continue;
    const cells = [s];
    seen[s] = 1;
    for (let k = 0; k < cells.length; k++) {
      const cell = cells[k]!;
      const c = cell % cols;
      const r = (cell - c) / cols;
      for (const [dc, dr] of NEIGH) {
        const nc = c + dc;
        const nr = r + dr;
        if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
        const n = nr * cols + nc;
        if (!open[n] || seen[n]) continue;
        seen[n] = 1;
        cells.push(n);
      }
    }
    out.push(cells.sort((a, b) => a - b));
  }
  return out;
}

export function boundsOf(cells: readonly number[], g: GenGeom = DIG_GEOM): BlockRect {
  const cols = g.cols;
  let x0 = g.cols;
  let y0 = g.rows;
  let x1 = -1;
  let y1 = -1;
  for (const cell of cells) {
    const c = cell % cols;
    const r = Math.floor(cell / cols);
    x0 = Math.min(x0, c);
    y0 = Math.min(y0, r);
    x1 = Math.max(x1, c);
    y1 = Math.max(y1, r);
  }
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** The cave's type: the chamber that seeded most of its cells (ties: the lower chamber), else the nearest chamber. */
function caveTypeOf(cells: readonly number[], owner: Int16Array, chambers: readonly Chamber[], g: GenGeom): MineCaveType {
  const counts = new Map<number, number>();
  for (const cell of cells) if (owner[cell]! >= 0) counts.set(owner[cell]!, (counts.get(owner[cell]!) ?? 0) + 1);
  let best = -1;
  let bestN = 0;
  for (const [i, n] of counts) {
    if (n > bestN || (n === bestN && i < best)) {
      best = i;
      bestN = n;
    }
  }
  if (best >= 0) return chambers[best]!.type;
  const first = cells[0]!;
  let near = 0;
  chambers.forEach((ch, i) => {
    if (blockSteps(first, gIdx(g, ch.c, ch.r), g.cols) < blockSteps(first, gIdx(g, chambers[near]!.c, chambers[near]!.r), g.cols)) near = i;
  });
  return chambers[near]!.type;
}

/** A wiggly 4-direction walk from one cell to another inside the cave band (each step mostly toward the goal, now and then
 *  sideways), as the cells stepped on after the start. Seeded, always ends on the goal. */
export function wigglePath(rng: Rng, from: number, to: number, g: GenGeom = DIG_GEOM): number[] {
  const idx = (c: number, r: number): number => gIdx(g, c, r);
  let c = from % g.cols;
  let r = Math.floor(from / g.cols);
  const c1 = to % g.cols;
  const r1 = Math.floor(to / g.cols);
  const out: number[] = [];
  for (let guard = 4 * (blockSteps(from, to, g.cols) + 4); (c !== c1 || r !== r1) && guard > 0; guard--) {
    const dx = c1 - c;
    const dy = r1 - r;
    let mc = 0;
    let mr = 0;
    if (rng() < DIG_TUNNEL_WIGGLE) {
      if (Math.abs(dx) >= Math.abs(dy)) mr = rng() < 0.5 ? -1 : 1;
      else mc = rng() < 0.5 ? -1 : 1;
    } else if (rng() * (Math.abs(dx) + Math.abs(dy)) < Math.abs(dx)) mc = Math.sign(dx);
    else mr = Math.sign(dy);
    if (!inBand(g, c + mc, r + mr)) continue;
    c += mc;
    r += mr;
    out.push(idx(c, r));
  }
  // The guard ran out (never in practice): finish straight.
  while (c !== c1) out.push(idx((c += Math.sign(c1 - c)), r));
  while (r !== r1) out.push(idx(c, (r += Math.sign(r1 - r))));
  return out;
}

/** (c) Joins every cave to the network (nearest joined cave first, by anchor cells): an L tunnel whose solid stretch is opened
 *  except a PLUG of DIG_TUNNEL_PLUG_MIN..MAX blocks in its middle. Returns the plug cells. */
function digTunnels(rng: Rng, kinds: (MineBlockId | '')[], caves: readonly DigCave[]): number[] {
  const anchor = caves.map((cv) => cv.cells[Math.floor(cv.cells.length / 2)]!);
  const joined = [0];
  const rest = caves.map((_, i) => i).slice(1);
  const plugs: number[] = [];
  while (rest.length > 0) {
    let best = Infinity;
    let a = 0;
    let b = rest[0]!;
    for (const x of joined) {
      for (const y of rest) {
        const d = blockSteps(anchor[x]!, anchor[y]!);
        if (d < best) {
          best = d;
          a = x;
          b = y;
        }
      }
    }
    rest.splice(rest.indexOf(b), 1);
    joined.push(b);
    const path = wigglePath(rng, anchor[a]!, anchor[b]!);
    const solid = [...new Set(path)].filter((cell) => kinds[cell] !== '');
    if (solid.length === 0) continue;
    const plugLen = Math.min(solid.length, rngInt(rng, DIG_TUNNEL_PLUG_MIN, DIG_TUNNEL_PLUG_MAX));
    const start = Math.floor((solid.length - plugLen) / 2);
    solid.forEach((cell, k) => {
      if (k >= start && k < start + plugLen) plugs.push(cell);
      else kinds[cell] = '';
    });
  }
  return plugs;
}

/** One random-walk vein of a kind from a start cell (only stone becomes ore). */
function vein(rng: Rng, kinds: (MineBlockId | '')[], kind: MineBlockId, c0: number, r0: number): void {
  let c = c0;
  let r = r0;
  const size = rngInt(rng, 2, 5);
  for (let k = 0; k < size; k++) {
    const i = idx(c, r);
    if (kinds[i] === 'stone') kinds[i] = kind;
    const [dc, dr] = rngPick(rng, NEIGH);
    c = Math.max(1, Math.min(DIG_COLS - 2, c + dc));
    r = Math.max(1, Math.min(DIG_ROWS - 2, r + dr));
  }
}

/** J6: the exit portal's cell: a random open cave cell (not the spawn cave) whose dig distance from the spawn is at least
 *  PORTAL_FAR_FRAC of the farthest such cell, preferring cells DIG_EXIT_MIN_DIST blocks or more away. Pure (rng passed in). */
export function placePortal(rng: Rng, caves: readonly DigCave[], spawn: number, kinds: readonly (MineBlockId | '')[]): number {
  const dist = digDistances(kinds, spawn);
  let pool = caves
    .slice(1)
    .flatMap((cv) => cv.cells)
    .filter((cell) => kinds[cell] === '' && Number.isFinite(dist[cell]!) && blockSteps(cell, spawn) >= DIG_SPAWN_CLEAR);
  if (pool.length === 0) pool = kinds.flatMap((k, cell) => (k === '' && cell !== spawn && Number.isFinite(dist[cell]!) ? [cell] : []));
  if (pool.length === 0) return spawn;
  const max = pool.reduce((m, cell) => Math.max(m, dist[cell]!), 0);
  const far = pool.filter((cell) => dist[cell]! >= PORTAL_FAR_FRAC * max);
  const away = far.filter((cell) => blockSteps(cell, spawn) >= DIG_EXIT_MIN_DIST);
  if (away.length > 0) return rngPick(rng, away);
  // No cell that is far by digging is far enough in blocks: any cave cell DIG_EXIT_MIN_DIST away wins over the dig share.
  const anyAway = pool.filter((cell) => blockSteps(cell, spawn) >= DIG_EXIT_MIN_DIST);
  return rngPick(rng, anyAway.length > 0 ? anyAway : far);
}

/** Does any non-spawn cave have a cell DIG_EXIT_MIN_DIST blocks or more from the spawn (where the portal can go)? */
const hasFarCave = (caves: readonly DigCave[], spawn: number, g: GenGeom): boolean =>
  caves.slice(1).some((cv) => cv.cells.some((cell) => blockSteps(cell, spawn, g.cols) >= g.farDist));

/** One roll of the caves: chambers grown by the cellular automaton; the spawn (the entry chamber's middle) is always open; tiny
 *  bits are dropped; past DIG_POCKETS_MAX caves only the biggest stay (the spawn cave always). [0] = the spawn cave. */
function rollCavesOnce(rng: Rng, depth: number, g: GenGeom): { caves: DigCave[]; sc: number; sr: number } {
  const idx = (c: number, r: number): number => gIdx(g, c, r);
  const chambers = rollChambers(rng, depth, g);
  const { open, owner } = growCaves(rng, chambers, g);
  const sc = chambers[0]!.c;
  const sr = chambers[0]!.r;
  const spawn = idx(sc, sr);
  for (const [dc, dr] of [[0, 0] as const, ...NEIGH8]) if (inBand(g, sc + dc, sr + dr)) open[idx(sc + dc, sr + dr)] = 1;
  let caves: DigCave[] = [];
  for (const cells of regions(open, g)) {
    const isSpawn = cells.includes(spawn);
    if (!isSpawn && cells.length < DIG_CAVE_MIN_CELLS) continue;
    const cave: DigCave = { type: isSpawn ? ENTRY_CAVE.id : caveTypeOf(cells, owner, chambers, g).id, rect: boundsOf(cells, g), cells };
    if (isSpawn) caves.unshift(cave);
    else caves.push(cave);
  }
  if (caves.length > g.pocketsMax) {
    const keep = new Set(
      caves
        .slice(1)
        .map((cv, i) => ({ n: cv.cells.length, i }))
        .sort((a, b) => b.n - a.n || a.i - b.i)
        .slice(0, g.pocketsMax - 1)
        .map((x) => x.i + 1),
    );
    caves = caves.filter((_, i) => i === 0 || keep.has(i));
  }
  return { caves, sc, sr };
}

/** The fallback cave: a plain 5 x 4 room at the first spot (bottom rows first) with 2 solid blocks to every other cave, far from
 *  the spawn when `far`. Null when no spot fits (never in practice: the cave is mostly stone). */
function carveFallbackCave(rng: Rng, depth: number, caves: readonly DigCave[], spawn: number, far: boolean, g: GenGeom): DigCave | null {
  const idx = (c: number, r: number): number => gIdx(g, c, r);
  const taken = distanceField(caves.flatMap((cv) => cv.cells), g);
  const w = 5;
  const h = 4;
  for (let r0 = g.rMax - h + 1; r0 >= g.rMin; r0--) {
    for (let c0 = g.cMin; c0 + w - 1 <= g.cMax; c0++) {
      const cells: number[] = [];
      let ok = true;
      for (let r = r0; r < r0 + h && ok; r++) {
        for (let c = c0; c < c0 + w; c++) {
          const k = idx(c, r);
          if (taken[k] !== -1 && taken[k]! <= 2) {
            ok = false;
            break;
          }
          cells.push(k);
        }
      }
      if (!ok || (far && !cells.some((cell) => blockSteps(cell, spawn, g.cols) >= g.farDist))) continue;
      const types = caveTypesAt(depth);
      const type = types.length > 0 ? pickWeighted(rng, types).id : ENTRY_CAVE.id;
      return { type, rect: { x: c0, y: r0, w, h }, cells };
    }
  }
  return null;
}

/** (b) Rolls the caves up to DIG_CAVE_TRIES times (same rng, deterministic) until there are DIG_POCKETS_MIN..MAX caves and one lies
 *  DIG_EXIT_MIN_DIST blocks or more from the spawn; after that, plain fallback caves are carved until both hold. */
export function rollCaves(rng: Rng, depth: number, g: GenGeom = DIG_GEOM): { caves: DigCave[]; sc: number; sr: number } {
  let best = rollCavesOnce(rng, depth, g);
  for (let t = 1; t < DIG_CAVE_TRIES; t++) {
    if (best.caves.length >= g.pocketsMin && hasFarCave(best.caves, gIdx(g, best.sc, best.sr), g)) return best;
    best = rollCavesOnce(rng, depth, g);
  }
  const spawn = gIdx(g, best.sc, best.sr);
  const caves = [...best.caves];
  if (!hasFarCave(caves, spawn, g)) {
    if (caves.length >= g.pocketsMax) caves.pop();
    const cave = carveFallbackCave(rng, depth, caves, spawn, true, g);
    if (cave) caves.push(cave);
  }
  while (caves.length < g.pocketsMin) {
    const cave = carveFallbackCave(rng, depth, caves, spawn, false, g);
    if (!cave) break;
    caves.push(cave);
  }
  return { caves, sc: best.sc, sr: best.sr };
}

export function generateDigMine(seed: number, depth: number): DigPlan {
  const rng = floorRng(seed, 1000 + depth);
  const kinds: (MineBlockId | '')[] = new Array(DIG_COLS * DIG_ROWS).fill('stone');

  // (a) the dirt band and the bedrock border.
  for (let r = 0; r < DIG_ROWS; r++) {
    for (let c = 0; c < DIG_COLS; c++) {
      if (c === 0 || r === 0 || c === DIG_COLS - 1 || r === DIG_ROWS - 1) kinds[idx(c, r)] = 'bedrock';
      else if (r <= DIG_DIRT_BAND) kinds[idx(c, r)] = rng() < 0.3 ? 'clay' : 'dirt';
    }
  }

  // (b) the caves: chambers grown by the cellular automaton, rolled again until the count and the far cave hold (fallback: carved).
  const { caves, sc, sr } = rollCaves(rng, depth);
  const spawn = idx(sc, sr);
  for (const cave of caves) for (const cell of cave.cells) kinds[cell] = '';

  // (c) tunnels with plugs: every cave is a few blocks of digging from the network.
  const plugs = digTunnels(rng, kinds, caves);

  // (d) ore veins: random-walk blobs of one kind, the kinds by weight at this depth; then each cave type's own mix in its walls.
  const veins = veinWeights(depth);
  const veinCount = 28 + depth * 3;
  for (let v = 0; v < veinCount; v++) {
    const kind = pickWeighted(rng, veins).id;
    vein(rng, kinds, kind, rngInt(rng, 2, DIG_COLS - 3), rngInt(rng, DIG_DIRT_BAND + 1, DIG_ROWS - 3));
  }
  for (const cave of caves) {
    const mix = Object.entries(getMineCave(cave.type).blockMix) as [MineBlockId, number][];
    if (mix.length === 0) continue;
    const ring = new Set<number>();
    for (const cell of cave.cells) {
      const c = cell % DIG_COLS;
      const r = Math.floor(cell / DIG_COLS);
      for (const [dc, dr] of NEIGH) if (kinds[idx(c + dc, r + dr)] === 'stone') ring.add(idx(c + dc, r + dr));
    }
    const wall = [...ring].sort((x, y) => x - y);
    if (wall.length === 0) continue;
    for (const [kind, count] of mix) {
      const b = getMineBlock(kind);
      if (b.rare || b.unbreakable || (!b.filler && blockWeight(b, depth) <= 0)) continue;
      for (let v = 0; v < count; v++) {
        const at = rngPick(rng, wall);
        vein(rng, kinds, kind, at % DIG_COLS, Math.floor(at / DIG_COLS));
      }
    }
  }
  // A plug never needs the steel pickaxe.
  for (const cell of plugs) if (kinds[cell] !== '' && getMineBlock(kinds[cell] as MineBlockId).hard) kinds[cell] = 'stone';

  // (e) the exit portal: a random far cave cell (never buried: it is open floor, and nothing is placed on it).
  const exit = placePortal(rng, caves, spawn, kinds);

  // (f) the cheapest dig route; a hard block on it becomes stone (a bare-handed player always gets through).
  const route = cheapestRoute(kinds, spawn, exit) ?? [spawn, exit];
  for (const cell of route) if (kinds[cell] !== '' && getMineBlock(kinds[cell] as MineBlockId).hard) kinds[cell] = 'stone';
  const routeDist = distanceField(route);

  // (g) rare blocks: 0 to DIG_RARE_MAX, far from the route and the spawn, from the kinds this depth allows.
  const rares = rareWeights(depth);
  const rare: number[] = [];
  if (rares.length > 0) {
    const want = rngInt(rng, 0, DIG_RARE_MAX);
    for (let k = 0; k < want; k++) {
      for (let tries = 0; tries < 200; tries++) {
        const c = rngInt(rng, 2, DIG_COLS - 3);
        const r = rngInt(rng, DIG_DIRT_BAND + 1, DIG_ROWS - 3);
        const i = idx(c, r);
        if (kinds[i] === '' || kinds[i] === 'bedrock' || rare.includes(i)) continue;
        if (routeDist[i]! < DIG_RARE_ROUTE_GAP || blockSteps(i, spawn) < DIG_SPAWN_CLEAR + DIG_RARE_ROUTE_GAP) continue;
        kinds[i] = pickWeighted(rng, rares).id;
        rare.push(i);
        break;
      }
    }
  }

  const blocks: DungeonBlock[] = kinds.map((k) => (k === '' ? 'floor' : 'wall'));
  const farFromSpawn = (cell: number): boolean => blockSteps(cell, spawn) >= DIG_SPAWN_CLEAR;

  // (h) mobs and cave-in tiles per cave type (not in the spawn cave, not near the spawn, never on the exit).
  const enemies: Enemy[] = [];
  const hazards: DigHazard[] = [];
  const taken = new Set<number>([spawn, exit]);
  for (let i = 1; i < caves.length; i++) {
    const type = getMineCave(caves[i]!.type);
    const cells = caves[i]!.cells.filter((cell) => farFromSpawn(cell) && kinds[cell] === '');
    if (cells.length === 0) continue;
    const mobKinds = type.mobKinds ?? MINE_ENEMIES;
    const enemyCount = rngInt(rng, type.mobs[0], type.mobs[1]);
    for (let k = 0; k < enemyCount; k++) {
      const cell = rngPick(rng, cells);
      if (taken.has(cell)) continue;
      taken.add(cell);
      const at = blockCenter(cell % DIG_COLS, Math.floor(cell / DIG_COLS));
      enemies.push(makeEnemy(enemies.length + 1, rngPick(rng, mobKinds), depth, at.x, at.y));
    }
    const caveCount = rngInt(rng, type.caveins[0], type.caveins[1]);
    for (let k = 0; k < caveCount; k++) {
      const cell = rngPick(rng, cells);
      if (taken.has(cell)) continue;
      taken.add(cell);
      hazards.push({ c: cell % DIG_COLS, r: Math.floor(cell / DIG_COLS), kind: 'cavein', state: 'armed', crackMs: 0 });
    }
  }

  const pockets = caves.map((cv) => cv.rect);
  const map: DungeonMap = {
    seed,
    n: depth,
    round: 1,
    cols: DIG_COLS,
    rows: DIG_ROWS,
    blocks,
    rooms: pockets,
    caveTypes: caves.map((cv) => cv.type),
    spawn: blockCenter(sc, sr),
    exit: { c: exit % DIG_COLS, r: Math.floor(exit / DIG_COLS) },
    dig: true,
  };
  return { map, enemies, chests: [], rocks: [], dig: { depth, kinds, hits: {}, hazards, rare, rev: 0 }, route, pockets, caves, plugs };
}
