import { describe, expect, it } from 'vitest';
import { getCell, newGrid, R_AIR, R_STONE, R_WATER, setCell } from '@pixel-hotel/shared';
import { streamView } from './streamView.ts';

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
    expect(getCell(front.view, b.x, b.y, b.z)).toBe(R_AIR);
  });
});
