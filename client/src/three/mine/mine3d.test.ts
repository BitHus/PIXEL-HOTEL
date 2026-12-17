import { describe, expect, it } from 'vitest';
import { DUNGEON_BLOCK, MINE_BLOCKS, MINE_CAVES, generateCaveFloor, generateDigMine, type DungeonRun } from '@pixel-hotel/shared';
import { caveFloorCells, cellAtPx, cutsView, diggableCell, isCaveRun, kindCounts, ladderOpen, nodeCells, nodeCounts, nodeLook, rimCells, rimChunkOf, RIM_CHUNK, ROCK_CUT_H, ROCK_FRONT_H, ROCK_H, rockFace, rockHeight, rockTimber, seenCells } from './mineLayout.ts';
import { caveLightLook, mineBlockLook } from './mineLooks.ts';

function digRun(): DungeonRun {
  const plan = generateDigMine(1234, 1);
  return { map: plan.map, dig: plan.dig } as unknown as DungeonRun;
}

describe('3D mine looks', () => {
  it('every mine kind has a look, ores look different from stone', () => {
    const keys = new Set(MINE_BLOCKS.map((b) => mineBlockLook(b.id).key));
    expect(keys.size).toBe(MINE_BLOCKS.length);
  });
  it('every cave light hint maps to a light or to darkness', () => {
    for (const c of MINE_CAVES) {
      const l = caveLightLook(c.light);
      if (c.light === 'dark') expect(l).toBeNull();
      else expect(l?.intensity).toBeGreaterThan(0);
    }
  });
});

describe('3D mine layout', () => {
  it('groups only seen cells; kinds counted over the whole floor', () => {
    const run = digRun();
    const counts = kindCounts(run);
    const solidTotal = [...counts.values()].reduce((a, b) => a + b, 0);
    expect(solidTotal).toBe(run.dig!.kinds.filter(Boolean).length);
    const seen = new Set([0, 1, 2, run.map.cols * 10 + 10]);
    const { solid, open } = seenCells(run, seen);
    const n = [...solid.values()].reduce((a, l) => a + l.length, 0) + open.length;
    expect(n).toBeLessThanOrEqual(seen.size);
  });
  it('cuts walls between the avatar and the camera only', () => {
    const g = { x: 0, z: 1 }; // camera toward +z
    expect(cutsView(5, 6, 5.5, 5.5, g)).toBe(true); // one cell toward the camera
    expect(cutsView(5, 4, 5.5, 5.5, g)).toBe(false); // behind the avatar
    expect(cutsView(9, 6, 5.5, 5.5, g)).toBe(false); // far to the side
  });
  it('a tap cell is diggable only when seen, solid and not bedrock', () => {
    const run = digRun();
    const cell = run.dig!.kinds.findIndex((k) => k && k !== 'bedrock');
    const c = cell % run.map.cols;
    const r = Math.floor(cell / run.map.cols);
    expect(cellAtPx(run, (c + 0.5) * DUNGEON_BLOCK, (r + 0.5) * DUNGEON_BLOCK)).toBe(cell);
    expect(diggableCell(run, cell, new Set())).toBeNull();
    expect(diggableCell(run, cell, new Set([cell]))).toBe(cell);
    const bed = run.dig!.kinds.findIndex((k) => k === 'bedrock');
    if (bed >= 0) expect(diggableCell(run, bed, new Set([bed]))).toBeNull();
    expect(cellAtPx(run, -5, 10)).toBeNull();
  });
});

function caveRun(seed = 77, depth = 2): DungeonRun {
  const plan = generateCaveFloor(seed, depth);
  return { map: plan.map, dig: plan.dig } as unknown as DungeonRun;
}

describe('3D cave layout (MINE CAVES slice 2)', () => {
  const run = caveRun();
  const all = new Set(run.dig!.kinds.map((_, i) => i));
  it('a cave floor is told from an old dig run', () => {
    expect(isCaveRun(run)).toBe(true);
    expect(isCaveRun(digRun())).toBe(false);
  });
  it('rims are bedrock cells touching floor or a node, nothing else', () => {
    const rims = rimCells(run, all);
    expect(rims.length).toBeGreaterThan(20);
    const { cols } = run.map;
    for (const cell of rims) {
      expect(run.dig!.kinds[cell]).toBe('bedrock');
      const around = [-cols - 1, -cols, -cols + 1, -1, 1, cols - 1, cols, cols + 1].map((d) => run.dig!.kinds[cell + d]);
      expect(around.some((k) => k !== undefined && k !== 'bedrock')).toBe(true);
    }
    expect(rimCells(run, new Set())).toEqual([]);
  });
  it('nodes are the non-bedrock kinds on the floor and every one sits on a floor tile', () => {
    const nodes = nodeCells(run, all);
    expect(nodes.has('bedrock')).toBe(false);
    const total = [...nodes.values()].reduce((a, l) => a + l.length, 0);
    expect(total).toBe([...nodeCounts(run).values()].reduce((a, b) => a + b, 0));
    expect(total).toBeGreaterThan(10);
    const floor = new Set(caveFloorCells(run, all));
    for (const l of nodes.values()) for (const c of l) expect(floor.has(c)).toBe(true);
    for (const c of floor) expect(run.dig!.kinds[c]).not.toBe('bedrock');
  });
  it('only seen cells count', () => {
    const some = new Set([...all].slice(0, 50));
    for (const c of rimCells(run, some)) expect(some.has(c)).toBe(true);
    for (const c of caveFloorCells(run, some)) expect(some.has(c)).toBe(true);
  });
  it('node looks are stable per cell and inside their ranges', () => {
    for (let c = 0; c < 400; c++) {
      const a = nodeLook(c);
      expect(nodeLook(c)).toEqual(a);
      expect(a.h).toBeGreaterThanOrEqual(0.45);
      expect(a.h).toBeLessThanOrEqual(0.6);
      expect(a.scale).toBeGreaterThanOrEqual(0.9);
      expect(a.scale).toBeLessThanOrEqual(1.1);
    }
    expect(new Set(Array.from({ length: 50 }, (_, c) => nodeLook(c).yaw.toFixed(3))).size).toBeGreaterThan(40);
  });
  it('rim chunks are 8 x 8 cells', () => {
    const { cols } = run.map;
    expect(rimChunkOf(0, cols)).toBe(rimChunkOf(RIM_CHUNK - 1, cols));
    expect(rimChunkOf(0, cols)).not.toBe(rimChunkOf(RIM_CHUNK, cols));
    expect(rimChunkOf(0, cols)).not.toBe(rimChunkOf(RIM_CHUNK * cols, cols));
  });
  it('the ladder is open once its rock is gone', () => {
    const r = caveRun();
    expect(ladderOpen(r)).toBe(false);
    r.dig!.kinds[r.dig!.ladder!] = '';
    expect(ladderOpen(r)).toBe(true);
  });
});

describe('3D cave rock walls (WALLS 17 DEC)', () => {
  const run = caveRun();
  const all = new Set(run.dig!.kinds.map((_, i) => i));
  const rims = rimCells(run, all);
  const cols = run.map.cols;
  it('a rock right in front of the avatar toward the camera is cut low; far rocks stand full or front-low', () => {
    const g = { x: 0, z: 1 };
    const cell = rims[Math.floor(rims.length / 2)]!;
    const cx = (cell % cols) + 0.5;
    const cz = Math.floor(cell / cols) + 0.5;
    expect(rockHeight(run, cell, cx, cz - 1, g)).toBe(ROCK_CUT_H);
    for (const r of rims) {
      const h = rockHeight(run, r, -100, -100, g);
      expect(h === ROCK_FRONT_H || (h >= ROCK_H * 0.86 - 1e-9 && h <= ROCK_H * 1.14 + 1e-9)).toBe(true);
    }
  });
  it('a front rock has cave on its far side from the camera; the face points at cave; timber is stable and rare', () => {
    const g = { x: 0, z: 1 };
    for (const r of rims) {
      if (rockHeight(run, r, -100, -100, g) !== ROCK_FRONT_H) continue;
      const above = r - cols;
      expect(run.dig!.kinds[above] !== 'bedrock' || run.dig!.kinds[above - 1] !== 'bedrock' || run.dig!.kinds[above + 1] !== 'bedrock' || run.dig!.kinds[r - 1] !== 'bedrock' || run.dig!.kinds[r + 1] !== 'bedrock').toBe(true);
    }
    const d = [-cols, cols, -1, 1];
    for (const r of rims) {
      const f = rockFace(run, r);
      if (f >= 0) expect(run.dig!.kinds[r + d[f]!]).not.toBe('bedrock');
      expect(rockTimber(r)).toBe(rockTimber(r));
    }
    const share = rims.filter(rockTimber).length / rims.length;
    expect(share).toBeGreaterThan(0.05);
    expect(share).toBeLessThan(0.35);
  });
});
