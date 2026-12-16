import { describe, expect, it } from 'vitest';
import { digCellCenter, newCaveRun, RUN_BAG_SLOTS, type MineBlockId } from '@pixel-hotel/shared';
import { oreTraces } from './oreTrace.ts';

function fixture(kinds: (MineBlockId | '')[], cols = kinds.length) {
  const run = newCaveRun({ seed: 7, depth: 1, xp: 0, gear: [], potions: 0 });
  run.map = { ...run.map, cols, rows: kinds.length / cols, blocks: kinds.map(k => k ? 'wall' : 'floor'), decor: [], exit: { c: 99, r: 99 } };
  run.dig = { ...run.dig!, kinds, hazards: [] };
  Object.assign(run.player, digCellCenter(0, cols));
  return { run, lit: new Set(kinds.keys()) };
}

describe('ore survey', () => {
  it('offers the closest deposit of each missing kind without changing the map or bag', () => {
    const { run, lit } = fixture(['', 'coal', 'iron', 'stone', '', 'coal'], 3);
    const copy = structuredClone(run);
    expect(oreTraces(run, lit)).toEqual([
      { item: 'coal', cell: 1, steps: [1] },
    ]);
    expect(run).toEqual(copy);
    run.dig!.kinds[1] = '';
    run.map.blocks[1] = 'floor';
    expect(oreTraces(run, lit).map(t => t.steps)).toEqual([[1, 2], [1, 4, 5]]);
    run.bag.slots.push({ kind: 'material', id: 'iron_ore', qty: 1 });
    expect(oreTraces(run, lit).map(t => t.cell)).toEqual([5]);
    run.bag.slots.push({ kind: 'material', id: 'coal', qty: 1 });
    expect(oreTraces(run, lit)).toEqual([]);
  });

  it('routes around solid rock with no row wrapping, dark shortcuts or ladder crossings', () => {
    const { run, lit } = fixture(['', 'mithril', 'iron', 'stone', '', ''], 3);
    expect(oreTraces(run, lit)[0]?.steps).toEqual([3, 4, 5, 2]);
    lit.delete(4);
    expect(oreTraces(run, lit)).toEqual([]);
    lit.add(4);
    run.dig!.hazards = [{ c: 1, r: 1, kind: 'cavein', state: 'cracking', crackMs: 200 }];
    expect(oreTraces(run, lit)).toEqual([]);
    run.dig!.hazards = [];
    run.map.exit = { c: 1, r: 1 };
    expect(oreTraces(run, lit)).toEqual([]);
  });

  it('respects glint range, bag space, visibility and the active floor', () => {
    const { run, lit } = fixture(['', '', '', '', 'coal']);
    expect(oreTraces(run, lit)).toEqual([]);
    run.player.skill = { glintBlocks: 1 };
    expect(oreTraces(run, lit)[0]?.cell).toBe(4);
    lit.delete(4);
    expect(oreTraces(run, lit)).toEqual([]);
    lit.add(4);
    for (let i = 0; i < RUN_BAG_SLOTS; i++) run.bag.slots.push({ kind: 'material', id: 'stone', qty: 1 });
    expect(oreTraces(run, lit)).toEqual([]);
    run.bag.slots = [];
    run.status = 'left';
    expect(oreTraces(run, lit)).toEqual([]);
  });
});
