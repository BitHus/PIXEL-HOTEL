import { describe, expect, it } from 'vitest';
import { newGrid, R_AIR, R_STONE, R_WATER, realmWaterFlow, setCell } from '@pixel-hotel/shared';
import { streamDiversion } from './streamDiversion.ts';

function bank(wide: boolean) {
  const g = newGrid(2, 1, 96);
  const gate = { x: 48, y: 3, z: 48 };
  const bend = { ...gate, x: wide ? 48 : 47, z: 49 };
  for (let x = 44; x <= 52; x++) for (let z = 45; z <= 51; z++) {
    setCell(g, x, 2, z, R_STONE);
    setCell(g, x, 3, z, R_STONE);
  }
  setCell(g, 46, 3, 48, R_WATER);
  setCell(g, 47, 3, 48, wide ? R_WATER : R_AIR);
  if (wide) setCell(g, 47, 3, 49, R_WATER);
  const edit = (cell: typeof gate, kind: number) => {
    setCell(g, cell.x, cell.y, cell.z, kind);
    const stream = realmWaterFlow(g, { plants: {} });
    return (x: number, y: number, z: number) => stream.some(c => c.x === x && c.y === y && c.z === z);
  };
  expect(edit(gate, R_AIR)(48, 3, 48)).toBe(true);
  return { g, gate, bend, edit };
}

describe('diverting a running stream', () => {
  it.each([false, true])('needs real flow at a new outlet, wide bank %s', wide => {
    const { g, gate, bend, edit } = bank(wide);
    const goal = streamDiversion();
    expect(goal.dammed(g, edit(gate, R_STONE), gate)).toContain('Dam built');
    expect(goal.check(g, edit({ ...bend, x: 50 }, R_AIR), { ...bend, x: 50 })).toBeUndefined();
    const elsewhere = { ...bend, x: 46, z: 47 };
    const separateFlow = edit(elsewhere, R_AIR);
    expect(separateFlow(46, 3, 47)).toBe(true);
    expect(goal.check(g, separateFlow, elsewhere)).toBeUndefined();
    expect(goal.check(g, edit(bend, R_AIR), bend)).toContain('diverted');
    edit(bend, R_STONE);
    expect(goal.dammed(g, edit(gate, R_STONE), gate)).toBeUndefined();
  });

  it('clears the old goal on Undo and on leaving the island', () => {
    const { g, gate, bend, edit } = bank(false);
    const goal = streamDiversion();
    goal.dammed(g, edit(gate, R_STONE), gate);
    goal.check(g, edit(gate, R_AIR));
    expect(goal.check(g, edit(bend, R_AIR), bend)).toBeUndefined();
    edit(bend, R_STONE);
    goal.dammed(g, edit(gate, R_STONE), gate);
    goal.reset();
    expect(goal.check(g, edit(bend, R_AIR), bend)).toBeUndefined();
  });
});
