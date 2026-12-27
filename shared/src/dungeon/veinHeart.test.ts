import { describe, expect, it } from 'vitest';
import { CAVE_ORE_BAND, VEIN_HEART_MIN, VEIN_HEART_ORE, VEIN_HEART_TRAIL } from '../config.ts';
import { seededRng } from '../rng.ts';
import { simulateMine, type MineSimOptions } from './caveSim.ts';
import { withSteadyGems } from './steadyGems.ts';
import { blockAt, blockCenter } from './grid.ts';
import { getMineBlock, type MineBlockId } from './mineBlocks.ts';
import { seamAt } from './mineSeam.ts';
import { withShaft } from './mineShafts.ts';
import { tallyCount } from './mineTally.ts';
import { caveFloor, newCaveRun, type DungeonRun } from './run.ts';
import { step } from './step.ts';
import { heartGuarded, planVeinHearts, withVeinHearts } from './veinHeart.ts';

const SEEDS = Array.from({ length: 25 }, (_, i) => 11 + i * 131);
const next4 = (i: number, cols: number): number[] => [i - 1, i + 1, i - cols, i + cols];

/** A visit on `depth` with a heart that a steel pickaxe may dig, without monsters or loose floor. */
function visit(depth: number, ok: (r: DungeonRun) => boolean = () => true, seam: DungeonRun['seam'] | null = null): DungeonRun {
  for (let seed = 1; seed < 400; seed++) {
    const r = newCaveRun({ seed, xp: 0, gear: ['steel_pickaxe'], potions: 0, depth, seam, hollow: false });
    if (r.dig!.hearts!.length > 0 && ok(r)) return { ...r, enemies: [], dig: { ...r.dig!, hazards: [] } };
  }
  throw new Error('no floor with a heart');
}

/** Digs one cell from right beside it until it breaks; every event on the way. */
function dig(r0: DungeonRun, cell: number, seed = 5): { run: DungeonRun; events: DungeonRun['events'] } {
  const cols = r0.map.cols;
  const side = next4(cell, cols).find((c) => r0.dig!.kinds[c] === '')!;
  expect(side, 'a free side').toBeDefined();
  const at = blockCenter(side % cols, Math.floor(side / cols));
  let run: DungeonRun = { ...r0, player: { ...r0.player, x: at.x, y: at.y, path: [] } };
  const rng = seededRng(seed);
  const events: DungeonRun['events'] = [];
  for (let i = 0; i < 400; i++) {
    run = step(run, [{ t: 'click_dig', c: cell % cols, r: Math.floor(cell / cols) }], 50, rng);
    events.push(...run.events);
    if (run.events.some((e) => e.t === 'dig_broken' && e.cell === cell)) return { run, events };
  }
  throw new Error(`cell ${cell} never broke`);
}

/** The other nodes of the vein in an order a player can dig them: always one with a free side. */
function digRest(r0: DungeonRun): { run: DungeonRun; events: DungeonRun['events'] } {
  let run = r0;
  const events: DungeonRun['events'] = [];
  const h = r0.dig!.hearts![0]!;
  for (;;) {
    const left = h.vein.filter((c) => c !== h.cell && run.dig!.kinds[c] === h.kind);
    if (left.length === 0) return { run, events };
    const cell = left.find((c) => next4(c, run.map.cols).some((n) => run.dig!.kinds[n] === ''));
    expect(cell, 'the neat way is never shut').toBeDefined();
    const d = dig(run, cell!, left.length);
    run = d.run;
    events.push(...d.events);
  }
}
const heartEvents = (events: DungeonRun['events']) => events.filter((e) => e.t === 'vein_heart');

describe('vein hearts: the floor', () => {
  it('every big vein from depth 2 has one heart: its own node, open on one side, never in the way of the rest', () => {
    let n = 0;
    for (const seed of SEEDS) {
      for (const depth of [2, 4, 7, 10]) {
        const p = withVeinHearts(caveFloor(seed, depth, null, true), seed, depth, true);
        const { kinds, hearts } = p.dig;
        const { cols } = p.map;
        const s = blockAt(p.map.spawn);
        for (const h of hearts!) {
          n++;
          expect(h.vein.length).toBeGreaterThanOrEqual(VEIN_HEART_MIN);
          expect(h.vein).toContain(h.cell);
          expect(h.vein.every((c) => kinds[c] === h.kind)).toBe(true);
          expect(next4(h.cell, cols).some((c) => kinds[c] === '')).toBe(true);
          // The heart is the far end: nearer the way in lies at least one other node.
          const steps = (c: number): number => Math.abs((c % cols) - s.c) + Math.abs(Math.floor(c / cols) - s.r);
          expect(Math.min(...h.vein.map(steps))).toBeLessThan(steps(h.cell) + 1);
          // The neat way: peel the vein from the outside, the heart standing.
          const left = new Set(h.vein.filter((c) => c !== h.cell));
          const open = new Set<number>();
          for (let went = true; went; ) {
            went = false;
            for (const c of left) if (next4(c, cols).some((x) => kinds[x] === '' || open.has(x))) went = left.delete(c) && open.add(c) !== undefined;
          }
          expect(left.size).toBe(0);
        }
      }
    }
    expect(n).toBeGreaterThan(80);
  });

  it('the trail is free floor, one step at a time, and ends beside the heart', () => {
    for (const seed of SEEDS) {
      const p = withVeinHearts(caveFloor(seed, 6, null, true), seed, 6, true);
      for (const h of p.dig.hearts!) {
        expect(h.trail.length).toBeGreaterThan(0);
        expect(h.trail.length).toBeLessThanOrEqual(VEIN_HEART_TRAIL);
        expect(h.trail.every((c) => p.dig.kinds[c] === '')).toBe(true);
        for (let i = 1; i < h.trail.length; i++) expect(next4(h.trail[i]!, p.map.cols)).toContain(h.trail[i - 1]);
        expect(next4(h.cell, p.map.cols)).toContain(h.trail[h.trail.length - 1]);
      }
    }
  });

  it('only loose ore turns to stone for it; same seed = same floor; depth 1 and the switch off have none', () => {
    for (const seed of SEEDS) {
      const plain = caveFloor(seed, 5, null, true);
      const p = withVeinHearts(plain, seed, 5, true);
      expect(withVeinHearts(plain, seed, 5, true)).toEqual(p);
      const changed = p.dig.kinds.flatMap((k, i) => (k !== plain.dig.kinds[i] ? [i] : []));
      expect(changed.length).toBeLessThanOrEqual(2 * p.dig.hearts!.length);
      for (const i of changed) {
        expect(p.dig.kinds[i]).toBe('stone');
        expect(getMineBlock(plain.dig.kinds[i] as MineBlockId).filler).not.toBe(true);
        expect(p.dig.hearts!.some((h) => h.vein.includes(i))).toBe(false);
      }
      expect(withVeinHearts(plain, seed, 5, false)).toBe(plain);
      expect(planVeinHearts(plain.map, { ...plain.dig, depth: 1 })).toEqual([]);
    }
  });

  it("works on a shaft's floor too, and a visit carries its choice down", () => {
    const p = withVeinHearts(withShaft(caveFloor(42, 4, null, true), 42, 4, { id: 'lode', ore: 'iron' }), 42, 4, true);
    for (const h of p.dig.hearts!) expect(h.vein.every((c) => p.dig.kinds[c] === h.kind)).toBe(true);
    const o = { seed: 3, xp: 0, gear: [], potions: 0, depth: 1 };
    const down = (r: DungeonRun): DungeonRun => step({ ...r, status: 'exit_choice' }, [{ t: 'choose_exit', choice: 'deeper' }], 50, seededRng(1));
    expect(down(newCaveRun(o)).dig!.hearts).toBeDefined();
    expect(down(newCaveRun({ ...o, hearts: false })).dig!.hearts).toBeUndefined();
  });
});

describe('vein hearts: the choice', () => {
  it('heart first: its extra ore, and the rest of the vein is plain stone', () => {
    const r = visit(3);
    const h = r.dig!.hearts![0]!;
    expect(heartGuarded(r.dig, h.cell)).toBe(h.vein.length - 1);
    const tallyBefore = tallyCount(r.dig)!;
    const { run, events } = dig(r, h.cell);
    const rest = h.vein.filter((c) => c !== h.cell);
    expect(heartEvents(events)).toEqual([{ t: 'vein_heart', cell: h.cell, kind: h.kind, item: getMineBlock(h.kind).drop!.item, qty: VEIN_HEART_ORE, crumbled: rest }]);
    expect(rest.every((c) => run.dig!.kinds[c] === 'stone' && run.map.blocks[c] === 'wall')).toBe(true);
    expect(run.dig!.hearts!.some((x) => x.cell === h.cell)).toBe(false);
    // The vein is no goal any more: the count goes from n to n - 1, none cleared.
    expect(tallyCount(run.dig)).toEqual({ cleared: tallyBefore.cleared, total: tallyBefore.total - 1 });
    expect((run.dig!.lodes ?? []).flat().some((c) => rest.includes(c))).toBe(false);
    // The run it came from is untouched.
    expect(rest.every((c) => r.dig!.kinds[c] === h.kind)).toBe(true);
  });

  it('heart last: every node pays its ore and nothing crumbles', () => {
    const r = visit(3);
    const h = r.dig!.hearts![0]!;
    const first = digRest(r);
    expect(heartEvents(first.events)).toEqual([]);
    expect(heartGuarded(first.run.dig, h.cell)).toBe(0);
    const { run, events } = dig(first.run, h.cell);
    expect(heartEvents(events)).toMatchObject([{ cell: h.cell, qty: VEIN_HEART_ORE, crumbled: [] }]);
    expect(h.vein.every((c) => run.dig!.kinds[c] === '')).toBe(true);
    const broke = [...first.events, ...events].filter((e) => e.t === 'dig_broken' && e.kind === h.kind && h.vein.includes(e.cell));
    expect(broke.length).toBe(h.vein.length);
  });

  it("today's seam: whole it pays its bar, cut short it never does, also not for digging the crumbled stone", () => {
    let seam: DungeonRun['seam'] | null = null;
    for (let day = 0; !seam; day++) {
      const s = seamAt(day * 86_400_000, true);
      if (s?.kind === 'iron') seam = s;
    }
    const r = visit(seam.depth, (x) => x.dig!.seam !== undefined && x.dig!.hearts![0]!.vein.length === x.dig!.seam.length && x.dig!.hearts![0]!.vein.every((c) => x.dig!.seam!.includes(c)), seam);
    const h = r.dig!.hearts![0]!;
    const paid = (events: DungeonRun['events']): number => events.filter((e) => e.t === 'seam_cleared').length;
    const rest = digRest(r);
    expect(paid(rest.events)).toBe(0);
    expect(paid(dig(rest.run, h.cell).events)).toBe(1);

    const cut = dig(r, h.cell);
    expect(paid(cut.events)).toBe(0);
    expect(cut.events.some((e) => e.t === 'gem_drop')).toBe(false); // a seam node pays ore only
    expect(cut.run.dig!.seam).toBeUndefined();
    const stone = h.vein.find((c) => c !== h.cell && next4(c, r.map.cols).some((n) => cut.run.dig!.kinds[n] === ''))!;
    expect(paid(dig(cut.run, stone).events)).toBe(0);
  });

  it('a run saved before the hearts digs on as it did', () => {
    const r = visit(3);
    const cell = r.dig!.hearts![0]!.cell;
    const old: DungeonRun = JSON.parse(JSON.stringify({ ...r, dig: { ...r.dig!, hearts: undefined } }));
    const { run, events } = dig(old, cell);
    expect(heartEvents(events)).toEqual([]);
    expect(run.dig!.kinds.filter((k) => k !== '').length).toBe(old.dig!.kinds.filter((k) => k !== '').length - 1);
  });
});

describe('vein hearts: balance', () => {
  const seeds = [101, 1078, 2055, 3032];
  const play = (o: Partial<MineSimOptions>) => {
    const runs = seeds.map((seed) => withSteadyGems(() => simulateMine({ mode: 'cave', seed, ms: 20 * 60_000, gear: ['steel_pickaxe'], detourMax: 40, ...o })));
    const sum = (f: (x: (typeof runs)[number]) => number): number => runs.reduce((a, x) => a + f(x), 0);
    return { ore: sum((x) => x.ore), value: sum((x) => x.value), gems: sum((x) => x.oreGems), stalls: sum((x) => x.stalls) };
  };
  it(`dug neatly an hour pays the same within ${CAVE_ORE_BAND * 100}%; heart first never pays more than that`, () => {
    const [off, last, first] = [play({ hearts: 'off' }), play({ hearts: 'last' }), play({ hearts: 'first' })];
    expect(last.stalls + first.stalls).toBe(0);
    for (const k of ['ore', 'value'] as const) {
      expect(last[k] / off[k], `neat ${k}`).toBeGreaterThan(1 - CAVE_ORE_BAND);
      expect(last[k] / off[k], `neat ${k}`).toBeLessThan(1 + CAVE_ORE_BAND);
      expect(first[k] / last[k], `heart first ${k}`).toBeLessThan(1);
    }
    expect(last.gems / off.gems).toBeLessThan(1 + CAVE_ORE_BAND);
  });
});
