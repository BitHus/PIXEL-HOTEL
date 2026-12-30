// The ways in and out of your land without a house on it (owner 23 Dec) and without a mine or a crypt (owner 30 Dec): a garden gate.
import { describe, expect, it } from 'vitest';
import { decodeRealm } from './codec.ts';
import { gardenFence, gardenGateColumn, withEntrances } from './landEntrance.ts';
import { inPlot, tavernPlot } from './plots.ts';
import { newRealm, type RealmState } from './state.ts';
import { topSolid, type RealmGrid } from './grid.ts';
import { findRealmPath, setRealmTrunks, standable } from './walk.ts';

const SEEDS = [1, 2, 3, 777, 9001, 12345, 424242, 31337];
const land = (seed: number, gen: 1 | 2 | 3): RealmGrid => decodeRealm(newRealm(seed, undefined, gen) as RealmState);
const walled = (g: RealmGrid): RealmGrid => setRealmTrunks(g, withEntrances(new Set(), g));

describe('no way down on the land (owner 30 Dec)', () => {
  it('every column where the mine and the crypt used to open is ground you stand on', () => {
    for (const gen of [1, 2] as const)
      for (const seed of SEEDS) {
        const bare = land(seed, gen);
        const g = walled(land(seed, gen));
        const { shaft: p } = tavernPlot(g);
        for (let z = p.z0; z < p.z0 + p.d; z++) for (let x = p.x0; x < p.x0 + p.w; x++) {
          const y = topSolid(g, x, z) + 1;
          expect(standable(g, x, y, z), `gen ${gen} seed ${seed} ${x},${z}`).toBe(standable(bare, x, y, z));
        }
      }
    expect(withEntrances(new Set(['1,2,3']), land(5, 2))).toEqual(new Set(['1,2,3']));
  });
});

describe('the garden gate back to the tavern', () => {
  it('stands in the front row at the doorstep, open, with a solid low fence beside it; gen 2 has none', () => {
    for (const gen of [1, 3] as const)
      for (const seed of SEEDS) {
        const g = walled(land(seed, gen));
        const p = tavernPlot(g);
        const gate = gardenGateColumn(g)!;
        expect(inPlot(p.tavern, gate.x, gate.z)).toBe(true);
        expect(Math.abs(gate.z - p.door.z)).toBe(1);
        expect(standable(g, gate.x, topSolid(g, gate.x, gate.z) + 1, gate.z)).toBe(true);
        const fence = gardenFence(g);
        expect(fence).toHaveLength(4);
        for (const c of fence) expect(standable(g, c.x, c.y, c.z)).toBe(false);
        const step = { x: p.door.x, y: topSolid(g, p.door.x, p.door.z) + 1, z: p.door.z };
        expect(findRealmPath(g, step, (c) => c.x === gate.x && c.z === gate.z, { ...gate, y: step.y }).reached).toBe(true);
      }
    expect(gardenGateColumn(land(5, 2))).toBeNull();
    expect(gardenFence(land(5, 2))).toEqual([]);
  });
});
