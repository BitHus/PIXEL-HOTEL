import { describe, expect, it, vi } from 'vitest';
import { kindIndex, kindOf, newGrid, REALM_MAX, setCell, type Face } from '@pixel-hotel/shared';
import { StairMatch, stairSample } from './stairMatch.ts';

const top: Face = { x: 4, y: 1, z: 4, n: [0, 1, 0] };
const north = { tool: 'plank_stairs', facing: 0 } as const;

describe('matching stair directions', () => {
  it('copies a roof pitch across materials without substituting the source block', async () => {
    const grid = newGrid(1, 1, REALM_MAX);
    setCell(grid, 4, 1, 4, kindIndex(grid, 'roof_tiles@1'));
    const sample = stairSample(grid, top, 'wood_shingles')!;
    expect(sample).toEqual({ tool: 'wood_shingles', facing: 1 });
    expect(stairSample(grid, { ...top, n: [1, 0, 0] }, 'slate_roof')).toBeNull();
    const match = new StairMatch();
    const toast = vi.fn();
    await match.take(sample, async id => id === 'wood_shingles', () => true, toast);
    expect(match.facing).toBe(1);
    expect(toast).toHaveBeenCalledWith('Next roof rises east. Tap again to cancel.');
  });

  it('copies any stair direction from the top and keeps the selected material', () => {
    const grid = newGrid(1, 1, REALM_MAX);
    const stairs = ['plank_stairs', 'oak_stairs', 'landing_stairs'];
    for (const id of stairs) {
      for (const facing of [0, 1, 2, 3]) {
        const kind = id + '@' + facing;
        setCell(grid, 4, 1, 4, kindIndex(grid, kind));
        for (const tool of stairs) {
          expect(stairSample(grid, top, tool)).toEqual({ tool, facing });
          expect(stairSample(grid, { ...top, n: [1, 0, 0] }, tool)).toBeNull();
        }
        for (const tool of [null, 'stone', 'dock_planks', 'pale_gravel']) {
          expect(stairSample(grid, top, tool)).toBeNull();
        }
        expect(kindOf(grid, 4, 1, 4)).toBe(kind);
      }
    }
  });

  it('ignores non-stairs and malformed directions', () => {
    const grid = newGrid(1, 1, REALM_MAX);
    for (const kind of ['stone_slab', 'stone@2', 'oak_stairs', 'oak_stairs@4', 'oak_stairs@1@2']) {
      setCell(grid, 4, 1, 4, kindIndex(grid, kind));
      expect(stairSample(grid, top, 'landing_stairs')).toBeNull();
    }
  });

  it('keeps north until cleared by placement, a tool change or another tap', async () => {
    const match = new StairMatch();
    const take = () => match.take(north, async () => true, () => true, vi.fn());
    await take();
    expect(match.facing).toBe(0);
    await take();
    expect(match.facing).toBeUndefined();
    await take();
    match.clear();
    expect(match.facing).toBeUndefined();
  });

  it('ignores stale requests, changed targets and empty bags', async () => {
    const match = new StairMatch();
    const toast = vi.fn();
    const pending = match.take(north, async () => true, () => true, toast);
    match.clear();
    await pending;
    await match.take(north, async () => true, () => false, toast);
    expect(toast).not.toHaveBeenCalled();
    await match.take(north, async () => false, () => true, toast);
    expect(toast).toHaveBeenCalledWith('No plank stairs in your bag.');
    expect(match.facing).toBeUndefined();
  });
});
