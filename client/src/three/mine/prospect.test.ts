import { describe, expect, it } from 'vitest';
import { digCellCenter, newCaveRun, RUN_BAG_SLOTS, runBagSlotsOf, type MaterialId, type MineBlockId, type RunBag } from '@pixel-hotel/shared';
import { canProspect, nextProspect, orePair, prospectBlocked, prospectNote } from './prospect.ts';

const bag = (...ids: MaterialId[]): RunBag => ({
  slots: ids.map((id) => ({ kind: 'material', id, qty: 3 })),
  gold: 80,
  gems: 8,
});

function mine(kinds: (MineBlockId | '')[], cols = kinds.length, start = 0) {
  const run = newCaveRun({ seed: 7, depth: 1, xp: 0, gear: [], potions: 0 });
  run.map = { ...run.map, cols, rows: kinds.length / cols, blocks: kinds.map(k => k ? 'wall' : 'floor'), decor: [] };
  run.dig!.kinds = kinds;
  Object.assign(run.player, digCellCenter(start, cols));
  return run;
}

describe('optional mine ore pair', () => {
  it('points to the vein before its heart, even when the heart is closer', () => {
    const run = mine(['', 'iron', 'iron']);
    run.dig!.hearts = [{ kind: 'iron', cell: 1, vein: [1, 2], trail: [] }];
    expect(nextProspect(run, new Set([1]))).toBeNull();
    expect(nextProspect(run, new Set([1, 2]))).toBe(2);
    run.dig!.kinds[2] = '';
    expect(nextProspect(run, new Set([1]))).toBe(1);
  });

  it('counts and highlights missing mithril only with a steel pick', () => {
    const run = mine(['', 'mithril']);
    run.bag = bag('coal');
    const visible = new Set([1]);
    expect(canProspect(run)).toBe(false);
    expect(nextProspect(run, visible)).toBeNull();
    run.player.minesMithril = true;
    expect(canProspect(run)).toBe(true);
    expect(nextProspect(run, visible)).toBe(1);
  });

  it('counts carried ore types once and ignores currency, furniture, filler and empty slots', () => {
    const haul = bag('stone', 'clay', 'dirt', 'coal', 'coal');
    haul.slots.push({ kind: 'furniture', typeId: 'lamp' }, { kind: 'material', id: 'iron_ore', qty: 0 });
    expect(orePair(haul)).toEqual(['coal']);
    expect(prospectNote(haul)).toBeNull();
  });

  it('reports the first pair from the haul without changing any stacks', () => {
    const haul = bag('iron_ore', 'coal', 'gold_nugget');
    const before = structuredClone(haul);
    expect(orePair(haul)).toEqual(['iron_ore', 'coal']);
    expect(prospectNote(haul)).toContain('Ore pair complete!');
    expect(haul).toEqual(before);
  });

  it('offers the pair at starter and lift depths without relying on hard veins', () => {
    for (const depth of [1, 4, 7]) {
      const run = newCaveRun({ seed: 7, depth, xp: 0, gear: [], potions: 0 });
      expect(canProspect(run)).toBe(true);
    }
  });

  it('resumes with carried ore and needs only the missing kind', () => {
    const run = mine(['', 'coal', 'coal', 'mithril', 'stone', 'bedrock']);
    expect(canProspect(run)).toBe(false);
    run.bag = bag('coal');
    expect(canProspect(run)).toBe(false);
    run.bag = bag('copper_ore');
    expect(canProspect(run)).toBe(true);
    run.bag = bag('copper_ore', 'diamond');
    expect(canProspect(run)).toBe(true);
    expect(nextProspect(run, new Set([1]))).toBeNull();
  });

  it('rejects ore isolated by bedrock or hard veins without wrapping rows or crossing corners', () => {
    for (const barrier of ['bedrock', 'mithril'] as const) {
      const run = mine([barrier, 'coal', '', 'iron', barrier, barrier], 3, 2);
      expect(canProspect(run)).toBe(false);
      expect(nextProspect(run, new Set([3]))).toBeNull();
      run.dig!.kinds[4] = 'stone';
      expect(canProspect(run)).toBe(true);
      expect(nextProspect(run, new Set([3]))).toBe(3);
    }
  });

  it('keeps the goal on resume but stops pointing when duplicate stacks fill the bag', () => {
    const run = mine(['', 'coal', 'iron']);
    run.bag = bag(...Array<MaterialId>(RUN_BAG_SLOTS).fill('coal'));
    expect(canProspect(run)).toBe(true);
    expect(prospectBlocked(run)).toBe('Bag full · Climb out');
    expect(nextProspect(run, new Set([2]))).toBeNull();
    run.bag.slots.pop();
    expect(prospectBlocked(run)).toBeNull();
    expect(nextProspect(run, new Set([2]))).toBe(2);
    run.bag.slots.push({ kind: 'material', id: 'iron_ore', qty: 1 });
    expect(prospectBlocked(run)).toBeNull();
    expect(prospectNote(run.bag)).toContain('Ore pair complete!');
  });

  it('needs two free slots to start and uses the mine skill capacity', () => {
    const run = mine(['', 'coal', 'iron']);
    run.bag = bag(...Array<MaterialId>(RUN_BAG_SLOTS - 1).fill('stone'));
    expect(prospectBlocked(run)).toBe('Pair needs 2 slots · Climb out');
    expect(nextProspect(run, new Set([1]))).toBeNull();
    run.player.bagSlots = runBagSlotsOf('mine', { mineBagPlus: 2 });
    run.bag.slots.push({ kind: 'furniture', typeId: 'lamp' });
    expect(prospectBlocked(run)).toBeNull();
    expect(nextProspect(run, new Set([1]))).toBe(1);
    run.bag.slots.push({ kind: 'furniture', typeId: 'lamp' });
    expect(prospectBlocked(run)).toBe('Pair needs 2 slots · Climb out');
  });

  it('only points at visible, missing ore within the current glint range', () => {
    const run = mine(['', 'coal', 'stone', 'iron', 'copper']);
    expect(nextProspect(run, new Set([1, 3]))).toBe(1);
    run.bag = bag('coal');
    expect(nextProspect(run, new Set([1, 2, 4]))).toBeNull();
    expect(nextProspect(run, new Set([1, 2, 3, 4]))).toBe(3);
    run.player.skill = { glintBlocks: 1 };
    expect(nextProspect(run, new Set([1, 2, 4]))).toBe(4);
  });
});
