import { describe, expect, it } from 'vitest';
import { DIG_QUEUE_MS, digCellCenter, DUNGEON_BLOCK, DUNGEON_TICK_MS, type DungeonRun, newCaveRun, seededRng, step } from '@pixel-hotel/shared';
import { aheadDig, buttonDoes, DIG_TAP_WAIT_MS, earlyTap, earlyTapNow, digFate, digMark, digOver, digTapComing, finishedDigCell, stepToward, timedDigWaits } from './mineReach.ts';

/** A 5 x 5 cave: all stone except the avatar's cell (2, 2). */
function cave(open: [number, number][] = []): DungeonRun {
  const cols = 5;
  const kinds: string[] = Array(25).fill('stone');
  const blocks: string[] = Array(25).fill('wall');
  for (const [c, r] of [[2, 2] as [number, number], ...open]) {
    kinds[r * cols + c] = '';
    blocks[r * cols + c] = 'floor';
  }
  return { map: { cols, rows: 5, blocks }, dig: { kinds } } as unknown as DungeonRun;
}
const all = new Set(Array.from({ length: 25 }, (_, i) => i));
const at = (c: number, r: number) => ({ x: (c + 0.5) * DUNGEON_BLOCK, y: (r + 0.5) * DUNGEON_BLOCK });

describe('digMark (1 Jan: what can I hit)', () => {
  const on = (kind: string, more: object = {}, player: object = {}): ReturnType<typeof digMark> => {
    const run = cave();
    (run.dig!.kinds as string[])[8] = kind;
    Object.assign(run.dig!, more);
    return digMark({ ...run, enemies: [], player } as unknown as DungeonRun, 8);
  };
  it('lies in the middle of the rock, round its foot', () => {
    expect(on('stone')).toMatchObject({ x: 3.5, z: 1.5, shut: false });
    expect(on('stone').size).toBeGreaterThan(1);
  });
  it('shows what will not give way: mithril without the steel pickaxe, the locked chest', () => {
    expect(on('mithril').shut).toBe(true);
    expect(on('mithril', {}, { minesMithril: true }).shut).toBe(false);
    expect(on('hollow_chest').shut).toBe(true);
    expect(on('hollow_chest', { hollow: { open: true } }).shut).toBe(false);
  });
  it('a lantern of the ring answers a tap, so it is open', () => {
    expect(on('lantern_dark').shut).toBe(false);
  });
});

describe('stepToward (RUN 3D-3 #8)', () => {
  it('a diagonal block with solid sides: dig a side block first', () => {
    const run = cave();
    const s = stepToward(run, all, at(2, 2), 3 * 5 + 3);
    expect([2 * 5 + 3, 3 * 5 + 2]).toContain(s);
  });
  it('a far block: the larger axis first', () => {
    const run = cave();
    expect(stepToward(run, all, at(2, 2), 3 * 5 + 4)).toBe(2 * 5 + 3);
    expect(stepToward(run, all, at(2, 2), 0 * 5 + 2)).toBe(1 * 5 + 2);
  });
  it('nothing diggable on the way (open or unseen): null', () => {
    const run = cave([[3, 2], [2, 3]]);
    expect(stepToward(run, all, at(2, 2), 3 * 5 + 3)).toBeNull();
    expect(stepToward(cave(), new Set<number>(), at(2, 2), 3 * 5 + 3)).toBeNull();
  });
});

describe('aheadDig (CONTROLS BY PLACE)', () => {
  it('protects a queued beat from steering until the pick is ready', () => {
    const r = newCaveRun({ seed: 3, xp: 0, gear: [], potions: 0, depth: 1 });
    const player = { ...r.player, pendingDig: true, pendingTimed: true, pickReadyAt: 150 };
    expect(timedDigWaits({ player, timeMs: 100 })).toBe(true);
    expect(timedDigWaits({ player, timeMs: 150 })).toBe(false);
    expect(timedDigWaits({ player: { ...player, pendingTimed: false }, timeMs: 100 })).toBe(false);
  });
  it('only advances past the lantern whose flip was confirmed, never on a cooldown miss', () => {
    expect(finishedDigCell([])).toBeNull();
    expect(finishedDigCell([{ t: 'hollow_lantern', cell: 13, lit: 2, total: 4 }])).toBe(13);
  });
  const at = { x: 2.5 * DUNGEON_BLOCK, y: 2.5 * DUNGEON_BLOCK };
  it('picks the block in the stick direction, down when there is none', () => {
    const run = cave();
    const seen = new Set(Array.from({ length: 25 }, (_, i) => i));
    expect(aheadDig(run, seen, at, { x: 1, y: 0 })).toBe(2 * 5 + 3);
    expect(aheadDig(run, seen, at, { x: -3, y: 0 })).toBe(2 * 5 + 1);
    expect(aheadDig(run, seen, at, { x: 0, y: 0 })).toBe(3 * 5 + 2);
  });
  it('skips an open cell and unseen blocks', () => {
    const run = cave([[3, 2]]);
    const seen = new Set(Array.from({ length: 25 }, (_, i) => i));
    expect(aheadDig(run, seen, at, { x: 1, y: 0 })).toBe(2 * 5 + 4);
    expect(aheadDig(run, new Set<number>(), at, { x: 1, y: 0 })).toBeNull();
  });
  it('digs what a tap would reach: a rock on the diagonal, whatever way you face; the way you face wins', () => {
    const open: [number, number][] = [[1, 1], [2, 1], [1, 2], [3, 2], [1, 3], [2, 3], [0, 2], [4, 2], [2, 0], [2, 4]];
    const run = cave(open); // left in reach: (3, 1) and (3, 3)
    for (const dir of [{ x: 0, y: 1 }, { x: 0, y: -1 }, { x: -1, y: 0 }]) expect([1 * 5 + 3, 3 * 5 + 3]).toContain(aheadDig(run, all, at, dir));
    expect(aheadDig(run, all, at, { x: 0.3, y: -1 })).toBe(1 * 5 + 3);
    expect(aheadDig(run, all, at, { x: 0.3, y: 1 })).toBe(3 * 5 + 3);
  });
  it('walks up to a rock a step or two away, and says nothing is near in an empty cave', () => {
    const floor = Array.from({ length: 25 }, (_, i) => [i % 5, Math.floor(i / 5)] as [number, number]);
    const run = cave(floor.filter(([c, r]) => !(c === 4 && r === 3)));
    expect(aheadDig(run, all, at, { x: -1, y: 0 })).toBe(3 * 5 + 4);
    expect(aheadDig(cave(floor), all, at, { x: 1, y: 0 })).toBeNull();
  });
  it('a HELD button passes over what cannot break, straight ahead and beside you; a fresh press may still say why', () => {
    const run = cave();
    const kinds = run.dig!.kinds as string[];
    kinds[2 * 5 + 3] = 'mithril';
    kinds[2 * 5 + 4] = 'lantern_dark';
    expect(aheadDig(run, all, at, { x: 1, y: 0 })).toBe(2 * 5 + 3);
    const held = aheadDig(run, all, at, { x: 1, y: 0 }, true)!;
    expect(kinds[held]).toBe('stone');
  });
  it('knows a refusal from a swing', () => {
    expect(finishedDigCell([{ t: 'dig_too_hard', cell: 4 }])).toBe(4);
    expect(finishedDigCell([{ t: 'guardian_blocks', cell: 5 }])).toBe(5);
    expect(finishedDigCell([{ t: 'hollow_locked', cell: 6 }])).toBe(6);
    expect(finishedDigCell([{ t: 'dig', cell: 7, hits: 1 }])).toBeNull();
  });
  it('never picks a lantern by itself off the line', () => {
    const floor = Array.from({ length: 25 }, (_, i) => [i % 5, Math.floor(i / 5)] as [number, number]);
    const run = cave(floor.filter(([c, r]) => !(c === 3 && r === 3)));
    (run.dig!.kinds as string[])[3 * 5 + 3] = 'lantern_dark';
    expect(aheadDig(run, all, at, { x: -1, y: 0 })).toBeNull();
  });
  it('HUD 27 DEC: the lantern chest is picked off the line only once it is open', () => {
    const floor = Array.from({ length: 25 }, (_, i) => [i % 5, Math.floor(i / 5)] as [number, number]);
    const run = cave(floor.filter(([c, r]) => !(c === 3 && r === 3)));
    const chest = 3 * 5 + 3;
    (run.dig!.kinds as string[])[chest] = 'hollow_chest';
    run.dig!.hollow = { lanterns: [], chest, note: 0, pocket: true };
    expect(aheadDig(run, all, at, { x: -1, y: 0 })).toBeNull();
    run.dig!.hollow = { ...run.dig!.hollow, open: true };
    expect(aheadDig(run, all, at, { x: -1, y: 0 })).toBe(chest);
  });
});

describe('digFate (S27-3: "dig a way to it first" while standing beside the locked chest)', () => {
  const pocketRun = (): DungeonRun => {
    for (let seed = 1; seed < 400; seed++) {
      const r = newCaveRun({ seed, xp: 0, gear: [], potions: 0, depth: 2 });
      if (r.dig?.hollow?.pocket) return { ...r, enemies: [], dig: { ...r.dig, hazards: [] } };
    }
    throw new Error('no pocket');
  };
  const beside = (r: DungeonRun, cell: number): DungeonRun => {
    const { cols, blocks } = r.map;
    const side = [cell + 1, cell - 1, cell + cols, cell - cols].find((i) => blocks[i] === 'floor')!;
    return { ...r, player: { ...r.player, ...digCellCenter(side, cols), pickReadyAt: 0, path: [] } };
  };
  it('the chest and a lantern answer in the update that takes the tap (no tick yet)', () => {
    const start = pocketRun();
    const h = start.dig!.hollow!;
    for (const cell of [h.chest, h.lanterns[0]!]) {
      const r = beside(start, cell);
      const want = { cell, at: r.timeMs };
      const after = step(r, [{ t: 'click_dig', c: cell % r.map.cols, r: Math.floor(cell / r.map.cols), tap: true }], 0, seededRng(1));
      expect(after.timeMs).toBe(want.at);
      expect(digFate(after, want)).toBe('swung');
    }
  });
  it('waits for a tick, waits while walking there, and says dropped when the rule let go', () => {
    const run = (timeMs: number, targetDig: number | null) => ({ events: [], timeMs, player: { targetDig } }) as unknown as DungeonRun;
    expect(digFate(run(100, null), { cell: 7, at: 100 })).toBe('coming');
    expect(digFate(run(150, 7), { cell: 7, at: 100 })).toBe('coming');
    expect(digFate(run(150, null), { cell: 7, at: 100 })).toBe('dropped');
  });
});

describe('digOver (28 Dec: Dig with a still stick left the doll standing)', () => {
  /** Beside a plain stone, with the pickaxe ready at `pickReadyAt`, walking somewhere. */
  const start = (pickReadyAt: number): { r: DungeonRun; cell: number } => {
    const base = newCaveRun({ seed: 3, xp: 0, gear: [], potions: 0, depth: 1 });
    const { cols, blocks } = base.map;
    const kinds = base.dig!.kinds;
    const side = blocks.findIndex((b, i) => b === 'floor' && i % cols > 0 && kinds[i + 1] === 'stone');
    const at = digCellCenter(side, cols);
    const r = { ...base, enemies: [], dig: { ...base.dig!, hazards: [] }, player: { ...base.player, ...at, pickReadyAt, path: [{ x: at.x, y: at.y + 1 }] } };
    return { r, cell: side + 1 };
  };
  const dig = (r: DungeonRun, cell: number): DungeonRun =>
    step(r, [{ t: 'click_dig', c: cell % r.map.cols, r: Math.floor(cell / r.map.cols), tap: true }], 0, seededRng(1));
  const tick = (r: DungeonRun): DungeonRun => step(r, [], DUNGEON_TICK_MS, seededRng(1));

  it('a swing that landed: the walk was cut, so the stick sends its goal again after the tick', () => {
    const { r, cell } = start(0);
    const hit = dig(r, cell);
    expect(hit.player.path).toEqual([]);
    expect(digOver(hit, r.timeMs)).toBe(false);
    expect(digOver(tick(hit), r.timeMs)).toBe(true);
  });
  it('a queued swing waits for its beat, then lets go', () => {
    const { r, cell } = start(DIG_QUEUE_MS);
    let run = tick(dig(r, cell));
    expect(run.player.pendingDig).toBe(true);
    expect(digOver(run, r.timeMs)).toBe(false);
    for (let i = 0; i < 4 && run.player.pendingDig; i++) run = tick(run);
    expect(run.player.pendingDig).toBe(false);
    expect(digOver(run, r.timeMs)).toBe(true);
  });
  it('a tap too early to queue also cut the walk, and has no event: the stick goes on all the same', () => {
    const { r, cell } = start(5000);
    const run = tick(dig(r, cell));
    expect(run.player.pendingDig).toBe(false);
    expect(run.player.path).toEqual([]);
    expect(digOver(run, r.timeMs)).toBe(true);
  });
  it('never cuts the last steps to a rock out of reach', () => {
    const run = { timeMs: 100, player: { pendingDig: false, path: [{ x: 1, y: 1 }] } } as unknown as DungeonRun;
    expect(digOver(run, 50)).toBe(false);
  });
});

describe('digTapComing (28 Dec: a short Dig tap while walking did nothing)', () => {
  /** An open lane with one rock beside it; the stick sends a goal every 100 ms, the tap comes when the rock is `gap` px ahead. */
  const play = (gap: number, wait: boolean): { swungAt: number | null; walked: number } => {
    const base = newCaveRun({ seed: 3, xp: 0, gear: [], potions: 0, depth: 1 });
    const { cols, rows } = base.map;
    const row = Math.floor(rows / 2);
    const blocks = base.map.blocks.slice();
    const kinds = base.dig!.kinds.slice();
    for (let c = 1; c < cols - 1; c++) for (const [rr, open] of [[row - 1, false], [row, true]] as const) {
      blocks[rr * cols + c] = open ? 'floor' : 'wall';
      kinds[rr * cols + c] = open ? '' : 'stone';
    }
    const c = 8;
    const x0 = (c + 0.5) * DUNGEON_BLOCK - gap;
    const y = (row + 0.5) * DUNGEON_BLOCK;
    let r: DungeonRun = { ...base, enemies: [], chests: [], map: { ...base.map, blocks }, dig: { ...base.dig!, kinds, hazards: [], finds: {} }, player: { ...base.player, x: x0, y, path: [] } };
    r = step(r, [{ t: 'click_dig', c, r: row - 1, tap: true }], 0, seededRng(1));
    let swungAt: number | null = r.events.some((e) => e.t === 'dig') ? 0 : null;
    for (let ms = 0; ms < 1500; ms += 50) {
      const waits = wait && digTapComing(r, ms);
      if (ms % 100 === 0 && !waits) r = step(r, [{ t: 'click_point', x: r.player.x + 48, y }], 0, seededRng(1));
      r = step(r, [], 50, seededRng(1));
      if (swungAt === null && r.events.some((e) => e.t === 'dig')) swungAt = ms + 50;
    }
    return { swungAt, walked: r.player.x - x0 };
  };
  it('the last steps to the rock are walked, the pick swings, and the walk goes on', () => {
    expect(play(70, false).swungAt).toBeNull(); // what the player had
    for (const gap of [50, 60, 70, 80]) {
      const p = play(gap, true);
      expect(p.swungAt, `gap ${gap}`).not.toBeNull();
      expect(p.swungAt!, `gap ${gap}`).toBeLessThanOrEqual(DIG_TAP_WAIT_MS);
      expect(p.walked, `gap ${gap}`).toBeGreaterThan(60);
    }
  });
  it('holds the stick only while the swing waits, and never for long', () => {
    const run = (pendingDig: boolean) => ({ player: { pendingDig } }) as unknown as DungeonRun;
    expect(digTapComing(run(true), 100)).toBe(true);
    expect(digTapComing(run(false), 100)).toBe(false);
    expect(digTapComing(run(false), 0)).toBe(true); // the answer to the tap is not read yet
    expect(digTapComing(run(true), DIG_TAP_WAIT_MS)).toBe(false);
  });
});

describe('30 Dec: the tools switch by themselves and no tap is lost', () => {
  it('the button: the tool in the hand first, else the other one', () => {
    expect(buttonDoes(true, true, () => true)).toBe('catch');
    expect(buttonDoes(true, false, () => true)).toBe('dig');
    expect(buttonDoes(false, true, () => true)).toBe('dig');
    expect(buttonDoes(false, true, () => false)).toBe('catch');
    expect(buttonDoes(true, false, () => false)).toBeNull();
  });
  it('a tap too early for the pickaxe swings on the next beat; a tap in time is not kept', () => {
    const run = (kind: string, pickReadyAt = 1400) => ({ dig: { kinds: ['', kind] }, player: { pickReadyAt } }) as unknown as DungeonRun;
    expect(earlyTap(1, 1400 - DIG_QUEUE_MS, 1400)).toBeNull();
    const tap = earlyTap(1, 1100, 1400)!;
    expect(earlyTapNow(run('stone'), tap, 1200, false)).toBe('wait');
    expect(earlyTapNow(run('stone'), tap, 1400 - DIG_QUEUE_MS, false)).toBe('swing');
    expect(earlyTapNow(run(''), tap, 1400, false)).toBe('drop');
    expect(earlyTapNow(run('stone'), tap, 1400, true)).toBe('drop');
  });
});
