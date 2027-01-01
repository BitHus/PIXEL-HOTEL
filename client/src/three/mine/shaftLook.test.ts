import { describe, expect, it } from 'vitest';
import { blockAt, caveFloor, newCaveRun, withShaft, type DungeonRun, type MineShaft } from '@pixel-hotel/shared';
import { DRESS_MAX, dressPlan } from './caveDress.ts';
import { bandDress, mineBandAt, MINE_BAND_LOOKS } from './mineBand.ts';
import { depthTitle } from './mineHudLines.ts';
import { CAVE_DRESS } from './mineLooks.ts';
import { SCAFFOLD_APART, SCAFFOLD_FROM_START, shaftLook } from './shaftLook.ts';

const ALL: MineShaft[] = [{ id: 'spring' }, { id: 'grove' }, { id: 'lode', ore: 'mithril' }, { id: 'rift' }, { id: 'works' }];
const floor = (seed: number, depth: number, s: MineShaft): DungeonRun => {
  const p = withShaft(caveFloor(seed, depth, null, true), seed, depth, s);
  return { ...newCaveRun({ seed, xp: 0, gear: [], potions: 0 }), floor: depth, map: p.map, dig: p.dig };
};

describe('TWO SHAFTS: the look', () => {
  it('every shaft has its own pieces, never on a rock, the start, the ladder or a loose tile; one near where you come down', () => {
    for (const s of ALL) for (let seed = 1; seed <= 12; seed++) {
      const r = floor(seed, 4, s);
      const plan = dressPlan(r, CAVE_DRESS);
      const { piece } = shaftLook(s);
      if (!piece) continue;
      const mine = plan.filter((p) => p.kind === piece);
      expect(mine.length, `${s.id} ${seed}`).toBeGreaterThan(1);
      expect(plan.length).toBeLessThanOrEqual(DRESS_MAX);
      expect(new Set(plan.map((p) => p.cell)).size).toBe(plan.length);
      const at = blockAt(r.map.spawn);
      const loose = new Set(r.dig!.hazards.map((h) => h.r * r.map.cols + h.c));
      let near = Infinity;
      for (const p of mine) {
        expect(r.dig!.kinds[p.cell]).toBe('');
        expect(loose.has(p.cell)).toBe(false);
        near = Math.min(near, Math.abs((p.cell % r.map.cols) - at.c) + Math.abs(Math.floor(p.cell / r.map.cols) - at.r));
      }
      expect(near).toBeGreaterThanOrEqual(2);
      expect(near).toBeLessThanOrEqual(9);
      expect(dressPlan(r, CAVE_DRESS)).toEqual(plan);
    }
  });
  it('nothing on the floor looks like ore or stone you can dig and is not (owner): no dripstone, shard, crystal cluster or false vein', () => {
    for (const s of ALL) for (const depth of [1, 4, 7, 10, 12]) for (let seed = 1; seed <= 6; seed++) {
      const plan = bandDress(dressPlan(floor(seed, depth, s), CAVE_DRESS), mineBandAt(depth).id);
      for (const p of plan) expect(['stalagmite', 'shard', 'cluster', 'orevein'], `${s.id} ${depth} ${seed}`).not.toContain(p.kind);
    }
  });
  it('a lode and a rift have their real ore and crystals standing there instead', () => {
    const count = (r: DungeonRun, k: string): number => r.dig!.kinds.filter((x) => x === k).length;
    for (let seed = 1; seed <= 6; seed++) {
      expect(count(floor(seed, 4, { id: 'rift' }), 'crystal')).toBeGreaterThan(1);
      const lode = floor(seed, 4, { id: 'lode', ore: 'iron' });
      for (const other of ['coal', 'copper', 'silver', 'gold_rock', 'cobalt']) expect(count(lode, 'iron'), `${other} ${seed}`).toBeGreaterThan(count(lode, other));
    }
  });
  it('1 JAN: scaffolds stand apart and off the start, never a row of stalls', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const r = floor(seed, 4, { id: 'works' });
      const { cols } = r.map;
      const at = blockAt(r.map.spawn);
      const spots = dressPlan(r, CAVE_DRESS).filter((p) => p.kind === 'scaffold').map((p) => [p.cell % cols, Math.floor(p.cell / cols)] as const);
      spots.forEach(([c, z], i) => {
        expect(Math.abs(c - at.c) + Math.abs(z - at.r)).toBeGreaterThanOrEqual(SCAFFOLD_FROM_START);
        for (const [c2, z2] of spots.slice(i + 1)) expect(Math.abs(c - c2) + Math.abs(z - z2)).toBeGreaterThanOrEqual(SCAFFOLD_APART);
      });
    }
  });
  it('1 JAN: no lamp burns on solid rock', () => {
    for (const b of MINE_BAND_LOOKS) expect(b.prop.kinds).not.toContain('lamp');
  });
  it('the HUD line and the sign name the shaft', () => {
    expect(depthTitle(4, { id: 'spring' })).toBe('Depth 4 \u00b7 Warm Spring');
    for (const s of ALL) expect(depthTitle(10, s).length).toBeLessThanOrEqual(26);
  });
});
