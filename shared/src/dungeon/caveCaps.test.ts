import { describe, expect, it } from 'vitest';
import { CAP_SPORE_CHANCE, DIG_DEPTH_MAX } from '../config.ts';
import { isMaterialId } from '../materials.ts';
import { seededRng } from '../rng.ts';
import { blockCenter } from './grid.ts';
import { generateCaveFloor } from './caveGen.ts';
import { capLoot, capRolls, withCaps } from './caveCaps.ts';
import { newCaveRun } from './run.ts';
import { step } from './step.ts';

describe('M4 caps in the mine', () => {
  it('brown caps above, glowcaps in the quartz, nothing in the obsidian; a grotto grows more', () => {
    expect(capRolls(1, false)?.cap).toBe('brown_cap');
    expect(capRolls(5, false)).toBeNull();
    expect(capRolls(5, true)?.cap).toBe('brown_cap');
    expect(capRolls(7, true)?.cap).toBe('glowcap');
    expect(capRolls(9, true)).toBeNull();
    expect(capRolls(2, true)!.chances.length).toBe(2);
  });

  it('only marks dirt that stands there: no kind changes, at most two a floor, same seed = same caps', () => {
    let caps = 0;
    for (let seed = 1; seed <= 60; seed++) {
      for (let depth = 1; depth <= DIG_DEPTH_MAX; depth++) {
        const base = generateCaveFloor(seed, depth, null);
        const plan = withCaps(base, seed, depth);
        expect(withCaps(base, seed, depth)).toEqual(plan);
        expect(withCaps(base, seed, depth, false)).toBe(base);
        expect(plan.dig.kinds).toEqual(base.dig.kinds);
        const mine = Object.entries(plan.dig.finds ?? {}).filter(([, f]) => f.kind === 'cap');
        expect(mine.length).toBeLessThanOrEqual(2);
        for (const [cell] of mine) {
          expect(plan.dig.kinds[Number(cell)]).toBe('dirt');
          expect(base.dig.finds?.[Number(cell)]).toBeUndefined();
        }
        caps += mine.length;
      }
    }
    expect(caps / 600).toBeGreaterThan(0.15);
    expect(caps / 600).toBeLessThan(0.6);
  });

  it('one tap picks it: the cap, now and then its spore, never the dirt', () => {
    const rng = seededRng(4);
    let spores = 0;
    for (let i = 0; i < 2000; i++) {
      const l = capLoot('brown_cap', rng);
      expect(l[0]).toEqual({ item: 'brown_cap', qty: 1 });
      if (l[1]) spores++;
      for (const x of l) expect(isMaterialId(x.item)).toBe(true);
    }
    expect(spores / 2000).toBeCloseTo(CAP_SPORE_CHANCE, 1);
    expect(isMaterialId(capLoot('glowcap', () => 0)[1]!.item)).toBe(true);

    for (let seed = 1; seed < 40; seed++) {
      let run = { ...newCaveRun({ seed, xp: 0, gear: [], potions: 0, hollow: false }), enemies: [] };
      const found = Object.entries(run.dig!.finds ?? {}).find(([, f]) => f.kind === 'cap');
      if (!found) continue;
      const cell = Number(found[0]);
      const { cols } = run.map;
      const side = [1, -1, cols, -cols].find((o) => run.dig!.kinds[cell + o] === '');
      if (side === undefined) continue;
      const at = blockCenter((cell + side) % cols, Math.floor((cell + side) / cols));
      run = { ...run, player: { ...run.player, x: at.x, y: at.y } };
      run = step(run, [{ t: 'click_dig', c: cell % cols, r: Math.floor(cell / cols), tap: true }], 50, seededRng(2)) as typeof run;
      expect(run.dig!.kinds[cell]).toBe('');
      expect(run.events.find((e) => e.t === 'dig_broken')).toMatchObject({ find: 'cap' });
      expect(run.drops?.some((d) => d.item === 'brown_cap')).toBe(true);
      expect(run.drops?.some((d) => d.item === 'dirt')).toBe(false);
      return;
    }
    throw new Error('no cap found');
  });
});
