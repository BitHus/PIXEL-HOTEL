// MINE CAVES (docs/PLAN-MINE-CAVES.md, slice 1): one depth of the mine is a CAVE FLOOR. generateCaveFloor(seed, depth) is pure: the
// same seed and depth give the same floor. It reuses the dig mine's organic cave generator (mineGen.ts: chambers, cellular automaton,
// regions, wiggly tunnels) on CAVE_COLS x CAVE_ROWS. Steps: (a) 3 to 5 caves (the entry cave = spawn), every other cell is bedrock
// (the RIM); (b) every cave joins the network by an OPEN tunnel CAVE_TUNNEL_WIDTH wide; (c) NODES (mineBlocks.json kinds) stand on
// floor cells: depth 1 first ore near the spawn, ore by veinWeights, each cave type's blockMix, rocks by nodeWeights, 0..DIG_RARE_MAX
// rares outside the entry cave; never on or near the spawn, never on a tunnel, and the open floor stays one piece; (d) the LADDER
// hides under one rock node far from the spawn (map.exit = its cell, 'wall' until it breaks); (e) mobs and (from depth 2) cave-ins
// per cave type, away from the spawn. The result is a DigPlan with dig.cave and map.cave set, so step.ts and mineStep.ts run it.

import {
  CAVE_CAVEIN_FROM_DEPTH,
  CAVE_CLUMP_CHANCE,
  CAVE_COLS,
  CAVE_FAR_DIST,
  CAVE_FIRST_ORE,
  CAVE_FIRST_ORE_RADIUS,
  CAVE_LADDER_FAR_FRAC,
  CAVE_NODE_FILL,
  CAVE_NODE_FILL_MAX,
  CAVE_NODE_FILL_PER_DEPTH,
  CALM_OPEN_NODE_EVERY,
  CALM_SPAWN_CLEAR,
  CAVE_NODE_SPAWN_CLEAR,
  CAVE_GUARDIAN_EVERY,
  CAVE_GUARDIAN_HP_MULT,
  CAVE_GUARDIAN_KIND,
  CAVE_LODE_BUDGET_MULT,
  CAVE_LODE_FROM_DEPTH,
  CAVE_LODE_MAX,
  CAVE_LODE_MIN,
  CAVE_LODE_TWO_FROM,
  CAVE_ORE_SHARE,
  CAVE_ORE_SHARE_MAX,
  CAVE_ORE_SHARE_PER_DEPTH,
  CAVE_POCKETS_MAX,
  CAVE_POCKETS_MIN,
  CAVE_ROWS,
  CAVE_SIZE_SCALE,
  CAVE_TUNNEL_WIDTH,
  DIG_RARE_MAX,
  DIG_SPAWN_CLEAR,
  FINDS_SPAWN_CLEAR,
  MINE_ENEMIES,
  MINE_SEAM_NODES_MAX,
  MINE_SEAM_NODES_MIN,
  MINE_SEAM_TRIES,
} from '../config.ts';
import { MINE_DAY_ONE_MULT, MINE_DAY_VEIN, MINE_PLAN_CELLS } from '../config/mine.ts';
import { mineShapeOf, planCaves } from './cavePlans.ts';
import { mineDayOf, mineMoodOf } from './mineVariety.ts';
import type { MineSeam } from './mineSeam.ts';
import { rngInt, rngPick } from '../rng.ts';
import type { Rng } from '../types.ts';
import { blockCenter } from './grid.ts';
import { floorRng, makeEnemy } from './layoutCommon.ts';
import { blockWeight, getMineBlock, nodeWeights, rareWeights, veinWeights, type MineBlockId } from './mineBlocks.ts';
import { getMineCave } from './mineCaves.ts';
import { placeRockFinds } from './rockFinds.ts';
import { planVault } from './mineBands.ts';
import { blockSteps, cheapestRoute, inBand, NEIGH, NEIGH8, pickWeighted, rollCaves, wigglePath, type DigCave, type DigPlan, type GenGeom } from './mineGen.ts';
import type { DigHazard, DigState, DungeonBlock, DungeonMap, Enemy } from './run.ts';

/** The cave floor's geometry: a 2-block bedrock rim all round (caves open inside it). */
export const CAVE_GEOM: GenGeom = {
  cols: CAVE_COLS,
  rows: CAVE_ROWS,
  cMin: 2,
  cMax: CAVE_COLS - 3,
  rMin: 2,
  rMax: CAVE_ROWS - 3,
  pocketsMin: CAVE_POCKETS_MIN,
  pocketsMax: CAVE_POCKETS_MAX,
  farDist: CAVE_FAR_DIST,
  sizeScale: CAVE_SIZE_SCALE,
};

/** A generated cave floor: the dig plan (plugs empty) plus what tests and art may want. */
export interface CavePlan extends DigPlan {
  /** The open tunnel cells that are not cave cells (no node, enemy or hazard stands there). */
  tunnels: number[];
  /** Every node cell (rocks, ore, rares; the ladder rock included), ascending. */
  nodes: number[];
  /** The ladder rock's cell (= map.exit). */
  ladder: number;
  /** GP3-8: the lode veins (connected ore nodes of one kind, 5 to 8 each), ascending cells. */
  lodes: number[][];
}

/** Nodes per floor cell at a depth. */
export const caveNodeFill = (depth: number): number => Math.min(CAVE_NODE_FILL_MAX, CAVE_NODE_FILL + CAVE_NODE_FILL_PER_DEPTH * Math.max(0, depth - 1));
/** The ore share of the nodes at a depth. */
export const caveOreShare = (depth: number): number => Math.min(CAVE_ORE_SHARE_MAX, CAVE_ORE_SHARE + CAVE_ORE_SHARE_PER_DEPTH * Math.max(0, depth - 1));

/** A ROCK node (may hide the ladder): a filler kind (stone, dirt, clay), never hard, ore or rare. */
export const isRockKind = (kind: MineBlockId | ''): boolean => kind !== '' && getMineBlock(kind).filler === true && !getMineBlock(kind).hard;

/** Water is 'bedrock' to every rule; while rooms and veins are cut into the ROCK it counts as something no one digs. */
export const maskWater = (kinds: readonly (MineBlockId | '')[], water: readonly number[] | undefined): (MineBlockId | '')[] => {
  const out = kinds.slice();
  for (const i of water ?? []) out[i] = 'hollow_chest';
  return out;
};

function shuffled<T>(rng: Rng, list: readonly T[]): T[] {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** The node layer under construction: the open floor, which cells hold a node, and the connectivity check. */
class NodeLayer {
  readonly kinds: (MineBlockId | '')[];
  private readonly g = CAVE_GEOM;
  constructor(
    readonly open: Uint8Array,
    readonly tunnel: Uint8Array,
    readonly spawn: number,
  ) {
    this.kinds = Array.from(open, (o) => (o ? '' : 'bedrock'));
  }
  /** Open floor without a node. */
  free(cell: number): boolean {
    return this.open[cell] === 1 && this.kinds[cell] === '';
  }
  /** The open floor (cells without a node) stays one piece when `cell` gets a node. */
  private staysConnected(cell: number): boolean {
    const { cols, rows } = this.g;
    // 1 = free and not reached yet.
    const left = new Uint8Array(cols * rows);
    let total = 0;
    for (let i = 0; i < this.kinds.length; i++) {
      if (i === cell || !this.free(i)) continue;
      left[i] = 1;
      total++;
    }
    left[this.spawn] = 0;
    const stack = [this.spawn];
    let n = 0;
    const visit = (j: number): void => {
      if (!left[j]) return;
      left[j] = 0;
      stack.push(j);
    };
    while (stack.length > 0) {
      const i = stack.pop()!;
      n++;
      const c = i % cols;
      if (c + 1 < cols) visit(i + 1);
      if (c > 0) visit(i - 1);
      visit(i + cols);
      visit(i - cols);
    }
    return n === total;
  }
  /** Can a node stand here: free floor, not a tunnel, not within CAVE_NODE_SPAWN_CLEAR of the spawn, the floor stays one piece. */
  canHost(cell: number): boolean {
    if (!this.free(cell) || this.tunnel[cell] || blockSteps(cell, this.spawn, this.g.cols) <= CAVE_NODE_SPAWN_CLEAR) return false;
    return this.staysConnected(cell);
  }
  /** Places a node if it can stand there. */
  put(cell: number, kind: MineBlockId): boolean {
    if (!this.canHost(cell)) return false;
    this.kinds[cell] = kind;
    return true;
  }
  /** Places a node and, with CAVE_CLUMP_CHANCE, 1 to 2 more of its kind next to it. Returns how many were placed. */
  putClump(rng: Rng, cell: number, kind: MineBlockId, allowed: (cell: number) => boolean): number {
    if (!this.put(cell, kind)) return 0;
    let n = 1;
    if (rng() >= CAVE_CLUMP_CHANCE) return n;
    const more = rngInt(rng, 1, 2);
    const { cols } = this.g;
    const c = cell % cols;
    const r = (cell - c) / cols;
    for (const [dc, dr] of shuffled(rng, NEIGH)) {
      if (n > more) break;
      if (!inBand(this.g, c + dc, r + dr)) continue;
      const j = (r + dr) * cols + c + dc;
      if (allowed(j) && this.put(j, kind)) n++;
    }
    return n;
  }
}

/** (b) Opens a tunnel between every cave and the network (nearest joined cave first, by anchor cells), CAVE_TUNNEL_WIDTH wide. */
function openTunnels(rng: Rng, open: Uint8Array, caves: readonly DigCave[]): Uint8Array {
  const g = CAVE_GEOM;
  const tunnel = new Uint8Array(open.length);
  const anchor = caves.map((cv) => cv.cells[Math.floor(cv.cells.length / 2)]!);
  const joined = [0];
  const rest = caves.map((_, i) => i).slice(1);
  while (rest.length > 0) {
    let best = Infinity;
    let a = 0;
    let b = rest[0]!;
    for (const x of joined) {
      for (const y of rest) {
        const d = blockSteps(anchor[x]!, anchor[y]!, g.cols);
        if (d < best) {
          best = d;
          a = x;
          b = y;
        }
      }
    }
    rest.splice(rest.indexOf(b), 1);
    joined.push(b);
    for (const cell of [anchor[a]!, ...wigglePath(rng, anchor[a]!, anchor[b]!, g)]) {
      const c0 = cell % g.cols;
      const r0 = Math.floor(cell / g.cols);
      for (let dr = 0; dr < CAVE_TUNNEL_WIDTH; dr++) {
        for (let dc = 0; dc < CAVE_TUNNEL_WIDTH; dc++) {
          if (!inBand(g, c0 + dc, r0 + dr)) continue;
          const k = (r0 + dr) * g.cols + c0 + dc;
          if (open[k]) continue;
          open[k] = 1;
          tunnel[k] = 1;
        }
      }
    }
  }
  return tunnel;
}

/** Walking distance (4 directions, over open floor, nodes counted as floor) from the spawn; -1 = not reachable. */
function floorDistances(open: Uint8Array, spawn: number): Int32Array {
  const { cols, rows } = CAVE_GEOM;
  const dist = new Int32Array(open.length).fill(-1);
  dist[spawn] = 0;
  const queue = [spawn];
  for (let k = 0; k < queue.length; k++) {
    const cell = queue[k]!;
    const c = cell % cols;
    const r = (cell - c) / cols;
    for (const [dc, dr] of NEIGH) {
      const nc = c + dc;
      const nr = r + dr;
      if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
      const n = nr * cols + nc;
      if (!open[n] || dist[n] !== -1) continue;
      dist[n] = dist[cell]! + 1;
      queue.push(n);
    }
  }
  return dist;
}

/** True when a cell has a 4-neighbour of open floor without a node (so the player can stand next to it and dig). */
function hasFreeNeighbour(layer: NodeLayer, cell: number): boolean {
  const { cols, rows } = CAVE_GEOM;
  const c = cell % cols;
  const r = (cell - c) / cols;
  return NEIGH.some(([dc, dr]) => {
    const nc = c + dc;
    const nr = r + dr;
    return nc >= 0 && nr >= 0 && nc < cols && nr < rows && layer.free(nr * cols + nc);
  });
}

/** `seam` (RT3, mineSeam.ts): the day's seam; it changes only the floor of its own depth. `varied`: a drawn shape and the floor's own ore day
 *  (mineVariety.ts); without it the rolled caves, as before. `bold`: the floor under the bold shaft, another one than under the calm.
 *  `calm` (THE CALM MINE, 29 Dec): ore and rock lie against the cave's wall, so the middle and the place you come down stay open to walk. */
export function generateCaveFloor(seed: number, depth: number, seam: Pick<MineSeam, 'depth' | 'kind'> | null = null, varied = false, bold = false, calm = false): CavePlan {
  const g = CAVE_GEOM;
  const rng = floorRng(seed, 2000 + depth);

  // (a) the caves; every other cell is the bedrock rim.
  const mood = mineMoodOf(seed);
  const shape = varied ? mineShapeOf(seed, depth, mood, bold) : 'mixed';
  const day = varied ? mineDayOf(seed, depth, bold) : 'even';
  const drawn = shape === 'mixed' ? null : planCaves(rng, depth, shape, mood, g);
  const rolled = drawn ?? rollCaves(rng, depth, g);
  const caves: DigCave[] = rolled.caves.map((cv) => ({ ...cv, cells: [...cv.cells] }));
  const spawn = rolled.sr * g.cols + rolled.sc;
  const open = new Uint8Array(g.cols * g.rows);
  for (const cave of caves) for (const cell of cave.cells) open[cell] = 1;

  // (b) open tunnels: every cave is walkable from the spawn.
  const tunnel = drawn?.tunnel ?? openTunnels(rng, open, caves);
  if (drawn) tunnel.forEach((t, k) => t && (open[k] = 1));
  const inSpawnCave = new Uint8Array(open.length);
  for (const cell of caves[0]!.cells) inSpawnCave[cell] = 1;

  // (c1) depth 1: the first ore (copper or coal) within CAVE_FIRST_ORE_RADIUS of the spawn. When the entry cave has no room for
  // it, the diamond of that radius round the spawn is opened (it joins the entry cave) and the ore placed again.
  let layer = new NodeLayer(open, tunnel, spawn);
  const near = (cell: number): boolean => blockSteps(cell, spawn, g.cols) <= CAVE_FIRST_ORE_RADIUS;
  const firstKinds = veinWeights(1).filter((v) => v.id === 'copper' || v.id === 'coal');
  const placeFirstOre = (): number => {
    let n = 0;
    const ring = shuffled(
      rng,
      layer.kinds.flatMap((_, cell) => (near(cell) && layer.free(cell) ? [cell] : [])),
    );
    for (const cell of ring) {
      if (n >= CAVE_FIRST_ORE) break;
      if (layer.put(cell, pickWeighted(rng, firstKinds).id)) n++;
    }
    return n;
  };
  let firstOre = 0;
  if (depth === 1) {
    firstOre = placeFirstOre();
    if (firstOre < CAVE_FIRST_ORE) {
      const sc = spawn % g.cols;
      const sr = Math.floor(spawn / g.cols);
      for (let r = sr - CAVE_FIRST_ORE_RADIUS; r <= sr + CAVE_FIRST_ORE_RADIUS; r++) {
        for (let c = sc - CAVE_FIRST_ORE_RADIUS; c <= sc + CAVE_FIRST_ORE_RADIUS; c++) {
          if (!inBand(g, c, r) || Math.abs(c - sc) + Math.abs(r - sr) > CAVE_FIRST_ORE_RADIUS) continue;
          const k = r * g.cols + c;
          open[k] = 1;
          tunnel[k] = 0;
          if (drawn) drawn.water[k] = 0;
          if (!inSpawnCave[k]) caves[0]!.cells.push(k);
          inSpawnCave[k] = 1;
        }
      }
      caves[0]!.cells.sort((a, b) => a - b);
      for (let i = 1; i < caves.length; i++) caves[i]!.cells = caves[i]!.cells.filter((cell) => !inSpawnCave[cell]);
      layer = new NodeLayer(open, tunnel, spawn);
      firstOre = placeFirstOre();
    }
  }

  // (c2) the node budget for this depth.
  let floorCells = 0;
  for (const o of open) floorCells += o;
  const total = Math.round(caveNodeFill(depth) * (drawn ? MINE_PLAN_CELLS.base + MINE_PLAN_CELLS.share * floorCells : floorCells));
  const oreWanted = Math.round(total * caveOreShare(depth));
  const anywhere = (): boolean => true;
  let placed = firstOre;
  let ore = firstOre;
  const order = shuffled(
    rng,
    layer.kinds.flatMap((_, cell) => (open[cell] ? [cell] : [])),
  );
  if (calm) {
    // Against the wall first, every CALM_OPEN_NODE_EVERYth cell from the open; close to the start last.
    const wall = (cell: number): boolean => NEIGH8.some(([dc, dr]) => !open[cell + dr * g.cols + dc]);
    const clear = (cell: number): boolean => blockSteps(cell, spawn, g.cols) > CALM_SPAWN_CLEAR;
    const edge = order.filter((cell) => clear(cell) && wall(cell));
    const middle = order.filter((cell) => clear(cell) && !wall(cell));
    const rest = order.filter((cell) => !clear(cell));
    order.length = 0;
    let e = 0;
    let m = 0;
    while (e < edge.length || m < middle.length) {
      const inOpen = m < middle.length && (e >= edge.length || (order.length + 1) % CALM_OPEN_NODE_EVERY === 0);
      order.push(inOpen ? middle[m++]! : edge[e++]!);
    }
    order.push(...rest);
  }
  let cursor = 0;
  /** The next cell of the shuffled floor that can hold a node (null when none is left). */
  const nextCell = (ok: (cell: number) => boolean = anywhere): number | null => {
    for (let tries = 0; tries < order.length; tries++) {
      const cell = order[cursor % order.length]!;
      cursor++;
      if (ok(cell) && layer.canHost(cell)) return cell;
    }
    return null;
  };

  /** A connected vein of `want` nodes of one kind from the next free cell (null when no cell can start it). */
  const growVein = (kind: MineBlockId, want: number): number[] | null => {
    const start = nextCell();
    if (start === null || !layer.put(start, kind)) return null;
    const vein = [start];
    for (let head = 0; head < vein.length && vein.length < want; head++) {
      const c = vein[head]! % g.cols;
      const r0 = Math.floor(vein[head]! / g.cols);
      for (const [dc, dr] of shuffled(rng, NEIGH)) {
        if (vein.length >= want) break;
        if (!inBand(g, c + dc, r0 + dr)) continue;
        const j = (r0 + dr) * g.cols + c + dc;
        if (layer.put(j, kind)) vein.push(j);
      }
    }
    return vein;
  };

  // (c3s) RT3 TODAY'S SEAM (mineSeam.ts): on the day's seam depth one extra vein of the seam ore, OUT OF the same ore budget
  // (no extra ore per floor). Only on that depth: every other floor's rolls stay as they were.
  const one = day === 'one' ? pickWeighted(rng, veinWeights(depth).filter((v) => !getMineBlock(v.id).hard)).id : null;
  const veins = veinWeights(depth).map((v) => (v.id === one ? { ...v, weight: v.weight * MINE_DAY_ONE_MULT } : v));
  const lodes: number[][] = [];
  let seamCells: number[] | null = null;
  if (seam && seam.depth === depth && veins.some((v) => v.id === seam.kind) && ore < oreWanted) {
    // D4: never shorter than MINE_SEAM_NODES_MIN (a small floor's ore budget may run a node or two over for the seam).
    const want = Math.min(rngInt(rng, MINE_SEAM_NODES_MIN, MINE_SEAM_NODES_MAX), Math.max(MINE_SEAM_NODES_MIN, oreWanted - ore));
    // A start in a cramped corner grows a short vein: take it back and try the next free cell (up to MINE_SEAM_TRIES starts).
    let vein = growVein(seam.kind, want);
    for (let tries = 1; tries < MINE_SEAM_TRIES && (vein === null || vein.length < want); tries++) {
      for (const c of vein ?? []) layer.kinds[c] = '';
      vein = growVein(seam.kind, want);
    }
    if (vein) {
      seamCells = vein.sort((a, b) => a - b);
      if (vein.length >= CAVE_LODE_MIN) lodes.push(seamCells);
      ore += Math.round(vein.length * CAVE_LODE_BUDGET_MULT);
      placed += vein.length;
    }
  }

  // (c3a) GP3-8 lode veins: connected ore nodes of one kind (5 to 8), counted in the ore budget so the ore per floor stays the same.
  const lodeCount = depth < CAVE_LODE_FROM_DEPTH || day === 'scatter' ? 0 : day === 'vein' ? 1 : depth >= CAVE_LODE_TWO_FROM ? 2 : 1;
  for (let k = 0; k < lodeCount && veins.length > 0 && ore < oreWanted; k++) {
    const kind = pickWeighted(rng, veins).id;
    const want = Math.min(day === 'vein' ? rngInt(rng, ...MINE_DAY_VEIN) : rngInt(rng, CAVE_LODE_MIN, CAVE_LODE_MAX), oreWanted - ore);
    const vein = growVein(kind, want);
    if (!vein) continue;
    if (vein.length >= CAVE_LODE_MIN) lodes.push(vein.sort((a, b) => a - b));
    ore += Math.round(vein.length * CAVE_LODE_BUDGET_MULT);
    placed += vein.length;
  }

  // (c3) ore by the vein weights of the depth (hard mithril too: it only needs the steel pickaxe; it never hides the ladder).
  while (ore < oreWanted && veins.length > 0) {
    const cell = nextCell();
    if (cell === null) break;
    const kind = pickWeighted(rng, veins).id;
    const n = day === 'scatter' ? Number(layer.put(cell, kind)) : layer.putClump(rng, cell, kind, anywhere);
    ore += n;
    placed += n;
  }

  // (c4) each cave type's blockMix: extra nodes of that kind inside that cave.
  caves.forEach((cave, i) => {
    const mix = Object.entries(getMineCave(cave.type).blockMix) as [MineBlockId, number][];
    const mine = new Set(cave.cells);
    for (const [kind, count] of mix) {
      const b = getMineBlock(kind);
      if (b.rare || b.unbreakable || (!b.filler && blockWeight(b, depth) <= 0)) continue;
      for (let k = 0; k < count; k++) {
        const cell = nextCell((x) => mine.has(x) && (i > 0 || !b.hard));
        if (cell === null) break;
        placed += layer.putClump(rng, cell, kind, (x) => mine.has(x));
      }
    }
  });

  // (c5) rocks until the budget is full.
  const rocks = nodeWeights(depth);
  while (placed < total && rocks.length > 0) {
    const cell = nextCell();
    if (cell === null) break;
    placed += layer.putClump(rng, cell, pickWeighted(rng, rocks).id, anywhere);
  }

  // (c6) rares: 0 to DIG_RARE_MAX, never in the entry cave, never near the spawn.
  const rare: number[] = [];
  const rares = rareWeights(depth);
  if (rares.length > 0) {
    const want = rngInt(rng, 0, DIG_RARE_MAX);
    for (let k = 0; k < want; k++) {
      const cell = nextCell((x) => !inSpawnCave[x] && blockSteps(x, spawn, g.cols) >= DIG_SPAWN_CLEAR);
      if (cell === null) break;
      layer.put(cell, pickWeighted(rng, rares).id);
      rare.push(cell);
    }
  }

  // (d) the ladder: under a rock node at a walking distance >= CAVE_LADDER_FAR_FRAC of the farthest floor cell, with a free side.
  const dist = floorDistances(open, spawn);
  let maxDist = 0;
  for (const d of dist) maxDist = Math.max(maxDist, d);
  const farEnough = (cell: number): boolean => dist[cell]! >= CAVE_LADDER_FAR_FRAC * maxDist;
  const rockPool = layer.kinds.flatMap((k, cell) => (isRockKind(k) && farEnough(cell) && hasFreeNeighbour(layer, cell) ? [cell] : []));
  let ladder: number;
  if (rockPool.length > 0) ladder = rngPick(rng, rockPool);
  else {
    // No rock far enough: a new stone goes on the farthest-first free cell that can hold one.
    const spots = layer.kinds
      .flatMap((_, cell) => (dist[cell]! >= 0 && layer.free(cell) ? [cell] : []))
      .sort((a, b) => dist[b]! - dist[a]! || a - b);
    const spot = spots.find((cell) => layer.canHost(cell) && hasFreeNeighbour(layer, cell));
    if (spot !== undefined) {
      layer.put(spot, 'stone');
      ladder = spot;
    } else {
      // Never in practice (no far rock, no far cell that can hold one): the farthest rock with a free side.
      ladder = layer.kinds
        .flatMap((k, cell) => (isRockKind(k) && hasFreeNeighbour(layer, cell) ? [cell] : []))
        .sort((a, b) => dist[b]! - dist[a]! || a - b)[0]!;
    }
  }
  const kinds = layer.kinds;

  // (e) mobs and cave-in tiles per cave type: not in the entry cave, not near the spawn, only on free floor.
  const enemies: Enemy[] = [];
  const hazards: DigHazard[] = [];
  const taken = new Set<number>([spawn, ladder]);
  for (let i = 1; i < caves.length; i++) {
    const type = getMineCave(caves[i]!.type);
    const cells = caves[i]!.cells.filter((cell) => kinds[cell] === '' && !inSpawnCave[cell] && blockSteps(cell, spawn, g.cols) >= DIG_SPAWN_CLEAR);
    if (cells.length === 0) continue;
    const mobKinds = type.mobKinds ?? MINE_ENEMIES;
    const enemyCount = rngInt(rng, type.mobs[0], type.mobs[1]);
    for (let k = 0; k < enemyCount; k++) {
      const cell = rngPick(rng, cells);
      if (taken.has(cell)) continue;
      taken.add(cell);
      const at = blockCenter(cell % g.cols, Math.floor(cell / g.cols));
      enemies.push(makeEnemy(enemies.length + 1, rngPick(rng, mobKinds), depth, at.x, at.y));
    }
    if (depth < CAVE_CAVEIN_FROM_DEPTH) continue;
    const caveCount = rngInt(rng, type.caveins[0], type.caveins[1]);
    for (let k = 0; k < caveCount; k++) {
      const cell = rngPick(rng, cells);
      if (taken.has(cell)) continue;
      taken.add(cell);
      hazards.push({ c: cell % g.cols, r: Math.floor(cell / g.cols), kind: 'cavein', state: 'armed', crackMs: 0 });
    }
  }

  // (f) GP3-8 CAVE GUARDIAN: every CAVE_GUARDIAN_EVERY-th depth one existing enemy kind (hp x CAVE_GUARDIAN_HP_MULT) stands on the free cell
  // next to the ladder rock (the rock stays shut while it lives, mineStep); a seeded pick, so the same floor has the same guardian.
  let guardian: DigState['guardian'];
  if (depth % CAVE_GUARDIAN_EVERY === 0) {
    const c = ladder % g.cols;
    const r0 = Math.floor(ladder / g.cols);
    const open4 = NEIGH.map(([dc, dr]) => (r0 + dr) * g.cols + c + dc).filter((j) => inBand(g, j % g.cols, Math.floor(j / g.cols)) && layer.free(j) && !taken.has(j));
    // D4: never in the entry cave (a ladder at the entry cave's edge put it there once the ore share fell): then no guardian here.
    const sides = open4.filter((j) => !inSpawnCave[j]);
    if (sides.length > 0) {
      const cell = rngPick(rng, sides);
      const base = makeEnemy(enemies.length + 1, CAVE_GUARDIAN_KIND, depth, 0, 0);
      const hp = base.hp * CAVE_GUARDIAN_HP_MULT;
      const at = blockCenter(cell % g.cols, Math.floor(cell / g.cols));
      enemies.push({ ...base, hp, maxHp: hp, x: at.x, y: at.y });
      guardian = { id: base.id, phase: 1 };
    }
  }

  // (g) D4 M2 finds in the rock (rockFinds.ts, own rng: every node, the ladder and the mobs above stay as they were; a crate only turns
  // the ore nodes it packs into stone).
  const found = placeRockFinds(seed, depth, { kinds, cols: g.cols, rare, ladder, veins: [...lodes.flat(), ...(seamCells ?? [])], spawn });
  for (let i = 0; i < kinds.length; i++) kinds[i] = found.kinds[i]!;
  // (h) D12 M4: a cracked wall in a bedrock notch hiding a 2 x 2 vault (mineBands.ts, own rng; nothing above moves).
  const water = drawn ? Array.from(drawn.water).flatMap((w, i) => (w && kinds[i] === 'bedrock' ? [i] : [])) : [];
  const vault = planVault(seed, depth, maskWater(kinds, water), g.cols, g.rows, spawn, FINDS_SPAWN_CLEAR);
  if (vault) {
    kinds[vault.wall] = 'stone';
    found.finds[vault.wall] = { kind: 'vault', cells: vault.cells };
  }
  const finds = Object.keys(found.finds).length > 0 ? found.finds : null;

  const blocks: DungeonBlock[] = kinds.map((k) => (k === '' ? 'floor' : 'wall'));
  const pockets = caves.map((cv) => cv.rect);
  const map: DungeonMap = {
    seed,
    n: depth,
    round: 1,
    cols: g.cols,
    rows: g.rows,
    blocks,
    rooms: pockets,
    caveTypes: caves.map((cv) => cv.type),
    spawn: blockCenter(spawn % g.cols, Math.floor(spawn / g.cols)),
    exit: { c: ladder % g.cols, r: Math.floor(ladder / g.cols) },
    dig: true,
    cave: true,
  };
  const route = cheapestRoute(kinds, spawn, ladder, g) ?? [spawn, ladder];
  const nodes = kinds.flatMap((k, cell) => (k !== '' && k !== 'bedrock' ? [cell] : []));
  const tunnels = Array.from(tunnel).flatMap((t, cell) => (t ? [cell] : []));
  return {
    map,
    enemies,
    chests: [],
    rocks: [],
    dig: { depth, kinds, hits: {}, hazards, rare, rev: 0, cave: true, ...(varied ? { shape, day } : {}), ...(water.length > 0 ? { water } : {}), ladder, broken: 0, mobs: enemies.length, lodes, ...(guardian ? { guardian } : {}), ...(seamCells ? { seam: seamCells } : {}), ...(finds ? { finds } : {}) },
    route,
    pockets,
    caves,
    plugs: [],
    tunnels,
    nodes,
    ladder,
    lodes,
  };
}
