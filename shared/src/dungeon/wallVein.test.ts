import { describe, expect, it } from 'vitest';
import { CAVE_FIRST_ORE, DIG_CAVEIN_DAMAGE, DIG_DEPTH_MAX, DIG_REACH_PX, WALL_BUDGET, WALL_FIRM, WALL_HEART_ORE, WALL_RICH, WALL_SPAWN_CLEAR, WALL_TRUNK } from '../config.ts';
import { seededRng } from '../rng.ts';
import { blockAt, blockCenter } from './grid.ts';
import { generateCaveFloor } from './caveGen.ts';
import { getMineBlock } from './mineBlocks.ts';
import { caveFloor, newCaveRun, type DungeonRun, type RunEvent } from './run.ts';
import { step } from './step.ts';
import { tallyCount } from './mineTally.ts';
import { isWallHeart, openForks, wallCell, wallRichKind, wallVeinCells, wallVeinCount, withWallVeins } from './wallVein.ts';

const N4 = (cols: number): number[] => [1, -1, cols, -cols];

describe('M3 wall veins: where they lie', () => {
  it('nearly every floor has its veins; same seed = same floor; cells ahead are hidden; nothing touches them but the mouth', () => {
    let want = 0;
    let got = 0;
    for (let seed = 1; seed <= 40; seed++) {
      for (let depth = 1; depth <= DIG_DEPTH_MAX; depth++) {
        const base = generateCaveFloor(seed, depth, null);
        const plan = withWallVeins(base, seed, depth);
        expect(withWallVeins(base, seed, depth)).toEqual(plan);
        expect(withWallVeins(base, seed, depth, false)).toBe(base);
        const walls = plan.dig.walls ?? [];
        want += wallVeinCount(depth);
        got += walls.length;
        if (depth === 1) expect(walls.length, `seed ${seed}`).toBe(1); // the first minute always has one
        const { cols } = plan.map;
        const s = blockAt(plan.map.spawn);
        for (const v of walls) {
          expect(v.trunk.length).toBe(WALL_TRUNK);
          expect(v.fork.map((b) => b.cells.length)).toEqual([WALL_FIRM, WALL_RICH]);
          expect(v.fork[1].kind).toBe(wallRichKind(depth));
          expect(getMineBlock(v.kind).hard).toBeFalsy();
          const mouth = v.trunk[0]!;
          expect(Math.abs((mouth % cols) - s.c) + Math.abs(Math.floor(mouth / cols) - s.r)).toBeGreaterThanOrEqual(WALL_SPAWN_CLEAR);
          expect(plan.dig.kinds[mouth]).toBe(v.kind);
          expect(N4(cols).filter((o) => plan.dig.kinds[mouth + o] === '').length).toBe(1);
          for (const cell of wallVeinCells(v).slice(1)) {
            expect(plan.dig.kinds[cell]).toBe('bedrock');
            expect(plan.map.blocks[cell]).toBe('wall');
            for (const o of N4(cols)) expect(cell + o === mouth || plan.dig.kinds[cell + o] === 'bedrock').toBe(true);
          }
        }
      }
    }
    expect(got / want).toBeGreaterThan(0.95);
  });

  it('the ore comes out of the floor: loose ore turns to stone, nothing else moves, the first ore stays', () => {
    for (let seed = 1; seed <= 30; seed++) {
      for (const depth of [1, 4, 9]) {
        const base = generateCaveFloor(seed, depth, null);
        const plan = withWallVeins(base, seed, depth);
        const walls = plan.dig.walls ?? [];
        const mouths = new Set(walls.map((v) => v.trunk[0]!));
        const moved = base.dig.kinds.flatMap((k, i) => (k !== plan.dig.kinds[i] && !mouths.has(i) ? [i] : []));
        expect(moved.length).toBeLessThanOrEqual(walls.length * WALL_BUDGET);
        for (const i of moved) {
          expect(plan.dig.kinds[i]).toBe('stone');
          expect(base.dig.lodes?.flat() ?? []).not.toContain(i);
        }
        if (depth === 1) {
          const s = blockAt(plan.map.spawn);
          const near = plan.dig.kinds.filter((k, i) => (k === 'copper' || k === 'coal') && Math.abs((i % plan.map.cols) - s.c) + Math.abs(Math.floor(i / plan.map.cols) - s.r) <= 4);
          expect(near.length).toBeGreaterThanOrEqual(CAVE_FIRST_ORE);
        }
      }
    }
  });
});

/** A calm run on a floor with a wall vein, and a digger that stands in the cell before its target. */
function start(depth = 1, gear: Parameters<typeof newCaveRun>[0]['gear'] = []) {
  let run = newCaveRun({ seed: 11, xp: 0, gear, potions: 0, depth, hollow: false });
  run = { ...run, enemies: [] };
  const rng = seededRng(3);
  const events: RunEvent[] = [];
  const go = (ms: number, input: Parameters<typeof step>[1] = []): void => {
    run = step(run, input, ms, rng);
    events.push(...run.events);
  };
  const stand = (cell: number): void => {
    const at = blockCenter(cell % run.map.cols, Math.floor(cell / run.map.cols));
    run = { ...run, player: { ...run.player, x: at.x, y: at.y, path: [], targetDig: null } };
  };
  const dig = (cell: number, from: number): void => {
    stand(from);
    for (let i = 0; i < 60 && run.dig!.kinds[cell]; i++) go(450, [{ t: 'click_dig', c: cell % run.map.cols, r: Math.floor(cell / run.map.cols) }]);
    expect(run.dig!.kinds[cell], `cell ${cell} breaks`).toBe('');
  };
  return { get run(): DungeonRun { return run; }, events, go, stand, dig };
}

const front = (r: DungeonRun, mouth: number): number => mouth + N4(r.map.cols).find((o) => r.dig!.kinds[mouth + o] === '')!;

describe('M3 wall veins: digging one', () => {
  it('break the ore and the next shows; the fork opens; one side taken shuts the other; the rich heart pays extra', () => {
    const g = start();
    const v = g.run.dig!.walls![0]!;
    const [firm, rich] = v.fork;
    g.dig(v.trunk[0]!, front(g.run, v.trunk[0]!));
    expect(g.run.dig!.kinds[v.trunk[1]!]).toBe(v.kind);
    expect(openForks(g.run.dig)).toEqual([]);
    g.dig(v.trunk[1]!, v.trunk[0]!);
    expect(g.run.dig!.kinds[firm.cells[0]!]).toBe(firm.kind);
    expect(g.run.dig!.kinds[rich.cells[0]!]).toBe(rich.kind);
    expect(openForks(g.run.dig).length).toBe(1);
    expect(g.events.some((e) => e.t === 'wall_fork')).toBe(true);
    g.dig(rich.cells[0]!, v.trunk[1]!);
    expect(g.run.dig!.kinds[firm.cells[0]!]).toBe('bedrock');
    expect(g.run.dig!.walls![0]!.took).toBe(1);
    expect(openForks(g.run.dig)).toEqual([]);
    expect(isWallHeart(g.run.dig!.walls, rich.cells[1]!)).toBe(false);
    g.dig(rich.cells[1]!, rich.cells[0]!);
    expect(isWallHeart(g.run.dig!.walls, rich.cells[2]!)).toBe(true);
    g.dig(rich.cells[2]!, rich.cells[1]!);
    expect(g.events.filter((e) => e.t === 'wall_heart')).toEqual([{ t: 'wall_heart', cell: rich.cells[2]!, item: 'iron_ore', qty: WALL_HEART_ORE }]);
    // A vein in the wall is a choice: the floor's tally never counted it.
    expect(g.run.dig!.tally!.veins.flat().some((c) => wallCell(g.run.dig!.walls, c))).toBe(false);
    expect(tallyCount(g.run.dig)!.cleared).toBe(0);
    // Plain JSON: a saved run goes on with it.
    expect(JSON.parse(JSON.stringify(g.run)).dig.walls).toEqual(g.run.dig!.walls);
  });

  it('the firm side has a safe roof; the rich side falls on who stays and spares who steps back', () => {
    const safe = start();
    const v = safe.run.dig!.walls![0]!;
    safe.dig(v.trunk[0]!, front(safe.run, v.trunk[0]!));
    safe.dig(v.trunk[1]!, v.trunk[0]!);
    safe.dig(v.fork[0].cells[0]!, v.trunk[1]!);
    expect(safe.run.dig!.hazards.some((h) => h.loose)).toBe(false);
    for (const stay of [true, false]) {
      const g = start();
      g.dig(v.trunk[0]!, front(g.run, v.trunk[0]!));
      g.dig(v.trunk[1]!, v.trunk[0]!);
      const cell = v.fork[1].cells[0]!;
      g.dig(cell, v.trunk[1]!);
      const loose = () => g.run.dig!.hazards.find((h) => h.loose)!;
      expect(loose()).toMatchObject({ state: 'armed', c: cell % g.run.map.cols });
      const hp = g.run.player.hp;
      g.stand(cell);
      g.go(50);
      expect(loose().state).toBe('cracking');
      if (!stay) g.stand(v.trunk[1]!);
      g.go(1500);
      expect(loose().state).toBe('fallen');
      expect(hp - g.run.player.hp).toBe(stay ? DIG_CAVEIN_DAMAGE : 0);
      // Fallen once = safe: the way on is open.
      g.stand(cell);
      g.go(1500);
      expect(loose().state).toBe('fallen');
    }
  });

  it('every cell of a vein can be reached from the one before it', () => {
    const { map, dig } = caveFloor(5, 9, null, true);
    for (const v of dig.walls ?? []) {
      for (const side of v.fork) {
        const way = [...v.trunk, ...side.cells];
        for (let i = 1; i < way.length; i++) {
          const a = blockCenter(way[i - 1]! % map.cols, Math.floor(way[i - 1]! / map.cols));
          const b = blockCenter(way[i]! % map.cols, Math.floor(way[i]! / map.cols));
          expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThanOrEqual(DIG_REACH_PX);
        }
      }
    }
  });

  it('a floor saved before wall veins plays on without them', () => {
    const g = start();
    const old = { ...g.run, dig: { ...g.run.dig!, walls: undefined } };
    const mouth = g.run.dig!.walls![0]!.trunk[0]!;
    const from = front(g.run, mouth);
    const at = blockCenter(from % old.map.cols, Math.floor(from / old.map.cols));
    let run: DungeonRun = { ...old, player: { ...old.player, x: at.x, y: at.y } };
    const rng = seededRng(1);
    for (let i = 0; i < 20; i++) run = step(run, [{ t: 'click_dig', c: mouth % run.map.cols, r: Math.floor(mouth / run.map.cols) }], 450, rng);
    expect(run.dig!.kinds[mouth]).toBe('');
    expect(run.dig!.hazards.some((h) => h.loose)).toBe(false);
  });
});
