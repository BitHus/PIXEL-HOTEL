import { describe, expect, it } from 'vitest';
import { emptyRunBag, newCaveRun, type DungeonRun, type TripGoal } from '@pixel-hotel/shared';
import { forkSigns, goalOre, wallKindCounts, wallNodes } from './wallVeins.ts';
import { nodeCells, nodeCounts, rimCells } from './mineLayout.ts';
import { dressPlan } from './caveDress.ts';
import { CAVE_DRESS } from './mineLooks.ts';

const caveRun = (seed: number, depth = 1): DungeonRun => newCaveRun({ seed, xp: 0, gear: [], potions: 0, depth, hollow: false });
const forked = (): DungeonRun => {
  const run = caveRun(11);
  const v = run.dig!.walls![0]!;
  const kinds = run.dig!.kinds.slice();
  for (const c of v.trunk) kinds[c] = '';
  for (const b of v.fork) kinds[b.cells[0]!] = b.kind;
  return { ...run, dig: { ...run.dig!, kinds } };
};

describe('M3 wall veins on screen', () => {
  it('the mouth is ore in the wall that faces the cave; hidden cells never show', () => {
    for (let seed = 1; seed < 30; seed++) {
      const run = caveRun(seed, 1 + (seed % 10));
      const all = new Set(run.dig!.kinds.keys());
      const nodes = wallNodes(run, all);
      expect(nodes.length).toBe(run.dig!.walls?.length ?? 0);
      for (const n of nodes) expect(run.dig!.kinds[n.cell + n.dr * run.map.cols + n.dc]).toBe('');
      expect(wallNodes(run, new Set())).toEqual([]);
      const rims = new Set(rimCells(run, all));
      for (const n of nodes) expect(rims.has(n.cell)).toBe(false);
      // Nothing of the dressing stands in front of the vein.
      const dress = new Set(dressPlan(run, CAVE_DRESS).map((p) => p.cell));
      for (const n of nodes) expect(dress.has(n.cell + n.dr * run.map.cols + n.dc)).toBe(false);
    }
  });

  it('the instanced meshes have room for every ore that comes free', () => {
    const run = caveRun(11);
    const room = nodeCounts(run);
    for (const [kind, n] of wallKindCounts(run)) expect(room.get(kind)!).toBeGreaterThanOrEqual(n);
    for (const [kind, cells] of nodeCells(forked(), new Set(run.dig!.kinds.keys()))) expect(cells.length).toBeLessThanOrEqual(room.get(kind)!);
  });

  it('two signs at the fork: a safe roof or more and better ore under a loose one; gone at the first blow', () => {
    const run = forked();
    const all = new Set(run.dig!.kinds.keys());
    expect(forkSigns(caveRun(11), all)).toBeNull();
    const signs = forkSigns(run, all)!;
    expect(signs.map((s) => s.line)).toEqual(['Safe roof', 'Roof falls!']);
    expect(signs[1]!.title).toBe('Iron ore x3+');
    expect(forkSigns({ ...run, dig: { ...run.dig!, hits: { [signs[0]!.cell]: 1 } } }, all)).toBeNull();
    const nodes = wallNodes(run, all);
    expect(nodes.length).toBe(2);
    expect(nodes[0]!.dc + nodes[1]!.dc + nodes[0]!.dr + nodes[1]!.dr).toBe(0); // they face each other over the fork
  });

  it('ore for the trip goal says how far it is', () => {
    const goal: TripGoal = { kind: 'forge', id: 'iron_pickaxe', name: 'Iron pickaxe', needs: { iron_bar: 3 }, unit: 'bars' };
    const bag = { ...emptyRunBag(), slots: [{ kind: 'material' as const, id: 'iron_ore' as const, qty: 2 }] };
    expect(goalOre('iron', goal, { iron_bar: 1, iron_ore: 1 }, bag)).toEqual({ id: 'iron_pickaxe', name: 'Iron pickaxe', have: 6, need: 9 });
    expect(goalOre('copper', goal, {}, bag)).toBeNull();
    expect(goalOre('stone', goal, {}, bag)).toBeNull();
    expect(goalOre('iron', null, {}, bag)).toBeNull();
  });
});
