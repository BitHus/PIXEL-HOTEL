// TWO THUMBS ACTION button rules (docs/PLAN-PHONE-CONTROLS-RUNS.md): the facing cone + target keep, the ring reach, 'Use' on a chest,
// and the dig mine's ladder 'Down' (never automatic once manualExit is on; the old automatic exit choice stays without it).
import { describe, expect, it } from 'vitest';
import { ACTION_CONE_DEG, ACTION_KEEP_MS, ACTION_RING_PX, ACTION_USE_REACH, ATTACK_AUTO_REACH, CAVE_COLS, CAVE_ROWS, PICKAXE_COOLDOWN_MS } from '../config.ts';
import { seededRng } from '../rng.ts';
import { actionMeaning, actionTarget, useTarget } from './combat.ts';
import { blockCenter } from './grid.ts';
import type { MineBlockId } from './mineBlocks.ts';
import { newCaveRun, type DungeonRun } from './run.ts';
import { step } from './step.ts';
import { enemyAt, testRun } from './testRun.ts';

const P = blockCenter(5, 5);
const right = { x: 1, y: 0 };

describe('actionTarget: the 120 deg facing cone, the keep, the reach', () => {
  it('prefers a farther enemy inside the cone over a nearer one behind', () => {
    const r = testRun({ at: P, enemies: [enemyAt(1, P.x - 20, P.y), enemyAt(2, P.x + 40, P.y)] });
    expect(actionTarget(r, right, 0)?.id).toBe(2);
    expect(actionTarget(r, { x: -1, y: 0 }, 0)?.id).toBe(1);
  });

  it('the cone is ACTION_CONE_DEG wide (half each side), else the nearest in reach', () => {
    const half = ((ACTION_CONE_DEG / 2) * Math.PI) / 180;
    const d = 40;
    const inside = enemyAt(1, P.x + Math.cos(half - 0.05) * d, P.y + Math.sin(half - 0.05) * d);
    const outside = enemyAt(2, P.x + Math.cos(half + 0.05) * 30, P.y + Math.sin(half + 0.05) * 30);
    const r = testRun({ at: P, enemies: [inside, outside] });
    expect(actionTarget(r, right, 0)?.id).toBe(1);
    // Nothing in the cone: the nearest in reach.
    const back = testRun({ at: P, enemies: [enemyAt(3, P.x - 30, P.y), enemyAt(4, P.x - 50, P.y)] });
    expect(actionTarget(back, right, 0)?.id).toBe(3);
  });

  it('no facing (zero) = the nearest; nothing within reach = null; dead enemies never count', () => {
    const r = testRun({ at: P, enemies: [enemyAt(1, P.x + 30, P.y), enemyAt(2, P.x, P.y - 20)] });
    expect(actionTarget(r, { x: 0, y: 0 }, 0)?.id).toBe(2);
    const far = testRun({ at: P, enemies: [enemyAt(1, P.x + ATTACK_AUTO_REACH + 1, P.y)] });
    expect(actionTarget(far, right, 0)).toBeNull();
    const dead = testRun({ at: P, enemies: [{ ...enemyAt(1, P.x + 10, P.y), hp: 0 }] });
    expect(actionTarget(dead, right, 0)).toBeNull();
  });

  it('keeps its target ACTION_KEEP_MS (while in reach), then picks again', () => {
    const r = testRun({ at: P, enemies: [enemyAt(1, P.x - 20, P.y), enemyAt(2, P.x + 30, P.y)] });
    const keep = { id: 1, until: 100 + ACTION_KEEP_MS };
    expect(actionTarget(r, right, 100, keep)?.id).toBe(1);
    expect(actionTarget(r, right, 100 + ACTION_KEEP_MS - 1, keep)?.id).toBe(1);
    expect(actionTarget(r, right, 100 + ACTION_KEEP_MS, keep)?.id).toBe(2);
    // A kept enemy out of reach is dropped at once.
    const gone = testRun({ at: P, enemies: [enemyAt(1, P.x - 70, P.y), enemyAt(2, P.x + 30, P.y)] });
    expect(actionTarget(gone, right, 100, keep)?.id).toBe(2);
  });

  it('the ring and attack include the same boundary', () => {
    for (const d of [ATTACK_AUTO_REACH, ATTACK_AUTO_REACH + 1]) {
      const r = testRun({ at: P, enemies: [enemyAt(1, P.x + d, P.y)] });
      expect(actionTarget(r, right, 0, null, ACTION_RING_PX)).toBe(actionTarget(r, right, 0));
    }
  });
});

describe("ACTION 'Use' on a chest", () => {
  const chest = (id: number, dx: number, mimic = false) => ({ id, kind: 'wooden' as const, mimic, opened: false, x: P.x + dx, y: P.y });

  it('opens the nearest unopened chest within ACTION_USE_REACH (not walked onto)', () => {
    const r0 = testRun({ at: P, chests: [chest(1, ACTION_USE_REACH - 2), chest(2, ACTION_USE_REACH + 4)] });
    expect(useTarget(r0)).toMatchObject({ kind: 'chest', chest: { id: 1 } });
    expect(actionMeaning(r0)).toBe('use');
    const r = step(r0, [{ t: 'use' }], 0, seededRng(1));
    expect(r.chests.find((c) => c.id === 1)!.opened).toBe(true);
    expect(r.chests.find((c) => c.id === 2)!.opened).toBe(false);
    expect(r.events).toContainEqual({ t: 'chest', chestId: 1 });
    expect(r.player.x).toBe(P.x); // no walk
  });

  it('a mimic wakes as if walked onto; nothing in reach = no_use and nothing changes', () => {
    const r = step(testRun({ at: P, chests: [chest(3, 30, true)] }), [{ t: 'use' }], 0, seededRng(1));
    expect(r.events.some((e) => e.t === 'mimic')).toBe(true);
    expect(r.chests).toHaveLength(0);
    const none = step(testRun({ at: P, chests: [chest(4, ACTION_USE_REACH + 10)] }), [{ t: 'use' }], 0, seededRng(1));
    expect(none.events).toEqual([{ t: 'no_use' }]);
    expect(none.chests[0]!.opened).toBe(false);
  });

  it('an enemy in reach makes the meaning Attack first', () => {
    const r = testRun({ at: P, chests: [chest(1, 10)], enemies: [enemyAt(9, P.x - 30, P.y)] });
    expect(actionMeaning(r)).toBe('attack');
  });

  it('crypt stairs within reach: Use asks the exit choice (it is never Down there)', () => {
    const r0 = testRun({ at: blockCenter(10, 9) }); // exit (10, 10)
    expect(actionMeaning(r0)).toBe('down');
    const r = step(r0, [{ t: 'use' }], 0, seededRng(1));
    expect(r.status).toBe('exit_choice');
    expect(r.floor).toBe(1);
  });
});

describe("the dig mine ladder: 'Down' on ACTION (manualExit)", () => {
  const COLS = CAVE_COLS;
  const at = (c: number, row: number): number => row * COLS + c;
  /** A cave floor (open strip 5..20 x 5..8) with the ladder at (16,6) already found (open), the player at (15,6). */
  function cave(depth = 1): DungeonRun {
    const r0 = newCaveRun({ seed: 7, xp: 0, gear: [], potions: 0, shafts: false }); // with TWO SHAFTS 'use' asks which one: mineShafts.test.ts
    const kinds: (MineBlockId | '')[] = new Array(COLS * CAVE_ROWS).fill('bedrock');
    for (let row = 5; row <= 8; row++) for (let c = 5; c <= 20; c++) kinds[at(c, row)] = '';
    const blocks = kinds.map((k) => (k === '' ? 'floor' : 'wall')) as ('floor' | 'wall')[];
    const spawn = blockCenter(15, 6);
    const dig = { ...r0.dig!, depth, kinds, hits: {}, hazards: [], rare: [], rev: 0, cave: true, ladder: at(16, 6), broken: 0, mobs: 0 };
    return { ...r0, floor: depth, enemies: [], dig, map: { ...r0.map, cols: COLS, rows: CAVE_ROWS, blocks, spawn, exit: { c: 16, r: 6 } }, player: { ...r0.player, x: spawn.x, y: spawn.y } };
  }
  const onto = { t: 'click_point' as const, ...blockCenter(16, 6) };

  it('without manualExit walking onto the ladder still pauses for the exit choice (old behaviour)', () => {
    const r = step(cave(), [onto], 1000, seededRng(1));
    expect(r.status).toBe('exit_choice');
  });

  it('with manualExit walking onto it never pauses; ACTION use goes one depth down (stairs event, exit xp)', () => {
    let r = step(cave(), [{ t: 'exit_mode', manual: true }], 0, seededRng(1));
    expect(r.manualExit).toBe(true);
    r = step(r, [onto], 1000, seededRng(1));
    expect(r.status).toBe('active');
    expect(actionMeaning(r)).toBe('down');
    const xp = r.player.xp;
    r = step(r, [{ t: 'use' }], 0, seededRng(1));
    expect(r.floor).toBe(2);
    expect(r.status).toBe('active');
    expect(r.events.some((e) => e.t === 'stairs')).toBe(true);
    expect(r.player.xp).toBeGreaterThan(xp);
    expect(r.manualExit).toBe(true); // the mode stays for the next depth
  });

  it('the ladder rock still shut = no Down; exit_mode false brings the automatic choice back', () => {
    const shut = cave();
    const kinds = shut.dig!.kinds.slice();
    kinds[at(16, 6)] = 'stone';
    const blocks = shut.map.blocks.slice();
    blocks[at(16, 6)] = 'wall';
    const r0 = { ...shut, dig: { ...shut.dig!, kinds }, map: { ...shut.map, blocks } };
    expect(useTarget(r0)).toBeNull();
    let r = step(cave(), [{ t: 'exit_mode', manual: true }, { t: 'exit_mode', manual: false }], 0, seededRng(1));
    expect(r.manualExit).toBeUndefined();
    r = step(r, [onto], 1000, seededRng(1));
    expect(r.status).toBe('exit_choice');
  });

  it('at the last depth Use asks the exit choice (leave / stay)', () => {
    const last = cave();
    let r = step({ ...last, maxFloors: 1 }, [{ t: 'exit_mode', manual: true }, onto], 1000, seededRng(1));
    r = step(r, [{ t: 'use' }], 0, seededRng(1));
    expect(r.status).toBe('exit_choice');
    expect(r.floor).toBe(1);
  });

  it('is deterministic: the same inputs give the same run', () => {
    const go = () => step(step(cave(), [{ t: 'exit_mode', manual: true }, onto], 1000, seededRng(5)), [{ t: 'use' }], PICKAXE_COOLDOWN_MS, seededRng(5));
    expect(go()).toEqual(go());
  });
});
