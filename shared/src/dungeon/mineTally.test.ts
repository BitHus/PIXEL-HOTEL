import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { MINE_TALLY_BONUS, MINE_TALLY_ENABLED } from '../config.ts';
import { seededRng } from '../rng.ts';
import { getMineBlock, type MineBlockId } from './mineBlocks.ts';
import { floorVeins, isVeinKind, tallyBonus, tallyBonusFor, tallyCount, tallyLabel } from './mineTally.ts';
import { newCaveRun, type DungeonRun } from './run.ts';
import { bagLoot } from './runBag.ts';
import { step } from './step.ts';
import { simulateMine } from './caveSim.ts';

const KINDS: (MineBlockId | '')[] = ['', '', 'stone', 'dirt', 'coal', 'copper', 'iron', 'mithril', 'crystal', 'bedrock'];
const grid = fc.integer({ min: 1, max: 9 }).chain((cols) =>
  fc.array(fc.constantFrom(...KINDS), { minLength: cols, maxLength: cols * 9 }).map((kinds) => ({ cols, kinds })),
);

describe('MINE FLOOR TALLY: pure rule', () => {
  it('floorVeins splits exactly the breakable ore cells into same-kind connected groups (property)', () => {
    fc.assert(
      fc.property(grid, fc.boolean(), ({ cols, kinds }, canHard) => {
        const veins = floorVeins(kinds, cols, canHard);
        const cells = veins.flat();
        expect(new Set(cells).size).toBe(cells.length); // disjoint
        const ore = kinds.flatMap((k, i) => (isVeinKind(k, canHard) ? [i] : []));
        expect([...cells].sort((a, b) => a - b)).toEqual(ore); // covers every ore cell, nothing else
        for (const v of veins) {
          expect(new Set(v.map((c) => kinds[c])).size).toBe(1);
          // connected: a flood inside the vein from its first cell reaches all of it
          const inV = new Set(v);
          const seen = new Set([v[0]!]);
          const stack = [v[0]!];
          while (stack.length) {
            const c = stack.pop()!;
            for (const n of [c % cols > 0 ? c - 1 : -1, c % cols < cols - 1 ? c + 1 : -1, c - cols, c + cols]) if (inV.has(n) && !seen.has(n)) (seen.add(n), stack.push(n));
          }
          expect(seen.size).toBe(v.length);
        }
      }),
    );
  });

  it('mithril counts only with a pickaxe that breaks it; filler, rare and bedrock never', () => {
    expect(isVeinKind('mithril', false)).toBe(false);
    expect(isVeinKind('mithril', true)).toBe(true);
    for (const k of ['stone', 'dirt', 'clay', 'crystal', 'diamond', 'bedrock', ''] as const) expect(isVeinKind(k, true)).toBe(false);
  });

  it('the bonus is a sure item, never gems or ore, for every depth', () => {
    const ore = new Set(['coal', 'copper_ore', 'iron_ore', 'silver_ore', 'gold_ore', 'cobalt_ore', 'mithril_ore', 'crystal', 'gold_nugget', 'diamond', 'gem', 'gems', 'gold']);
    for (const b of MINE_TALLY_BONUS) expect(ore.has(b.item)).toBe(false);
    for (let d = 1; d <= 12; d++) {
      const b = tallyBonusFor(d);
      expect(b.qty).toBeGreaterThan(0);
      expect(ore.has(b.item)).toBe(false);
    }
  });

  it('counts cleared veins; pays only when all are cleared and not yet paid', () => {
    const kinds: (MineBlockId | '')[] = ['coal', 'coal', '', 'iron', '', 'stone'];
    const dig = { depth: 2, kinds, tally: { veins: floorVeins(kinds, 3, false) } };
    expect(tallyCount(dig)).toEqual({ cleared: 0, total: 2 });
    expect(tallyLabel(dig)).toBe('veins 0/2');
    expect(tallyBonus(dig)).toBeNull();
    const done = { ...dig, kinds: ['', '', '', '', '', 'stone'] as (MineBlockId | '')[] };
    expect(tallyLabel(done)).toBe('veins 2/2');
    expect(tallyBonus(done)).toEqual(tallyBonusFor(2));
    expect(tallyBonus({ ...done, tally: { ...done.tally, paid: true } })).toBeNull();
    expect(tallyLabel({ kinds, tally: { veins: [] } })).toBeNull();
    expect(tallyCount(undefined)).toBeNull();
  });
});

describe('MINE FLOOR TALLY: in the run', () => {
  const start = (seed: number, depth = 1): DungeonRun => newCaveRun({ seed, xp: 0, gear: [], potions: 0, depth });

  it('a cave floor counts its veins; tally:false has none; the floor itself is the same', () => {
    if (!MINE_TALLY_ENABLED) return;
    for (let seed = 1; seed <= 12; seed++) {
      const on = start(seed * 31, 1 + (seed % 10));
      const off = newCaveRun({ seed: seed * 31, xp: 0, gear: [], potions: 0, depth: 1 + (seed % 10), tally: false });
      expect(on.dig!.tally!.veins.length).toBeGreaterThan(0);
      expect(off.dig!.tally).toBeUndefined();
      const { tally: _t, ...rest } = on.dig!;
      expect(rest).toEqual(off.dig);
      for (const v of on.dig!.tally!.veins) for (const c of v) expect(getMineBlock(on.dig!.kinds[c] as MineBlockId).filler).not.toBe(true);
    }
  });

  it('every vein cleared + the ladder = the bonus once, in the bag; the next floor gets its own tally', () => {
    if (!MINE_TALLY_ENABLED) return;
    let r = start(4242);
    const kinds = [...r.dig!.kinds];
    for (const v of r.dig!.tally!.veins) for (const c of v) kinds[c] = '';
    r = { ...r, status: 'exit_choice', dig: { ...r.dig!, kinds } };
    const next = step(r, [{ t: 'choose_exit', choice: 'deeper' }], 0, seededRng(1));
    const b = tallyBonusFor(1);
    expect(next.events).toContainEqual({ t: 'tally_bonus', item: b.item, qty: b.qty });
    expect(bagLoot(next.bag).find((l) => l.item === b.item)?.qty).toBe(b.qty);
    expect(next.floor).toBe(2);
    expect(next.dig!.tally).toBeDefined();
    expect(next.dig!.tally!.paid).toBeUndefined();
  });

  it('balance gate: the tally adds at most 15% item value per focused hour and moves no ore (greedy bot, wide detour)', () => {
    if (!MINE_TALLY_ENABLED) return;
    const o = { mode: 'cave' as const, seed: 101, detourMax: 40, ms: 8 * 60_000 };
    const off = simulateMine({ ...o, tally: false });
    const on = simulateMine(o);
    expect(on.ore).toBe(off.ore);
    expect(on.tallyBonuses).toBeGreaterThan(0);
    expect(on.value / off.value, `value ratio ${(on.value / off.value).toFixed(3)}`).toBeLessThanOrEqual(1.15);
  }, 120_000);

  it('a floor with a vein left pays nothing at the ladder', () => {
    if (!MINE_TALLY_ENABLED) return;
    const r = { ...start(4242), status: 'exit_choice' as const };
    const next = step(r, [{ t: 'choose_exit', choice: 'deeper' }], 0, seededRng(1));
    expect(next.events.some((e) => e.t === 'tally_bonus')).toBe(false);
  });
});
