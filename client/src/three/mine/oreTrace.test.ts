import { describe, expect, it } from 'vitest';
import { digCellCenter, newCaveRun, MATERIAL_STACK_MAX, RUN_BAG_SLOTS, type MineBlockId } from '@pixel-hotel/shared';
import { oreTraces } from './oreTrace.ts';

function fixture(kinds: (MineBlockId | '')[], cols = kinds.length) {
  const run = newCaveRun({ seed: 7, depth: 1, xp: 0, gear: [], potions: 0 });
  run.map = { ...run.map, cols, rows: kinds.length / cols, blocks: kinds.map(k => k ? 'wall' : 'floor'), decor: [], exit: { c: 99, r: 99 } };
  run.dig = { ...run.dig!, kinds, hazards: [] };
  Object.assign(run.player, digCellCenter(0, cols));
  return { run, lit: new Set(kinds.keys()) };
}

describe('ore survey', () => {
  it('points to mithril only with a steel pick and stops at the deposit', () => {
    const { run, lit } = fixture(['', 'mithril', 'iron']);
    expect(oreTraces(run, lit)).toEqual([]);
    run.player.minesMithril = true;
    expect(oreTraces(run, lit)).toEqual([{ item: 'mithril_ore', cell: 1, steps: [1] }]);
  });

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

describe('optional haul after a pair', () => {
  function hauling() {
    const f = fixture(['', 'copper', 'stone', 'coal'], 2);
    f.run.bag.slots.push(
      { kind: 'material', id: 'coal', qty: MATERIAL_STACK_MAX - 2 },
      { kind: 'material', id: 'iron_ore', qty: 1 },
    );
    return f;
  }

  it('offers an existing stack before opening a fresh slot, keeping pair completion intact', () => {
    const { run, lit } = hauling();
    const before = structuredClone(run);
    expect(oreTraces(run,lit)).toEqual([]);
    expect(oreTraces(run,lit,'haul')).toEqual([
      { item: 'coal', cell: 3, steps: [2,3], haul: { space: 'stack', carried: MATERIAL_STACK_MAX - 2 } },
      { item: 'copper_ore', cell: 1, steps: [1], haul: { space: 'slot', carried: 0 } },
    ]);
    expect(run).toEqual(before);
    run.bag.slots.pop();
    expect(oreTraces(run,lit,'haul')).toEqual([]);
  });

  it('allows only stacks that can take a whole roll in a full bag, including Prospector', () => {
    const { run, lit } = hauling();
    run.player.bagSlots = 2;
    const find = () => oreTraces(run,lit,'haul').map(route => route.item);
    expect(find()).toEqual(['coal']);
    run.player.skill = { oreBonusPct: 8 };
    expect(find()).toEqual([]);
    run.player.bagSlots = 3;
    expect(find()).toEqual(['copper_ore', 'coal']);
    run.player.bagSlots = 2;
    run.player.skill = {};
    run.bag.slots[0] = { kind: 'material', id: 'coal', qty: MATERIAL_STACK_MAX };
    expect(find()).toEqual([]);
  });

  it('drops the choice when the path goes dark, the target breaks, or the trip ends', () => {
    const { run,lit } = hauling();
    lit.delete(2);
    expect(oreTraces(run,lit,'haul').map(r => r.item)).toEqual(['copper_ore']);
    run.dig!.kinds[1] = '';
    run.map.blocks[1] = 'floor';
    lit.delete(3);
    expect(oreTraces(run,lit,'haul')).toEqual([]);
    lit.add(3);
    run.status = 'left';
    expect(oreTraces(run,lit,'haul')).toEqual([]);
  });
});
