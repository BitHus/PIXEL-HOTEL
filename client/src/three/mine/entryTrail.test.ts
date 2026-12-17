import { describe, expect, it } from 'vitest';
import { blockCenter, newCaveRun } from '@pixel-hotel/shared';
import { entryTrail, litTrail } from './entryTrail.ts';

function floor() {
  const run = newCaveRun({ seed: 7, depth: 1, xp: 0, gear: [], potions: 0 });
  run.map = { ...run.map, cols: 5, rows: 3, blocks: Array(15).fill('floor'),
    spawn: blockCenter(4, 1), decor: [], exit: { c: 2, r: 2 } };
  run.dig = { ...run.dig!, kinds: Array(15).fill(''), hazards: [] };
  Object.assign(run.player, blockCenter(0, 1));
  return { run, known: new Set(run.map.blocks.keys()) };
}

describe('mine entry trail', () => {
  it('only draws the lit beginning of a known route, without altering the run', () => {
    const { run, known } = floor();
    const before = structuredClone(run);
    const route = entryTrail(run, known)!;
    expect(route).toEqual([6,7,8,9]);
    expect(litTrail(route, new Set([5,6,7,9]), 6)).toEqual([6,7]);
    expect(litTrail(route, known, 1)).toEqual([6]);
    expect(run).toEqual(before);
    known.delete(9);
    expect(entryTrail(run, known)).toBeNull();
  });

  it('never crosses a ladder, solid prop, unlit shortcut or ore to get home', () => {
    const { run, known } = floor();
    run.map.decor = [{ id: 1, kind: 'crate', c: 2, r: 1, solid: true }];
    const detour = entryTrail(run,known)!;
    expect(detour).toHaveLength(6);
    expect(detour).toContain(2);
    known.delete(2);
    expect(entryTrail(run,known)).toBeNull();
    run.map.decor = [];
    run.dig!.kinds[7] = 'coal';
    expect(entryTrail(run,known)).toBeNull();
    run.dig!.kinds[7] = '';
    run.map.blocks[7] = 'wall';
    expect(entryTrail(run,known)).toBeNull();
  });

  it('avoids cracking rock and hissing gas without giving away dormant hazards', () => {
    const { run, known } = floor();
    run.dig!.hazards = [{ c: 2, r: 1, kind: 'cavein', state: 'armed', crackMs: 0 }];
    expect(entryTrail(run, known)).toEqual([6,7,8,9]);
    run.dig!.hazards[0]!.state = 'cracking';
    expect(entryTrail(run, known)).not.toContain(7);
    run.dig!.hazards[0]!.kind = 'gas';
    expect(entryTrail(run, known)).toBeNull();
  });

  it('stops at spawn and does not provide a route in a finished run', () => {
    const { run, known } = floor();
    Object.assign(run.player,run.map.spawn);
    expect(entryTrail(run, known)).toEqual([]);
    run.status = 'left';
    expect(entryTrail(run, known)).toBeNull();
  });
});
