import { describe, expect, it } from 'vitest';
import { getCell, newGrid, R_AIR, R_STONE, R_WATER, setCell } from '@pixel-hotel/shared';
import { STREAM_STEP_MS, streamView } from './streamView.ts';

describe('water front on the land', () => {
  const a = { x: 48, y: 7, z: 48, step: 1, level: 2 };
  const b = { ...a, x: 49, step: 2 };
  it('moves out in steps and cancels pending movement when a dam is built', () => {
    const grid = newGrid(2, 1, 96);
    const dirty: number[] = [];
    const front = streamView(grid, x => dirty.push(x));
    front.sync([a, b], false);
    expect(front.flowsAt(b.x, b.y, b.z)).toBe(true);
    front.advance(116);
    expect(front.flowsAt(a.x, a.y, a.z)).toBe(true);
    expect(front.count()).toBe(1);
    expect(getCell(front.view, a.x, a.y, a.z)).toBe(R_WATER);
    expect(getCell(grid, a.x, a.y, a.z)).toBe(R_AIR);
    setCell(grid, a.x, a.y, a.z, R_STONE);
    front.sync([], false);
    expect(front.flowsAt(a.x, a.y, a.z)).toBe(false);
    expect(front.flowsAt(b.x, b.y, b.z)).toBe(false);
    front.advance(1000);
    expect(getCell(front.view, a.x, a.y, a.z)).toBe(R_STONE);
    expect(front.count()).toBe(0);
    expect(dirty).toEqual([48, 48]);
  });

  it('shows the full stream immediately after re-entry and without motion', () => {
    const grid = newGrid(2, 1, 96);
    const front = streamView(grid, () => {});
    front.sync([a, b], true);
    expect(front.count()).toBe(2);
    front.sync([a], false);
    expect(front.count()).toBe(1);
    front.advance(2 * STREAM_STEP_MS); // BIG-LAND-1b: a cell that leaves recedes (film, then gone) instead of vanishing at once
    expect(getCell(front.view, b.x, b.y, b.z)).toBe(R_AIR);
  });

  it('BIG-LAND-1b: a scooped stream recedes in steps from the source end: full, then a thin film, then gone; building sees it dry at once', () => {
    const grid = newGrid(2, 1, 96);
    const dirty: number[] = [];
    const front = streamView(grid, (x) => dirty.push(x));
    front.sync([a, b], true);
    dirty.length = 0;
    front.sync([], false);
    expect(front.flowsAt(a.x, a.y, a.z)).toBe(false);
    expect(front.flowsAt(b.x, b.y, b.z)).toBe(false);
    expect(front.drying()).toBe(2);
    expect(getCell(front.view, a.x, a.y, a.z)).toBe(R_WATER);
    expect(front.flowAt(a.x, a.y, a.z)?.level).toBe(a.level);
    front.advance(1);
    expect(front.flowAt(a.x, a.y, a.z)?.level).toBe(1); // the source end thins first
    expect(front.flowAt(b.x, b.y, b.z)?.level).toBe(b.level);
    front.advance(STREAM_STEP_MS);
    expect(getCell(front.view, a.x, a.y, a.z)).toBe(R_AIR);
    expect(front.flowAt(a.x, a.y, a.z)).toBeUndefined();
    expect(front.flowAt(b.x, b.y, b.z)?.level).toBe(1);
    front.advance(STREAM_STEP_MS);
    expect(getCell(front.view, b.x, b.y, b.z)).toBe(R_AIR);
    expect(front.drying()).toBe(0);
    expect(dirty).toEqual([48, 48, 49, 49]); // a film, a gone + b film, b gone
  });

  it('BIG-LAND-1b: reduced motion dries at once; a cell that runs again stops drying; a level change redraws it', () => {
    const grid = newGrid(2, 1, 96);
    const dirty: number[] = [];
    const front = streamView(grid, (x) => dirty.push(x));
    front.sync([a, b], true);
    front.sync([], true);
    expect(front.drying()).toBe(0);
    expect(getCell(front.view, a.x, a.y, a.z)).toBe(R_AIR);
    front.sync([a, b], true);
    front.sync([a], false);
    front.sync([a, b], false);
    expect(front.drying()).toBe(0);
    expect(front.flowsAt(b.x, b.y, b.z)).toBe(true);
    dirty.length = 0;
    front.sync([{ ...a, level: 1 }, b], false);
    expect(dirty).toEqual([48]);
    expect(front.flowAt(a.x, a.y, a.z)?.level).toBe(1);
  });
});
