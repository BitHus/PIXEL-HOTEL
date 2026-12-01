import { describe, expect, it } from 'vitest';
import {
  CAVE_CAVEIN_FROM_DEPTH,
  CAVE_COLS,
  CAVE_FIRST_ORE,
  CAVE_FIRST_ORE_RADIUS,
  CAVE_LADDER_FAR_FRAC,
  CAVE_NODE_SPAWN_CLEAR,
  CAVE_ROWS,
  DIG_SPAWN_CLEAR,
} from '../config.ts';
import { generateCaveFloor, isRockKind, type CavePlan } from './caveGen.ts';
import { blockAt, floorStaysConnected } from './grid.ts';
import { getMineBlock, nodeWeights, type MineBlockId } from './mineBlocks.ts';
import { blockSteps } from './mineGen.ts';

const SEEDS = Array.from({ length: 50 }, (_, i) => 500 + i * 41);
const spawnCell = (p: CavePlan): number => {
  const b = blockAt(p.map.spawn);
  return b.r * CAVE_COLS + b.c;
};
const steps = (a: number, b: number): number => blockSteps(a, b, CAVE_COLS);
const NEIGH = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
const neighbours = (cell: number): number[] => {
  const c = cell % CAVE_COLS;
  const r = Math.floor(cell / CAVE_COLS);
  return NEIGH.filter(([dc, dr]) => c + dc >= 0 && r + dr >= 0 && c + dc < CAVE_COLS && r + dr < CAVE_ROWS).map(([dc, dr]) => (r + dr) * CAVE_COLS + c + dc);
};
/** Walking distance from the spawn over every non-bedrock cell (nodes counted as floor). */
function floorDist(p: CavePlan): Int32Array {
  const dist = new Int32Array(p.dig.kinds.length).fill(-1);
  const s = spawnCell(p);
  dist[s] = 0;
  const q = [s];
  for (let k = 0; k < q.length; k++) {
    for (const n of neighbours(q[k]!)) {
      if (p.dig.kinds[n] === 'bedrock' || dist[n] !== -1) continue;
      dist[n] = dist[q[k]!]! + 1;
      q.push(n);
    }
  }
  return dist;
}
const isOre = (k: MineBlockId | ''): boolean => k !== '' && k !== 'bedrock' && !getMineBlock(k).filler;

describe('generateCaveFloor', () => {
  it('is deterministic: the same seed and depth give the same floor; another seed or depth another', () => {
    const a = generateCaveFloor(42, 1);
    const b = generateCaveFloor(42, 1);
    expect(b.dig.kinds).toEqual(a.dig.kinds);
    expect(b.map).toEqual(a.map);
    expect(b.enemies).toEqual(a.enemies);
    expect(b.dig.hazards).toEqual(a.dig.hazards);
    expect(generateCaveFloor(43, 1).dig.kinds).not.toEqual(a.dig.kinds);
    expect(generateCaveFloor(42, 2).dig.kinds).not.toEqual(a.dig.kinds);
  });

  it('is a CAVE_COLS x CAVE_ROWS cave floor: a bedrock rim, nodes are walls, open floor elsewhere, flagged cave and dig', () => {
    for (const seed of SEEDS.slice(0, 20)) {
      const p = generateCaveFloor(seed, 3);
      expect(p.map.cols).toBe(CAVE_COLS);
      expect(p.map.rows).toBe(CAVE_ROWS);
      expect(p.map.dig).toBe(true);
      expect(p.map.cave).toBe(true);
      expect(p.dig.cave).toBe(true);
      expect(p.dig.broken).toBe(0);
      expect(p.dig.mobs).toBe(p.enemies.length);
      for (let i = 0; i < CAVE_COLS; i++) {
        for (const cell of [i, (CAVE_ROWS - 1) * CAVE_COLS + i, i * CAVE_COLS, i * CAVE_COLS + CAVE_COLS - 1]) expect(p.dig.kinds[cell]).toBe('bedrock');
      }
      p.dig.kinds.forEach((k, i) => expect(p.map.blocks[i]).toBe(k === '' ? 'floor' : 'wall'));
      expect(p.nodes.length).toBeGreaterThan(10);
      expect(p.chests).toEqual([]);
      expect(p.plugs).toEqual([]);
    }
  });

  it('keeps the open floor one piece (from the spawn) and every cave reachable', () => {
    for (const depth of [1, 4, 10]) {
      for (const seed of SEEDS) {
        const p = generateCaveFloor(seed, depth);
        const s = blockAt(p.map.spawn);
        expect(floorStaysConnected(p.map, new Set(), s)).toBe(true);
        const dist = floorDist(p);
        for (const cave of p.caves) expect(cave.cells.some((cell) => dist[cell]! >= 0)).toBe(true);
      }
    }
  });

  it('hides the ladder under a rock (never hard, ore or rare), reachable, far from the spawn; map.exit is its cell', () => {
    for (const depth of [1, 2, 6, 10]) {
      for (const seed of SEEDS) {
        const p = generateCaveFloor(seed, depth);
        const ladder = p.ladder;
        expect(p.dig.ladder).toBe(ladder);
        expect(p.map.exit).toEqual({ c: ladder % CAVE_COLS, r: Math.floor(ladder / CAVE_COLS) });
        const kind = p.dig.kinds[ladder]!;
        expect(isRockKind(kind)).toBe(true);
        expect(getMineBlock(kind as MineBlockId).hard).toBeFalsy();
        expect(p.map.blocks[ladder]).toBe('wall'); // the exit cannot be stood on until the rock breaks
        expect(neighbours(ladder).some((n) => p.dig.kinds[n] === '')).toBe(true); // a free side to dig it from
        const dist = floorDist(p);
        const max = Math.max(...dist);
        expect(dist[ladder]!).toBeGreaterThanOrEqual(CAVE_LADDER_FAR_FRAC * max);
        expect(p.route[0]).toBe(spawnCell(p));
        expect(p.route.at(-1)).toBe(ladder);
      }
    }
  });

  it('puts no node on the spawn, within CAVE_NODE_SPAWN_CLEAR of it, or on a tunnel cell', () => {
    for (const depth of [1, 5]) {
      for (const seed of SEEDS) {
        const p = generateCaveFloor(seed, depth);
        const s = spawnCell(p);
        const tunnels = new Set(p.tunnels);
        expect(p.dig.kinds[s]).toBe('');
        for (const cell of p.nodes) {
          expect(steps(cell, s)).toBeGreaterThan(CAVE_NODE_SPAWN_CLEAR);
          expect(tunnels.has(cell)).toBe(false);
        }
        expect(p.tunnels.length).toBeGreaterThan(0);
      }
    }
  });

  it('depth 1: at least CAVE_FIRST_ORE copper or coal nodes within CAVE_FIRST_ORE_RADIUS of the spawn', () => {
    for (const seed of SEEDS) {
      const p = generateCaveFloor(seed, 1);
      const s = spawnCell(p);
      const near = p.nodes.filter((cell) => steps(cell, s) <= CAVE_FIRST_ORE_RADIUS && (p.dig.kinds[cell] === 'copper' || p.dig.kinds[cell] === 'coal'));
      expect(near.length).toBeGreaterThanOrEqual(CAVE_FIRST_ORE);
    }
  });

  it('the ore share of the nodes rises with depth (averaged over 50 seeds)', () => {
    const share = (depth: number): number => {
      let ore = 0;
      let all = 0;
      for (const seed of SEEDS) {
        const p = generateCaveFloor(seed, depth);
        all += p.nodes.length;
        ore += p.nodes.filter((cell) => isOre(p.dig.kinds[cell]!)).length;
      }
      return ore / all;
    };
    const s1 = share(1);
    const s4 = share(4);
    const s8 = share(8);
    expect(s4).toBeGreaterThan(s1);
    expect(s8).toBeGreaterThan(s4);
  });

  it('puts no rare node in the entry cave; rares only from the depth that allows them, listed in dig.rare', () => {
    let rares = 0;
    for (const depth of [1, 3, 6, 10]) {
      for (const seed of SEEDS) {
        const p = generateCaveFloor(seed, depth);
        const entry = new Set(p.caves[0]!.cells);
        const found = p.nodes.filter((cell) => getMineBlock(p.dig.kinds[cell] as MineBlockId).rare);
        expect([...found].sort((a, b) => a - b)).toEqual([...p.dig.rare].sort((a, b) => a - b));
        for (const cell of found) expect(entry.has(cell)).toBe(false);
        if (depth === 1) expect(found).toEqual([]);
        rares += found.length;
      }
    }
    expect(rares).toBeGreaterThan(0);
  });

  it('enemies and cave-ins stand on free floor away from the spawn, never in the entry cave; no cave-ins before CAVE_CAVEIN_FROM_DEPTH', () => {
    let hazards = 0;
    let mobs = 0;
    for (const depth of [1, 2, 5]) {
      for (const seed of SEEDS) {
        const p = generateCaveFloor(seed, depth);
        const s = spawnCell(p);
        const entry = new Set(p.caves[0]!.cells);
        for (const e of p.enemies) {
          const b = blockAt(e);
          const cell = b.r * CAVE_COLS + b.c;
          expect(p.dig.kinds[cell]).toBe('');
          expect(entry.has(cell)).toBe(false);
          expect(steps(cell, s)).toBeGreaterThanOrEqual(DIG_SPAWN_CLEAR);
        }
        for (const h of p.dig.hazards) {
          const cell = h.r * CAVE_COLS + h.c;
          expect(p.dig.kinds[cell]).toBe('');
          expect(entry.has(cell)).toBe(false);
          expect(steps(cell, s)).toBeGreaterThanOrEqual(DIG_SPAWN_CLEAR);
        }
        if (depth < CAVE_CAVEIN_FROM_DEPTH) expect(p.dig.hazards).toEqual([]);
        hazards += p.dig.hazards.length;
        mobs += p.enemies.length;
      }
    }
    expect(hazards).toBeGreaterThan(0);
    expect(mobs).toBeGreaterThan(0);
  });
});

describe('nodeWeights', () => {
  it('gives the rock kinds (stone, dirt, clay) by depth: stone grows, the clods shrink, never below 0', () => {
    const w = (depth: number, id: MineBlockId): number => nodeWeights(depth).find((x) => x.id === id)?.weight ?? 0;
    expect(nodeWeights(1).map((x) => x.id).sort()).toEqual(['clay', 'dirt', 'stone']);
    expect(w(5, 'stone')).toBeGreaterThan(w(1, 'stone'));
    expect(w(5, 'dirt')).toBeLessThan(w(1, 'dirt'));
    expect(w(1, 'dirt') + w(1, 'clay')).toBeGreaterThan(w(1, 'stone')); // clods are most of the floor at first
    for (let d = 1; d <= 30; d++) for (const x of nodeWeights(d)) expect(x.weight).toBeGreaterThan(0);
  });
});
