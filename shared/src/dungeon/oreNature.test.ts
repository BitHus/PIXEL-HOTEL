// ORE NATURES: copper keeps up with you, silver points the way, cobalt hisses; an hour of digging pays the same.
import { describe, expect, it } from 'vitest';
import { CAVE_ORE_BAND, COPPER_STREAK_KEEP_MS, COPPER_STREAK_MAX, COPPER_STREAK_STEP, GAS_DAMAGE, GAS_RADIUS_PX, GAS_TELL_MS, PICKAXE_COOLDOWN_MS } from '../config.ts';
import { seededRng } from '../rng.ts';
import { simulateMine } from './caveSim.ts';
import { blockCenter } from './grid.ts';
import type { MineBlockId } from './mineBlocks.ts';
import { copperPace, silverPoints } from './oreNature.ts';
import { newCaveRun, type DungeonInput, type DungeonRun, type RunEvent } from './run.ts';
import { withSteadyGems } from './steadyGems.ts';
import { step } from './step.ts';

const COLS = 12;
const ROWS = 9;
const at = (c: number, r: number): number => r * COLS + c;

/** An open room with a bedrock rim, you at (2, 4), and these nodes in it. */
function room(nodes: Record<number, MineBlockId>, o: { natures?: boolean } = {}): DungeonRun {
  const r = newCaveRun({ seed: 1, xp: 0, gear: [], potions: 0, hollow: false, pocket: false, ...o });
  const kinds = Array.from({ length: COLS * ROWS }, (_, i): MineBlockId | '' => {
    const [c, row] = [i % COLS, Math.floor(i / COLS)];
    return c === 0 || row === 0 || c === COLS - 1 || row === ROWS - 1 ? 'bedrock' : nodes[i] ?? '';
  });
  const spawn = blockCenter(2, 4);
  return {
    ...r, enemies: [],
    map: { ...r.map, cols: COLS, rows: ROWS, spawn, exit: { c: 10, r: 7 }, decor: [], blocks: kinds.map((k) => (k ? 'wall' : 'floor')) },
    dig: { depth: 5, kinds, hits: {}, rare: [], hazards: [], rev: 0, cave: true, ladder: at(10, 7) } as unknown as DungeonRun['dig'] & object,
    player: { ...r.player, ...spawn },
  };
}

/** Holds the pickaxe on a cell for `ms`: when the pickaxe is ready again after every swing, and all events. */
function hold(r0: DungeonRun, cell: number, ms: number): { r: DungeonRun; swings: number[]; events: RunEvent[] } {
  let r = r0;
  const swings: number[] = [];
  const events: RunEvent[] = [];
  const rng = seededRng(3);
  for (let t = 0; t < ms; t += 50) {
    const input: DungeonInput[] = r.dig!.kinds[cell] ? [{ t: 'click_dig', c: cell % COLS, r: Math.floor(cell / COLS) }] : [];
    r = step(r, input, 50, rng);
    if (r.events.some((e) => e.t === 'dig' || e.t === 'dig_broken')) swings.push(r.player.pickReadyAt);
    events.push(...r.events);
  }
  return { r, swings, events };
}
const gaps = (s: number[]): number[] => s.slice(1).map((x, i) => x - s[i]!);
const streaks = (ev: RunEvent[]): number[] => ev.flatMap((e) => (e.t === 'dig' || e.t === 'dig_broken' ? [e.streak ?? 0] : []));
const wait = (r: DungeonRun, ms: number): DungeonRun => {
  let x = r;
  for (let t = 0; t < ms; t += 50) x = step(x, [], 50, seededRng(1));
  return x;
};

describe('copper keeps up with you', () => {
  it('every swing of a streak comes sooner, up to the top; the streak goes on with the next copper', () => {
    const a = hold(room({ [at(3, 4)]: 'copper', [at(2, 3)]: 'copper' }), at(3, 4), 1300);
    expect(gaps(a.swings)).toEqual([350, 300]);
    expect(streaks(a.events)).toEqual([0, 1, 2]);
    const b = hold(a.r, at(2, 3), 1300);
    expect(streaks(b.events)).toEqual([COPPER_STREAK_MAX, COPPER_STREAK_MAX, COPPER_STREAK_MAX]);
    expect(copperPace(99)).toBeCloseTo(1 - COPPER_STREAK_STEP * COPPER_STREAK_MAX);
  });

  it('another rock or a rest ends it; no other ore swings faster; a visit without natures has none', () => {
    const nodes = { [at(3, 4)]: 'copper', [at(2, 3)]: 'copper', [at(2, 5)]: 'stone' } as const;
    const a = hold(room(nodes), at(3, 4), 1300).r;
    expect(streaks(hold(hold(a, at(2, 5), 900).r, at(2, 3), 200).events)).toEqual([0]);
    expect(streaks(hold(wait(a, COPPER_STREAK_KEEP_MS), at(2, 3), 200).events)).toEqual([0]);
    const iron = hold(room({ [at(3, 4)]: 'iron' }), at(3, 4), 2400);
    expect(streaks(iron.events)).toEqual([0, 0, 0, 0, 0]);
    expect(gaps(iron.swings).every((g) => g >= PICKAXE_COOLDOWN_MS)).toBe(true);
    expect(streaks(hold(room(nodes, { natures: false }), at(3, 4), 1400).events)).toEqual([0, 0, 0]);
  });
});

describe('cobalt hisses', () => {
  const broken = (o = {}): { r: DungeonRun; events: RunEvent[] } => {
    let r = room({ [at(3, 4)]: 'cobalt' }, o);
    r = { ...r, dig: { ...r.dig!, hits: { [at(3, 4)]: 6 } } };
    return hold(r, at(3, 4), 50);
  };
  it('breaking it warns first and still pays; who stands there is hurt, who steps back is not', () => {
    const { r, events } = broken();
    expect(events.find((e) => e.t === 'gas_hiss')).toMatchObject({ cell: at(3, 4), ore: true, at: expect.any(Number) });
    expect(r.player.hp).toBe(r.player.maxHp);
    expect(r.drops!.some((d) => 'item' in d && d.item === 'cobalt_ore') || r.bag.slots.length > 0).toBe(true);
    expect(wait(r, GAS_TELL_MS + 100).player.hp).toBe(r.player.maxHp - GAS_DAMAGE);
    const away = blockCenter(1, 6);
    const walked = wait(step(r, [{ t: 'click_point', x: away.x, y: away.y }], 50, seededRng(1)), GAS_TELL_MS + 100);
    expect(Math.hypot(walked.player.x - blockCenter(3, 4).x, walked.player.y - blockCenter(3, 4).y)).toBeGreaterThan(GAS_RADIUS_PX);
    expect(walked.player.hp).toBe(walked.player.maxHp);
  });
  it('only cobalt, and not on a visit without natures', () => {
    expect(broken({ natures: false }).events.some((e) => e.t === 'gas_hiss')).toBe(false);
    expect(hold(room({ [at(3, 4)]: 'copper' }), at(3, 4), 1400).events.some((e) => e.t === 'gas_hiss')).toBe(false);
  });
});

describe('silver points the way', () => {
  // The silver stood at (3, 4); (3, 5) is the rest of its own vein.
  const r = room({ [at(3, 5)]: 'silver', [at(6, 4)]: 'iron', [at(9, 2)]: 'copper', [at(9, 3)]: 'copper', [at(8, 7)]: 'mithril' });
  it('at the nearest vein you have not seen, else the nearest other one; never its own vein or ore too hard for you', () => {
    expect(silverPoints(r, at(3, 4), new Set())).toEqual({ vein: [at(6, 4)], path: [at(4, 4), at(5, 4)] });
    const far = silverPoints(r, at(3, 4), new Set([at(6, 4)]))!;
    expect(far.vein).toEqual([at(9, 2), at(9, 3)]);
    expect(far.path.length).toBeGreaterThan(3);
    expect(far.path.every((c) => r.dig!.kinds[c] !== 'bedrock' && !far.vein.includes(c))).toBe(true);
    expect(silverPoints(r, at(3, 4), new Set([at(6, 4), at(9, 2)]))!.vein).toEqual([at(6, 4)]);
    expect(silverPoints({ ...r, player: { ...r.player, minesMithril: true } }, at(3, 4), new Set([at(6, 4), at(9, 2)]))!.vein).toEqual([at(8, 7)]);
  });
  it('at nothing when no vein is left, and it changes nothing', () => {
    expect(silverPoints(room({ [at(3, 5)]: 'silver', [at(8, 2)]: 'stone' }), at(3, 4), new Set())).toBeNull();
    const was = JSON.stringify(r);
    silverPoints(r, at(3, 4), new Set());
    expect(JSON.stringify(r)).toBe(was);
  });
});

describe('the balance gate', () => {
  it('an hour pays the same ore, value and ore gems as with plain ore', () => {
    const play = (natures: boolean) => {
      const runs = [101, 1078, 2055, 3032].map((seed) => withSteadyGems(() => simulateMine({ mode: 'cave', seed, ms: 20 * 60_000, detourMax: 40, natures })));
      const sum = (f: (x: (typeof runs)[number]) => number): number => runs.reduce((a, x) => a + f(x), 0);
      return { ore: sum((x) => x.ore), value: sum((x) => x.value), gems: sum((x) => x.oreGems), stalls: sum((x) => x.stalls) };
    };
    const [off, on] = [play(false), play(true)];
    expect(on.stalls).toBe(0);
    for (const k of ['ore', 'value', 'gems'] as const) {
      expect(on[k] / off[k], k).toBeGreaterThan(1 - CAVE_ORE_BAND / 2);
      expect(on[k] / off[k], k).toBeLessThan(1 + CAVE_ORE_BAND / 2);
    }
  }, 240_000);
});
