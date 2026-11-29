import { describe, expect, it } from 'vitest';
import { DUNGEON_BLOCK, MINE_BLOCKS, MINE_CAVES, generateDigMine, type DungeonRun } from '@pixel-hotel/shared';
import { cellAtPx, cutsView, diggableCell, kindCounts, seenCells } from './mineLayout.ts';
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
