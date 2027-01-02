import { describe, expect, it } from 'vitest';
import { DIG_DEPTH_MAX, MINE_POCKET_CHEST, MINE_POCKET_LANTERNS } from '../config.ts';
import { seededRng } from '../rng.ts';
import { generateCaveFloor } from './caveGen.ts';
import { simulateMine } from './caveSim.ts';
import { blockAt } from './grid.ts';
import { hollowLabel, hollowLit, ringSolve } from './mineHollow.ts';
import { planPocket, pocketDepth, withPocket } from './minePocket.ts';
import { newCaveRun, type DungeonRun } from './run.ts';
import { step } from './step.ts';

/** The floor cells 4-connected to the spawn. */
function reached(r: Pick<DungeonRun, 'map'>): Set<number> {
  const { cols, rows, blocks } = r.map;
  const s = blockAt(r.map.spawn);
  const from = s.r * cols + s.c;
  const seen = new Set([from]);
  const q = [from];
  while (q.length) {
    const cell = q.pop()!;
    const c = cell % cols;
    const rr = (cell - c) / cols;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nc = c + dc;
      const nr = rr + dr;
      const j = nr * cols + nc;
      if (nc < 0 || nr < 0 || nc >= cols || nr >= rows || seen.has(j) || blocks[j] !== 'floor') continue;
      seen.add(j);
      q.push(j);
    }
  }
  return seen;
}

describe('RT5 puzzle pocket (minePocket.ts)', () => {
  it('only on depths 2 .. DIG_DEPTH_MAX', () => {
    expect(pocketDepth(1)).toBe(false);
    expect(pocketDepth(2)).toBe(true);
    expect(pocketDepth(DIG_DEPTH_MAX)).toBe(true);
    expect(pocketDepth(DIG_DEPTH_MAX + 1)).toBe(false);
  });

  it('is deterministic, moves no ore and shuts nothing off; about a third of floors get one', () => {
    let placed = 0;
    let floors = 0;
    for (let seed = 1; seed <= 60; seed++) {
      for (let depth = 2; depth <= DIG_DEPTH_MAX; depth++) {
        floors++;
        const plan = generateCaveFloor(seed, depth, null);
        const a = planPocket(seed, depth, plan.map, plan.dig, plan.enemies);
        expect(planPocket(seed, depth, plan.map, plan.dig, plan.enemies)).toEqual(a);
        expect(planPocket(seed, depth, plan.map, plan.dig, plan.enemies, false)).toBeNull();
        if (!a) {
          expect(withPocket(plan, seed, depth)).toBe(plan);
          continue;
        }
        placed++;
        const out = withPocket(plan, seed, depth);
        const h = out.dig.hollow!;
        expect(h.pocket).toBe(true);
        expect(h.lanterns).toHaveLength(MINE_POCKET_LANTERNS);
        expect(out.dig.kinds[h.chest]).toBe('hollow_chest');
        expect(hollowLit(out.dig).every(Boolean)).toBe(false); // never already solved
        expect(ringSolve(hollowLit(out.dig))).not.toBeNull();
        // Every non-floor cell that changed was plain rock or bedrock; ore, rares, finds and the ladder stay.
        plan.dig.kinds.forEach((k, i) => {
          const n = out.dig.kinds[i];
          if (k === n) return;
          if (i === h.chest || h.lanterns.includes(i)) expect(k === '' || k === 'stone' || k === 'dirt' || k === 'clay' || k === 'bedrock').toBe(true);
          else {
            expect(n).toBe('');
            expect(['stone', 'dirt', 'clay', 'bedrock']).toContain(k);
          }
        });
        expect(out.dig.ladder).toBe(plan.dig.ladder);
        expect(out.dig.kinds[plan.dig.ladder!]).toBe(plan.dig.kinds[plan.dig.ladder!]);
        expect(out.enemies).toBe(plan.enemies);
        // Nothing reached before is shut off; the chest and every lantern have a reached side.
        const before = reached(plan);
        const after = reached(out);
        for (const cell of before) if (cell !== h.chest && !h.lanterns.includes(cell)) expect(after.has(cell)).toBe(true);
        const cols = out.map.cols;
        for (const cell of [h.chest, ...h.lanterns]) expect([1, -1, cols, -cols].some((d) => after.has(cell + d))).toBe(true);
      }
    }
    expect(placed / floors).toBeGreaterThan(0.2);
    expect(placed / floors).toBeLessThan(0.4);
  });

  it('a visit started with pockets keeps them on the floors below; pocket: false has none', () => {
    const on = newCaveRun({ seed: 7, xp: 0, gear: [], potions: 0, depth: 2 });
    expect(on.pockets).toBe(true);
    const off = newCaveRun({ seed: 7, xp: 0, gear: [], potions: 0, depth: 2, pocket: false });
    expect(off.pockets).toBeUndefined();
    expect(off.dig?.hollow).toBeUndefined();
  });

  it('solving the ring opens the chest; it pays the sure items once, never gems or gold', () => {
    // Find a seed whose depth-2 start floor has a pocket.
    let run: DungeonRun | null = null;
    for (let seed = 1; seed < 400 && !run; seed++) {
      const r = newCaveRun({ seed, xp: 0, gear: [], potions: 0, depth: 2 });
      if (r.dig?.hollow?.pocket) run = r;
    }
    expect(run).not.toBeNull();
    let r = { ...run!, enemies: [], dig: { ...run!.dig!, hazards: [] } };
    const h = r.dig.hollow!;
    expect(hollowLabel(r.dig)).toBeNull(); // a surprise until a lantern is tapped
    const cols = r.map.cols;
    const rng = seededRng(3);
    const tapCell = (cell: number): void => {
      // Stand next to it (an open side) and swing once the pickaxe is ready.
      const c = cell % cols;
      const row = Math.floor(cell / cols);
      const side = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dc, dr]) => [c + dc!, row + dr!] as const).find(([sc, sr]) => r.map.blocks[sr * cols + sc] === 'floor')!;
      r = { ...r, player: { ...r.player, x: side[0] * 32 + 16, y: side[1] * 32 + 16, pickReadyAt: 0, path: [] } };
      r = step(r, [{ t: 'click_dig', c, r: row }], 100, rng) as typeof r;
    };
    tapCell(h.chest);
    expect(r.events.some((e) => e.t === 'hollow_locked')).toBe(true);
    for (const i of ringSolve(hollowLit(r.dig))!) {
      tapCell(h.lanterns[i]!);
      expect(r.events.some((e) => e.t === 'hollow_lantern' && e.pocket === true)).toBe(true);
    }
    expect(r.dig.hollow!.open).toBe(true);
    expect(hollowLabel(r.dig)).toBe('dig the chest');
    const gems = r.bag.gems;
    const paid: DungeonRun['events'] = [];
    for (let k = 0; k < 10 && r.dig.kinds[h.chest] === 'hollow_chest'; k++) {
      tapCell(h.chest);
      paid.push(...r.events.filter((e) => e.t === 'hollow_chest' || e.t === 'chest_found'));
    }
    expect(r.dig.kinds[h.chest]).toBe('');
    expect(paid).toMatchObject([{ t: 'hollow_chest', pocket: true }, { t: 'chest_found', chest: 'mine_pocket', loot: MINE_POCKET_CHEST }]);
    expect(r.bag.gems).toBe(gems);
    expect(hollowLabel(r.dig)).toBeNull(); // the HUD goes back to the tally
  });

  it('GATE: with pockets the cave bot (which always solves them) gets at most +5% item value and ore per hour', () => {
    const seeds = [101, 1078, 2055];
    const sum = (pocket: boolean) => {
      const runs = seeds.map((seed) => simulateMine({ mode: 'cave', seed, ms: 10 * 60_000, pocket }));
      return { value: runs.reduce((a, x) => a + x.value, 0), ore: runs.reduce((a, x) => a + x.ore, 0), pockets: runs.reduce((a, x) => a + x.pockets, 0), stalls: runs.reduce((a, x) => a + x.stalls, 0) };
    };
    const off = sum(false);
    const on = sum(true);
    expect(on.pockets).toBeGreaterThan(0);
    expect(on.stalls).toBe(0);
    expect(on.value / off.value).toBeLessThanOrEqual(1.05);
    expect(on.ore / off.ore).toBeLessThanOrEqual(1.05);
  }, 120_000);
});
