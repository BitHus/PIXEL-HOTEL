import { describe, expect, it } from 'vitest';
import { MINE_SHAPE_WEIGHTS, MINE_SPECIAL_CHANCE } from '../config.ts';
import { CAVE_PLANS, MINE_SHAPE_WORDS, MINE_SHAPES, mineShapeOf } from './cavePlans.ts';
import { simulateMine } from './caveSim.ts';
import { blockAt } from './grid.ts';
import { getMineBlock } from './mineBlocks.ts';
import { MINE_MOODS, mineDayOf, mineMoodOf, mineSpecialOf, runMood, withSpecial, type MineSpecialId } from './mineVariety.ts';
import { caveFloor, newCaveRun, type DigState, type DungeonMap } from './run.ts';
import { withOreSizes } from './oreSize.ts';
import { shaftMaps, shaftOffers, shaftsTo, withShaft } from './mineShafts.ts';
import { step } from './step.ts';

const SEEDS = 400;
const DEPTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/** Every cell reached from the spawn: `dig` = through nodes you can break too. */
function reached(map: DungeonMap, dig: DigState, digging: boolean): Set<number> {
  const s = blockAt(map.spawn);
  const from = s.r * map.cols + s.c;
  const seen = new Set([from]);
  const queue = [from];
  while (queue.length > 0) {
    const i = queue.pop()!;
    for (const j of [i - 1, i + 1, i - map.cols, i + map.cols]) {
      const k = dig.kinds[j];
      if (k === undefined || seen.has(j) || k === 'bedrock' || (k !== '' && (!digging || getMineBlock(k).unbreakable === true))) continue;
      seen.add(j);
      queue.push(j);
    }
  }
  return seen;
}
const cellOf = (map: DungeonMap, e: { x: number; y: number }): number => blockAt(e).r * map.cols + blockAt(e).c;

describe('every run another mine', () => {
  it('the drawn plans are 18 x 18, know their letters and have one start each', () => {
    for (const plan of Object.values(CAVE_PLANS).flat()) {
      expect(plan.length).toBe(18);
      for (const row of plan) expect(row).toMatch(/^[0-8S=~?.]{18}$/);
      expect(plan.join('').split('S').length).toBe(2);
    }
  });

  it('400 seeds, every depth: all of the floor is reached, the ladder too, nothing stands in the water', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= SEEDS; seed++) {
      const depth = DEPTHS[seed % 10]!;
      // A plain floor, the calm shaft's, the bold shaft's: each in turn.
      const way = depth === 1 ? 0 : seed % 3;
      const shaft = way === 0 ? null : shaftsTo(seed, depth, true)[way - 1]!;
      const { map, dig, enemies } = withShaft(caveFloor(seed, depth, null, true, true, way === 2), seed, depth, shaft);
      const tag = `seed ${seed} depth ${depth} ${dig.shape} ${dig.special?.id ?? ''} ${shaft?.id ?? ''}`;
      seen.add(dig.shape!);
      const walk = reached(map, dig, false);
      const all = reached(map, dig, true);
      const vault = new Set(Object.values(dig.finds ?? {}).flatMap((f) => f.cells ?? []));
      const lanterns = new Set(dig.hollow ? [dig.hollow.chest, ...dig.hollow.lanterns] : []);
      dig.kinds.forEach((k, i) => {
        if (k === 'bedrock' || vault.has(i) || lanterns.has(i)) return;
        // An expect only for a wrong cell: they are slow.
        if (k === '' && dig.special?.id !== 'nook' && !walk.has(i)) expect(walk.has(i), `${tag} floor ${i}`).toBe(true);
        if (!all.has(i)) expect(all.has(i), `${tag} cell ${i} ${k}`).toBe(true);
        if (map.blocks[i] !== (k === '' ? 'floor' : 'wall')) expect(map.blocks[i], tag).toBe(k === '' ? 'floor' : 'wall');
      });
      const exit = map.exit.r * map.cols + map.exit.c;
      expect(exit, tag).toBe(dig.ladder);
      expect([exit - 1, exit + 1, exit - map.cols, exit + map.cols].some((i) => walk.has(i)), `${tag} ladder`).toBe(true);
      const wet = new Set(dig.water ?? []);
      for (const i of wet) expect(dig.kinds[i], tag).toBe('bedrock');
      for (const v of dig.walls ?? []) for (const i of [...v.trunk, ...v.fork.flatMap((f) => f.cells)]) expect(wet.has(i), tag).toBe(false);
      for (const i of vault) expect(wet.has(i), tag).toBe(false);
      for (const e of enemies) expect(dig.kinds[cellOf(map, e)], tag).toBe('');
      for (const h of dig.hazards) expect(dig.kinds[h.r * map.cols + h.c], tag).toBe('');
    }
    expect([...seen].sort()).toEqual([...MINE_SHAPES].sort());
  }, 120_000);

  it('the same seed gives the same floor; the shapes differ and never come twice in a row', () => {
    expect(caveFloor(7, 4, null, true, true)).toEqual(caveFloor(7, 4, null, true, true));
    const count = new Map<string, number>();
    for (let seed = 1; seed <= 300; seed++) {
      const mood = mineMoodOf(seed);
      const run = DEPTHS.map((d) => mineShapeOf(seed, d, mood));
      run.forEach((s, i) => {
        count.set(s, (count.get(s) ?? 0) + 1);
        if (i > 0) expect(s).not.toBe(run[i - 1]);
      });
    }
    for (const id of Object.keys(MINE_SHAPE_WEIGHTS)) expect(count.get(id)! / 3000, id).toBeGreaterThan(0.1);
    expect(new Set(Array.from({ length: 60 }, (_, s) => mineMoodOf(s)))).toEqual(new Set(MINE_MOODS));
  });

  it('two floors of one shape are not the same map', () => {
    const maps = new Set<string>();
    let n = 0;
    for (let seed = 1; seed <= 120; seed++) {
      const f = caveFloor(seed, 3, null, false, true);
      if (f.dig.shape !== 'isles') continue;
      n++;
      maps.add(f.dig.kinds.map((k) => (k === 'bedrock' ? '#' : '.')).join(''));
    }
    expect(n).toBeGreaterThan(8);
    expect(maps.size).toBe(n);
  });

  it('a great-vein day has one long vein and bigger ore, a scatter day none and smaller ore', () => {
    const big = { vein: [0, 0], scatter: [0, 0] };
    for (let seed = 1; seed <= 200; seed++) {
      const day = mineDayOf(seed, 5);
      if (day !== 'vein' && day !== 'scatter') continue;
      const f = withOreSizes(caveFloor(seed, 5, null, false, true), seed, 5, true);
      if (day === 'scatter') expect(f.dig.lodes ?? []).toEqual([]);
      else expect(Math.max(0, ...(f.dig.lodes ?? []).map((l) => l.length)), `seed ${seed}`).toBeGreaterThanOrEqual(5);
      const sizes = Object.values(f.dig.sizes ?? {});
      big[day][0]! += sizes.filter((x) => x === 'big').length;
      big[day][1]! += sizes.length;
    }
    expect(big.vein[0]! / big.vein[1]!).toBeGreaterThan(3 * (big.scatter[0]! / big.scatter[1]!));
  });

  it('a special comes now and then, never on depth 1, and only moves the ore the floor had', () => {
    let n = 0;
    const laid = new Map<MineSpecialId, number>();
    for (let seed = 1; seed <= 500; seed++) {
      expect(mineSpecialOf(seed, 1)).toBeNull();
      const id = mineSpecialOf(seed, 4);
      if (!id) continue;
      n++;
      const { dig } = caveFloor(seed, 4, null, true, true);
      if (!dig.special) continue;
      laid.set(id, (laid.get(id) ?? 0) + 1);
    }
    expect(n / 500).toBeGreaterThan(MINE_SPECIAL_CHANCE - 0.06);
    expect(n / 500).toBeLessThan(MINE_SPECIAL_CHANCE + 0.06);
    expect(laid.size).toBe(4);
    expect([...laid.values()].reduce((a, b) => a + b, 0) / n).toBeGreaterThan(0.85); // hardly ever no room for it
    const ore = (d: DigState): number => d.kinds.filter((k) => k !== '' && !getMineBlock(k).filler && !getMineBlock(k).unbreakable && getMineBlock(k).drop).length + Object.values(d.finds ?? {}).reduce((a, f) => a + (f.holds?.length ?? 0), 0);
    for (let seed = 1; seed <= 60; seed++) {
      const plain = caveFloor(seed, 4, null, true, false);
      for (const id of ['camp', 'nook', 'dark'] as const) expect(ore(withSpecial(plain, seed, 4, id).dig), `${id} ${seed}`).toBe(ore(plain.dig));
      expect(ore(withSpecial(plain, seed, 4, 'caps').dig)).toBeLessThanOrEqual(ore(plain.dig));
    }
  });

  it('the two shafts lead to two different maps, neither one of the floor above, and the card tells the truth', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const mood = mineMoodOf(seed);
      for (let depth = 2; depth <= 10; depth++) {
        const both = [mineShapeOf(seed, depth, mood), mineShapeOf(seed, depth, mood, true)];
        const above = [mineShapeOf(seed, depth - 1, mood), mineShapeOf(seed, depth - 1, mood, true)];
        expect(new Set([...both, ...above]).size, `seed ${seed} depth ${depth}`).toBe(4);
      }
    }
    for (let seed = 1; seed <= 12; seed++) {
      for (const pick of [0, 1] as const) {
        const start = newCaveRun({ seed, xp: 0, gear: ['steel_pickaxe'], potions: 0 });
        const r = { ...start, status: 'exit_choice' as const };
        const words = shaftMaps(r)!;
        const next = step(r, [{ t: 'choose_exit', choice: 'deeper', shaft: shaftOffers(r)![pick].id }], 0, () => 0.5);
        expect(next.floor).toBe(2);
        expect(MINE_SHAPE_WORDS[next.dig!.shape!], `seed ${seed} way ${pick}`).toBe(words[pick]);
      }
    }
    expect(shaftMaps(newCaveRun({ seed: 3, xp: 0, gear: [], potions: 0, varied: false }))).toBeNull();
  });

  it('a run remembers it; one without it is as before', () => {
    const o = { seed: 3, xp: 0, gear: [], potions: 0 };
    expect(runMood(newCaveRun(o))).toBe(mineMoodOf(3));
    const old = newCaveRun({ ...o, varied: false });
    expect(old.varied).toBeUndefined();
    expect(old.dig!.shape).toBeUndefined();
    expect(runMood(old)).toBeNull();
  });

  it('BALANCE: an hour pays the same ore and value as the rolled floors', () => {
    const sum = (varied: boolean): number[] => {
      const runs = [101, 1078, 2055, 3032, 4009, 4986].map((seed) => simulateMine({ mode: 'cave', seed, gear: [], detourMax: 40, ms: 60 * 60_000, varied }));
      expect(runs.reduce((a, r) => a + r.stalls, 0)).toBe(0);
      return [runs.reduce((a, r) => a + r.ore, 0), runs.reduce((a, r) => a + r.value, 0)];
    };
    const [before, after] = [sum(false), sum(true)];
    for (const i of [0, 1]) expect(Math.abs(after[i]! / before[i]! - 1), `${after[i]} / ${before[i]}`).toBeLessThan(0.07);
  }, 240_000);
});
