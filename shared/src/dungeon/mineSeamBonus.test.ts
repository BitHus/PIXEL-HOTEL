import { describe, expect, it } from 'vitest';
import { MINE_SEAM_BONUS, PICKAXE_COOLDOWN_MS } from '../config.ts';
import { seededRng } from '../rng.ts';
import { blockCenter } from './grid.ts';
import { seamBonus, seamBonusFor, seamCount, seamLabel, seamOfDay } from './mineSeam.ts';
import { tallyBonusFor } from './mineTally.ts';
import { newCaveRun, type DungeonRun } from './run.ts';
import { step } from './step.ts';

/** A visit at the seam depth of the first day (from 20 400) whose seam is of `kind`. */
function seamRun(kind: 'iron' | 'mithril'): DungeonRun {
  let day = 20_400;
  while (seamOfDay(day)!.kind !== kind) day++;
  const seam = seamOfDay(day)!;
  const r = newCaveRun({ seed: 4242, xp: 0, gear: [], potions: 0, depth: seam.depth, seam });
  return { ...r, player: { ...r.player, minesMithril: true, hp: 9999 }, enemies: [] };
}

/** Clears every listed cell but the last straight away, then digs the last one with taps (the real swing). */
function digLast(r: DungeonRun, cells: readonly number[]): DungeonRun {
  const cols = r.map.cols;
  const last = cells[cells.length - 1]!;
  const kinds = r.dig!.kinds.slice();
  const blocks = r.map.blocks.slice();
  for (const c of cells.slice(0, -1)) {
    kinds[c] = '';
    blocks[c] = 'floor';
  }
  r = { ...r, dig: { ...r.dig!, kinds }, map: { ...r.map, blocks } };
  const side = [last + cols, last - cols, last - 1, last + 1].find((n) => r.map.blocks[n] === 'floor')!;
  const at = blockCenter(side % cols, Math.floor(side / cols));
  r = { ...r, player: { ...r.player, x: at.x, y: at.y, path: [] } };
  const s = seededRng(9);
  const events: DungeonRun['events'] = [];
  for (let k = 0; k < 30 && r.dig!.kinds[last] !== ''; k++) {
    r = step(r, [{ t: 'click_dig', c: last % cols, r: Math.floor(last / cols) }], 0, s);
    events.push(...r.events);
    r = step(r, [], PICKAXE_COOLDOWN_MS, s);
    events.push(...r.events);
  }
  return { ...r, events };
}

describe("BIG-MINE-1 SEAM BONUS: today's seam pays a sure bar when fully broken", () => {
  it('pure: nothing until every seam node is broken, then the bar of its kind, never twice; items only', () => {
    const kinds = ['iron', 'iron', 'stone', ''] as const;
    const dig = { kinds: [...kinds], seam: [0, 1] };
    expect(seamCount(dig)).toEqual({ broken: 0, total: 2 });
    expect(seamBonus(dig, 'iron')).toBeNull();
    const done = { kinds: ['', '', 'stone', ''] as ('' | 'stone')[], seam: [0, 1] };
    expect(seamBonus(done, 'iron')).toEqual(MINE_SEAM_BONUS.iron);
    expect(seamBonus(done, 'mithril')).toEqual(MINE_SEAM_BONUS.mithril);
    expect(seamBonus({ ...done, seamPaid: true }, 'iron')).toBeNull();
    expect(seamBonus({ kinds: [], seam: undefined }, 'iron')).toBeNull();
    expect(seamBonusFor('coal')).toBeNull();
    for (const b of Object.values(MINE_SEAM_BONUS)) expect(['gem', 'gems', 'gold']).not.toContain(b.item);
  });
  it('the HUD word: above the seam its depth, on it the count, after it nothing', () => {
    const r = seamRun('iron');
    const d = r.seam!.depth;
    expect(seamLabel(r)).toBe(`iron seam 0/${r.dig!.seam!.length}`);
    expect(seamLabel({ ...r, floor: d - 1 })).toBe(`seam at depth ${d}`);
    expect(seamLabel({ ...r, floor: d + 1 })).toBeNull();
    expect(seamLabel({ ...r, dig: { ...r.dig!, seamPaid: true } })).toBe('seam done');
    expect(seamLabel({ ...r, seam: undefined })).toBeNull();
  });
  for (const kind of ['iron', 'mithril'] as const) {
    it(`in the run (${kind}): breaking the last seam node pays the bar once and marks the floor`, () => {
      const r0 = seamRun(kind);
      const cells = r0.dig!.seam!.filter((c) => r0.dig!.kinds[c] === kind);
      expect(cells.length).toBeGreaterThan(0);
      const r = digLast(r0, cells);
      const paid = r.events.filter((e) => e.t === 'seam_cleared');
      expect(paid).toEqual([{ t: 'seam_cleared', item: MINE_SEAM_BONUS[kind].item, qty: MINE_SEAM_BONUS[kind].qty }]);
      expect(r.dig!.seamPaid).toBe(true);
      expect(seamBonus(r.dig, kind)).toBeNull();
    });
  }
});

describe('BIG-MINE-1 TALLY FULL: the last vein node says what waits at the ladder', () => {
  it('fires once, with the floor bonus, when the last vein node breaks', () => {
    const r0 = newCaveRun({ seed: 4242, xp: 0, gear: [], potions: 0, depth: 2 });
    const r1 = { ...r0, player: { ...r0.player, hp: 9999 }, enemies: [] };
    const cells = r1.dig!.tally!.veins.flat();
    const r = digLast(r1, cells);
    const b = tallyBonusFor(2);
    expect(r.events.filter((e) => e.t === 'tally_full')).toEqual([{ t: 'tally_full', item: b.item, qty: b.qty }]);
    expect(r.events.some((e) => e.t === 'tally_bonus')).toBe(false); // paid at the ladder, not here
  });
});
