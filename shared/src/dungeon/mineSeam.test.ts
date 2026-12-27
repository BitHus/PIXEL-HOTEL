import { describe, expect, it } from 'vitest';
import { CAVE_ORE_BAND, MINE_SEAM_DEPTHS, MINE_SEAM_KINDS, MINE_SEAM_NODES_MAX, MINE_SEAM_NODES_MIN } from '../config.ts';
import type { GameState } from '../gameState.ts';
import { createNewPlayer } from '../newPlayer.ts';
import { startMine } from './bank.ts';
import { generateCaveFloor } from './caveGen.ts';
import { simulateMine } from './caveSim.ts';
import { withSteadyGems } from './steadyGems.ts';
import { getMineBlock, type MineBlockId } from './mineBlocks.ts';
import { seamAt, seamLine, seamOfDay } from './mineSeam.ts';
import { giveBasicTools } from '../toolNeed.ts';

const DAY = 86_400_000;
const oreNodes = (kinds: readonly (MineBlockId | '')[]): number =>
  kinds.filter((k) => k !== '' && k !== 'bedrock' && !getMineBlock(k).filler && !getMineBlock(k).rare).length;

describe("RT3 today's seam: the day's pick", () => {
  it('is the same for a day, a listed depth and an ore allowed at that depth', () => {
    for (let day = 20_000; day < 20_200; day++) {
      const s = seamOfDay(day)!;
      expect(s).toEqual(seamOfDay(day));
      expect(MINE_SEAM_DEPTHS).toContain(s.depth);
      const allowed = MINE_SEAM_KINDS.filter((k) => s.depth >= k.fromDepth).map((k) => k.kind);
      expect(allowed).toContain(s.kind);
    }
  });
  it('moves between days (several depths and both ores over a month or two)', () => {
    const seams = Array.from({ length: 60 }, (_, i) => seamOfDay(20_400 + i)!);
    expect(new Set(seams.map((s) => s.depth)).size).toBeGreaterThanOrEqual(4);
    expect(new Set(seams.map((s) => s.kind)).size).toBe(2);
  });
  it('seamAt follows the UTC day: the same all day, the next day may differ; the kill switch gives none', () => {
    const day = 20_430;
    expect(seamAt(day * DAY)).toEqual(seamOfDay(day));
    expect(seamAt(day * DAY + DAY - 1)).toEqual(seamOfDay(day));
    expect(seamAt((day + 1) * DAY)).toEqual(seamOfDay(day + 1));
    expect(seamOfDay(day, false)).toBeNull();
    expect(seamAt(day * DAY, false)).toBeNull();
  });
  it('one plain line', () => {
    expect(seamLine({ day: 1, depth: 4, kind: 'iron' })).toBe('Today: an iron seam at depth 4');
    expect(seamLine({ day: 1, depth: 6, kind: 'mithril' })).toBe('Today: a mithril seam at depth 6');
    expect(seamLine(null)).toBeNull();
  });
});

describe("RT3 today's seam: a mine visit carries it", () => {
  it('startMine with a time carries that day\'s seam; the seam depth floor has the vein; without a time there is none', () => {
    const s0 = giveBasicTools(createNewPlayer(undefined, 1000), 'pickaxe');
    const state: GameState = { ...s0, player: { ...s0.player, level: 3, xp: 200, mineDeepest: 7 } };
    let day = 20_400;
    while (seamOfDay(day)!.depth !== 4) day++;
    const r = startMine(state, 4242, 4, day * DAY + 5000)!;
    expect(r.run.seam).toEqual(seamOfDay(day));
    expect(r.run.dig!.seam!.length).toBeGreaterThanOrEqual(MINE_SEAM_NODES_MIN);
    const plain = startMine(state, 4242, 4)!;
    expect(plain.run.seam).toBeUndefined();
    expect(plain.run.dig!.seam).toBeUndefined();
  });
});

describe("RT3 today's seam: the cave floor", () => {
  const SEEDS = [11, 202, 3003, 40_004, 77_777];
  it('lays one connected vein of the seam ore on its own depth only', () => {
    for (const seed of SEEDS) {
      for (const depth of MINE_SEAM_DEPTHS) {
        const kind: MineBlockId = depth >= 5 ? 'mithril' : 'iron';
        const plan = generateCaveFloor(seed, depth, { depth, kind });
        const cells = plan.dig.seam!;
        expect(cells.length, `seed ${seed} depth ${depth}`).toBeGreaterThanOrEqual(MINE_SEAM_NODES_MIN);
        expect(cells.length).toBeLessThanOrEqual(MINE_SEAM_NODES_MAX);
        for (const c of cells) expect(plan.dig.kinds[c]).toBe(kind);
        expect(cells).not.toContain(plan.ladder);
        // connected (4-neighbours or diagonal like the lodes' NEIGH)
        const set = new Set(cells);
        const seen = new Set([cells[0]!]);
        const todo = [cells[0]!];
        while (todo.length) {
          const c = todo.pop()!;
          for (const o of cells) {
            if (seen.has(o)) continue;
            if (Math.abs((o % 40) - (c % 40)) <= 1 && Math.abs(Math.floor(o / 40) - Math.floor(c / 40)) <= 1) {
              seen.add(o);
              todo.push(o);
            }
          }
        }
        expect(seen.size).toBe(set.size);
        // another depth's floor is exactly the plain floor
        const other = depth === 8 ? 7 : depth + 1;
        expect(generateCaveFloor(seed, other, { depth, kind }).dig.kinds).toEqual(generateCaveFloor(seed, other).dig.kinds);
        expect(generateCaveFloor(seed, other, { depth, kind }).dig.seam).toBeUndefined();
      }
    }
  });
  it('takes its nodes out of the ore budget: ore nodes per seam floor within the cave ore band of the plain floor', () => {
    let plain = 0;
    let seamed = 0;
    for (const seed of SEEDS) {
      for (const depth of MINE_SEAM_DEPTHS) {
        plain += oreNodes(generateCaveFloor(seed, depth).dig.kinds);
        seamed += oreNodes(generateCaveFloor(seed, depth, { depth, kind: depth >= 5 ? 'mithril' : 'iron' }).dig.kinds);
      }
    }
    expect(seamed / plain).toBeGreaterThanOrEqual(1 - CAVE_ORE_BAND);
    expect(seamed / plain).toBeLessThanOrEqual(1 + CAVE_ORE_BAND);
  });
  it('balance gate: a focused cave hour with a seam keeps the ore per hour (+-band) and never more gem piles (seam nodes drop none)', () => {
    const seeds = [101, 1078, 2055];
    const run = (seam: { day: number; depth: number; kind: MineBlockId } | undefined) =>
      seeds.map((seed) => withSteadyGems(() => simulateMine({ mode: 'cave', seed, ms: 20 * 60_000, ...(seam ? { seam } : {}) })));
    const base = run(undefined);
    const withSeam = run({ day: 0, depth: 2, kind: 'iron' });
    const sum = (rs: typeof base, f: (r: (typeof base)[number]) => number): number => rs.reduce((a, r) => a + f(r), 0);
    const ore = sum(withSeam, (r) => r.ore) / sum(base, (r) => r.ore);
    expect(ore, `ore ratio ${ore.toFixed(3)}`).toBeGreaterThanOrEqual(1 - CAVE_ORE_BAND);
    expect(ore, `ore ratio ${ore.toFixed(3)}`).toBeLessThanOrEqual(1 + CAVE_ORE_BAND);
    const gems = sum(withSeam, (r) => r.oreGems) / Math.max(1, sum(base, (r) => r.oreGems));
    expect(gems, `ore-gem ratio ${gems.toFixed(3)}`).toBeLessThanOrEqual(1 + CAVE_ORE_BAND);
    expect(sum(withSeam, (r) => r.stalls)).toBe(0);
  }, 120_000);
});
