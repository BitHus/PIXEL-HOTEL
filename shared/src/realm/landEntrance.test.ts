// The ways in and out of your land without a house on it (owner 23 Dec): two openings in the ground and a garden gate.
import { describe, expect, it } from 'vitest';
import { decodeRealm } from './codec.ts';
import { gardenFence, gardenGateColumn, shaftEntrance, shaftShown, withEntrances } from './landEntrance.ts';
import { inPlot, protectedPlot, tavernPlot } from './plots.ts';
import { newRealm, type RealmState } from './state.ts';
import { kindIndex, setCell, topSolid, type RealmGrid } from './grid.ts';
import { bodyColumns, findRealmPath, moveStep, setRealmTrunks, standable } from './walk.ts';

const SEEDS = [1, 2, 3, 777, 9001, 12345, 424242, 31337];
const land = (seed: number, gen: 1 | 2 | 3): RealmGrid => decodeRealm(newRealm(seed, undefined, gen) as RealmState);
const walled = (g: RealmGrid): RealmGrid => setRealmTrunks(g, withEntrances(new Set(), g, true));

describe('the way down: openings in the ground of the shaft plot', () => {
  it('lies inside the plot on both kinds of land; the plate has none', () => {
    for (const gen of [1, 2] as const)
      for (const seed of SEEDS) {
        const g = land(seed, gen);
        const e = shaftEntrance(g)!;
        expect(e.plot).toEqual(tavernPlot(g).shaft);
        expect(e.holes).toHaveLength(6);
        for (const c of [...e.holes, e.mine, e.crypt]) expect(inPlot(e.plot, c.x, c.z)).toBe(true);
        if (gen === 1) expect(protectedPlot(g, e.mine.x, e.mine.z)).toBe('shaft');
        // Two stand cells apart: the use circles (0.9) never meet, so one step can never mean both.
        expect(Math.hypot(e.mine.x - e.crypt.x, e.mine.z - e.crypt.z)).toBe(2);
        expect(e.low).toBeLessThanOrEqual(e.level);
      }
    expect(shaftEntrance(land(1, 3))).toBeNull();
  });

  it('both stand cells are reached on foot, no opening can be stood on or walked into', () => {
    for (const gen of [1, 2] as const)
      for (const seed of SEEDS) {
        const g = walled(land(seed, gen));
        const e = shaftEntrance(g)!;
        for (const c of e.holes) expect(standable(g, c.x, topSolid(g, c.x, c.z) + 1, c.z)).toBe(false);
        const out = { x: e.mine.x + e.face.dx, z: e.mine.z + e.face.dz };
        const from = { ...out, y: topSolid(g, out.x, out.z) + 1 };
        for (const to of [e.mine, e.crypt]) expect(findRealmPath(g, from, (c) => c.x === to.x && c.y === to.y && c.z === to.z, to).reached, `gen ${gen} seed ${seed}`).toBe(true);
        let b = { x: e.mine.x + 0.5, y: e.mine.y, z: e.mine.z + 0.5 };
        for (let i = 0; i < 40; i++) b = moveStep(g, b, -e.face.dx * 0.1, -e.face.dz * 0.1);
        expect(bodyColumns(b.x, b.z).some(([x, z]) => e.holes.some((h) => h.x === x && h.z === z))).toBe(false);
      }
  });

  it('gen 2: a block built over an opening wins (no opening, nothing solid), and they are back once it is gone', () => {
    const g = land(5, 2);
    const e = shaftEntrance(g)!;
    const c = e.holes[1]!;
    const y = topSolid(g, c.x, c.z) + 1;
    setCell(g, c.x, y, c.z, kindIndex(g, 'stone'));
    expect(shaftEntrance(g)).toBeNull();
    expect(withEntrances(new Set(), g, true).size).toBe(0);
    setCell(g, c.x, y, c.z, 0);
    expect(shaftEntrance(g)).toEqual(e);
  });

  it('is not there (and not solid) before the crypt or the mine opens on a new land', () => {
    expect(shaftShown(2, () => false)).toBe(false);
    expect(shaftShown(2, (id) => id === 'mine')).toBe(true);
    expect(shaftShown(1, () => false)).toBe(true);
    expect(withEntrances(new Set(['1,2,3']), land(5, 2), false)).toEqual(new Set(['1,2,3']));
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
